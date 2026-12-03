import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameSession, GameSessionStatus, Order } from '../src/models';
import { isPendingPlay, rewardService } from '../src/services/rewardService';

const NOW = new Date('2026-12-02T10:00:00.000Z').getTime();

function session(status: string, expiresAt: Date) {
  return { status, expiresAt };
}

// --- the derived entitlement rule ---------------------------------------

test('a completed order with no session is pending', () => {
  assert.equal(isPendingPlay(null, NOW), true);
  assert.equal(isPendingPlay(undefined, NOW), true);
});

test('a completed play is never pending again', () => {
  assert.equal(
    isPendingPlay(session(GameSessionStatus.Completed, new Date(NOW + 60_000)), NOW),
    false,
  );
});

test('an expired session stays pending (the server reuses the same document)', () => {
  assert.equal(isPendingPlay(session(GameSessionStatus.Expired, new Date(NOW - 60_000)), NOW), true);
});

test('an unexpired active session is a play in progress, not an invitation', () => {
  assert.equal(isPendingPlay(session(GameSessionStatus.Active, new Date(NOW + 1)), NOW), false);
  assert.equal(isPendingPlay(session(GameSessionStatus.Active, new Date(NOW + 60_000)), NOW), false);
});

test('an active session past its window becomes pending again', () => {
  assert.equal(isPendingPlay(session(GameSessionStatus.Active, new Date(NOW)), NOW), true);
  assert.equal(isPendingPlay(session(GameSessionStatus.Active, new Date(NOW - 1)), NOW), true);
});

// --- the read-only list endpoint ---------------------------------------

function chain(result: unknown) {
  const obj: Record<string, unknown> = {};
  obj.select = () => obj;
  obj.sort = () => obj;
  obj.lean = () => Promise.resolve(result);
  return obj;
}

function stubMethod(
  model: unknown,
  method: string,
  impl: (...args: unknown[]) => unknown,
): { restore: () => void; calls: unknown[][] } {
  const target = model as Record<string, unknown>;
  const own = Object.getOwnPropertyDescriptor(target, method);
  const calls: unknown[][] = [];
  target[method] = (...args: unknown[]) => {
    calls.push(args);
    return impl(...args);
  };
  return {
    calls,
    restore: () => {
      if (own) Object.defineProperty(target, method, own);
      else delete target[method];
    },
  };
}

const ORDER_A = '64c00000000000000000000a';
const ORDER_B = '64c00000000000000000000b';
const ORDER_C = '64c00000000000000000000c';

test('listPendingPlays returns only completed orders still owing a play', async () => {
  const orders = [
    { _id: ORDER_A, total: 100000, updatedAt: new Date(NOW) },
    { _id: ORDER_B, total: 200000, updatedAt: new Date(NOW - 1000) },
    { _id: ORDER_C, total: 300000, updatedAt: new Date(NOW - 2000) },
  ];
  const sessions = [
    { order: ORDER_B, status: GameSessionStatus.Completed, expiresAt: new Date(NOW - 5000) },
    // Far future: `listPendingPlays` uses the real clock, so this must stay
    // "in progress" regardless of when the suite runs.
    {
      order: ORDER_C,
      status: GameSessionStatus.Active,
      expiresAt: new Date(NOW + 365 * 24 * 60 * 60 * 1000),
    },
  ];

  const findOrders = stubMethod(Order, 'find', () => chain(orders));
  const findSessions = stubMethod(GameSession, 'find', () => chain(sessions));
  try {
    const result = await rewardService.listPendingPlays('64b000000000000000000001');
    assert.equal(result.count, 1);
    assert.deepEqual(
      result.plays.map((play) => play.orderId),
      [ORDER_A],
      'played and in-progress orders must be excluded',
    );
    assert.equal(result.plays[0].orderCode, '#0000000A');
    assert.equal(result.plays[0].total, 100000);
  } finally {
    findOrders.restore();
    findSessions.restore();
  }
});

test('listPendingPlays returns every pending order (no dedupe, no cap)', async () => {
  const orders = [
    { _id: ORDER_A, total: 1000, updatedAt: new Date(NOW) },
    { _id: ORDER_B, total: 2000, updatedAt: new Date(NOW - 1000) },
    { _id: ORDER_C, total: 3000, updatedAt: new Date(NOW - 2000) },
  ];

  const findOrders = stubMethod(Order, 'find', () => chain(orders));
  const findSessions = stubMethod(GameSession, 'find', () => chain([]));
  try {
    const result = await rewardService.listPendingPlays('64b000000000000000000001');
    assert.equal(result.count, 3);
    assert.deepEqual(
      result.plays.map((play) => play.orderId),
      [ORDER_A, ORDER_B, ORDER_C],
    );
  } finally {
    findOrders.restore();
    findSessions.restore();
  }
});

test('listPendingPlays short-circuits without a session query when nothing is completed', async () => {
  const findOrders = stubMethod(Order, 'find', () => chain([]));
  const findSessions = stubMethod(GameSession, 'find', () => chain([]));
  try {
    const result = await rewardService.listPendingPlays('64b000000000000000000001');
    assert.deepEqual(result, { count: 0, plays: [] });
    assert.equal(findSessions.calls.length, 0);
  } finally {
    findOrders.restore();
    findSessions.restore();
  }
});

test('listPendingPlays only ever reads (no create/update/delete)', async () => {
  const orders = [{ _id: ORDER_A, total: 1000, updatedAt: new Date(NOW) }];
  const writeCalls: string[] = [];
  const findOrders = stubMethod(Order, 'find', () => chain(orders));
  const findSessions = stubMethod(GameSession, 'find', () => chain([]));
  const originals = ['create', 'updateOne', 'updateMany', 'findOneAndUpdate', 'deleteOne'].map(
    (method) => {
      const own = Object.getOwnPropertyDescriptor(GameSession as unknown as Record<string, unknown>, method);
      (GameSession as unknown as Record<string, unknown>)[method] = () => {
        writeCalls.push(method);
        return Promise.resolve(null);
      };
      return { method, own };
    },
  );
  try {
    await rewardService.listPendingPlays('64b000000000000000000001');
    assert.deepEqual(writeCalls, [], 'polling must never write');
  } finally {
    findOrders.restore();
    findSessions.restore();
    for (const { method, own } of originals) {
      if (own) Object.defineProperty(GameSession, method, own);
      else delete (GameSession as unknown as Record<string, unknown>)[method];
    }
  }
});
