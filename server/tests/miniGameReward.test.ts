import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AppError } from '../src/utils/AppError';
import { GameRewardTier, GameSession, MiniGame, Order, UserCoupon } from '../src/models';
import { rewardService } from '../src/services/rewardService';
import {
  drawRewardTier,
  isTierAvailable,
  validateRewardTiers,
  voucherDraftFor,
  type RewardTierLike,
} from '../src/services/miniGameReward';
import { pickAssignableGame } from '../src/services/miniGameService';

const ME = '64b000000000000000000001';
const ORDER_ID = '64b0000000000000000000a0';
const GAME_ID = '64b0000000000000000000a1';
const TIER_ID = '64b0000000000000000000a2';
const SESSION_ID = '64b0000000000000000000a3';
const NOW = new Date('2026-11-25T10:00:00.000Z');
const FUTURE = new Date(Date.now() + 10 * 60 * 1000);

function tier(overrides: Partial<RewardTierLike> = {}): RewardTierLike {
  return {
    key: 'first',
    label: 'Hạng nhất',
    probability: 100,
    type: 'percent',
    value: 10,
    minOrder: 0,
    maxDiscount: null,
    validDays: 14,
    stock: null,
    issued: 0,
    active: true,
    ...overrides,
  };
}

function isAppError(err: unknown, statusCode: number, message?: string): boolean {
  return (
    err instanceof AppError &&
    err.statusCode === statusCode &&
    (message === undefined || err.message === message)
  );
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

const GAME_DOC = {
  _id: GAME_ID,
  key: 'lucky-wheel',
  name: 'Vòng quay may mắn',
  description: 'Quay bánh xe',
  icon: 'Disc3',
  status: 'active',
  assignable: true,
  config: { durationSeconds: 30, targetScore: 60, maxScore: 100, instructions: ['Quay'] },
};

function tierDoc(overrides: Record<string, unknown> = {}) {
  return {
    _id: TIER_ID,
    key: 'first',
    label: 'Hạng nhất',
    probability: 100,
    type: 'percent',
    value: 10,
    minOrder: 0,
    maxDiscount: null,
    validDays: 14,
    stock: null,
    issued: 0,
    active: true,
    order: 1,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Probability validation
// ---------------------------------------------------------------------------

test('probability validation: active tiers must sum to 100', () => {
  assert.doesNotThrow(() =>
    validateRewardTiers([
      tier({ key: 'a', probability: 40 }),
      tier({ key: 'b', probability: 60, type: 'none', value: 0 }),
    ]),
  );

  assert.throws(
    () =>
      validateRewardTiers([
        tier({ key: 'a', probability: 40 }),
        tier({ key: 'b', probability: 50 }),
      ]),
    (err: unknown) => isAppError(err, 400),
  );

  // Inactive tiers do not count towards the 100% rule.
  assert.doesNotThrow(() =>
    validateRewardTiers([
      tier({ key: 'a', probability: 100 }),
      tier({ key: 'b', probability: 30, active: false }),
    ]),
  );
});

test('probability validation rejects negative values and invalid reward values', () => {
  const cases: RewardTierLike[][] = [
    [tier({ probability: -1 })],
    [tier({ probability: 101 })],
    [tier({ probability: 50 }), tier({ key: 'b', probability: 50, type: 'percent', value: 0 })],
    [tier({ probability: 50 }), tier({ key: 'b', probability: 50, type: 'percent', value: 101 })],
    [tier({ probability: 50 }), tier({ key: 'b', probability: 50, type: 'fixed', value: 0 })],
    [tier({ probability: 50 }), tier({ key: 'b', probability: 50, type: 'none', value: 5 })],
    [tier({ probability: 50 }), tier({ key: 'first', probability: 50 })],
    [tier({ probability: 50, stock: 5, issued: 6 }), tier({ key: 'b', probability: 50 })],
  ];
  for (const tiers of cases) {
    assert.throws(() => validateRewardTiers(tiers), (err: unknown) => isAppError(err, 400));
  }

  assert.throws(
    () => validateRewardTiers([tier({ active: false })]),
    (err: unknown) => isAppError(err, 400),
  );
});

// ---------------------------------------------------------------------------
// Weighted draw: server-authoritative, stock-aware, normalised
// ---------------------------------------------------------------------------

test('drawRewardTier is weighted by probability and never returns a sold-out tier', () => {
  const tiers = [
    tier({ key: 'special', probability: 10 }),
    tier({ key: 'common', probability: 90 }),
  ];
  assert.equal(drawRewardTier(tiers, 0)?.key, 'special');
  assert.equal(drawRewardTier(tiers, 0.099)?.key, 'special');
  assert.equal(drawRewardTier(tiers, 0.1)?.key, 'common');
  assert.equal(drawRewardTier(tiers, 0.999)?.key, 'common');

  // Sold-out tier is excluded and its mass redistributed over the rest.
  const soldOut = [
    tier({ key: 'special', probability: 10, stock: 1, issued: 1 }),
    tier({ key: 'common', probability: 90 }),
  ];
  assert.equal(drawRewardTier(soldOut, 0)?.key, 'common');
  assert.equal(isTierAvailable(soldOut[0]), false);

  // Nothing available → null (no voucher path).
  assert.equal(drawRewardTier([tier({ active: false })], 0.5), null);
  assert.equal(drawRewardTier([tier({ stock: 2, issued: 2 })], 0.5), null);
});

test('voucherDraftFor derives type, minOrder, cap and expiry; none yields null', () => {
  const draft = voucherDraftFor(
    tier({ type: 'fixed', value: 50_000, minOrder: 300_000, maxDiscount: 20_000, validDays: 7 }),
    NOW,
  );
  assert.ok(draft);
  assert.equal(draft.type, 'fixed');
  assert.equal(draft.value, 50_000);
  assert.equal(draft.minOrder, 300_000);
  assert.equal(draft.maxDiscount, 20_000);
  assert.equal(draft.expiresAt.toISOString(), new Date(NOW.getTime() + 7 * 86_400_000).toISOString());

  assert.equal(voucherDraftFor(tier({ type: 'none', value: 0 }), NOW), null);
});

// ---------------------------------------------------------------------------
// Random assignment excludes disabled / locked games
// ---------------------------------------------------------------------------

test('pickAssignableGame excludes disabled, locked and non-assignable games', () => {
  const games = [
    { key: 'disabled', status: 'disabled', assignable: true },
    { key: 'locked', status: 'locked', assignable: true },
    { key: 'legacy', status: 'active', assignable: false },
    { key: 'ok-a', status: 'active', assignable: true },
    { key: 'ok-b', status: 'active', assignable: true },
  ];
  assert.equal(pickAssignableGame(games, 0)?.key, 'ok-a');
  assert.equal(pickAssignableGame(games, 0.5)?.key, 'ok-b');
  assert.equal(pickAssignableGame(games, 0.999)?.key, 'ok-b');

  assert.equal(
    pickAssignableGame([
      { key: 'disabled', status: 'disabled', assignable: true },
      { key: 'locked', status: 'locked', assignable: true },
    ]),
    null,
  );
  assert.equal(pickAssignableGame([]), null);
});

// ---------------------------------------------------------------------------
// Service: assignment + reward integrity (stubbed model statics, no DB)
// ---------------------------------------------------------------------------

test('startGame assigns one random active game and stores the server-decided tier', async () => {
  const order = { _id: ORDER_ID, user: ME, status: 'completed' };
  const stubs = [
    stubMethod(Order, 'findById', async () => order),
    stubMethod(GameSession, 'findOne', async () => null),
    stubMethod(MiniGame, 'find', async () => [GAME_DOC]),
    stubMethod(GameRewardTier, 'find', async () => [tierDoc()]),
    stubMethod(GameSession, 'create', async (payload: unknown) => ({
      _id: SESSION_ID,
      ...(payload as Record<string, unknown>),
    })),
  ];
  try {
    const result = await rewardService.startGame(ME, { orderId: ORDER_ID });
    assert.equal(result.sessionId, SESSION_ID);
    assert.equal(result.game?.key, 'lucky-wheel');
    assert.equal(result.resumed, false);
    // The drawn tier must never leak to the client.
    assert.deepEqual(Object.keys(result).sort(), ['expiresAt', 'game', 'resumed', 'sessionId']);

    const createCall = stubs[4].calls[0][0] as Record<string, unknown>;
    assert.equal(createCall.rewardTier, TIER_ID, 'server draws and stores the reward tier');
    assert.equal(createCall.order, ORDER_ID);
  } finally {
    for (const stub of stubs.reverse()) stub.restore();
  }
});

test('startGame returns a safe 503 when no game is active (no invalid session)', async () => {
  let created = 0;
  const findById = stubMethod(Order, 'findById', async () => ({
    _id: ORDER_ID,
    user: ME,
    status: 'completed',
  }));
  const findOne = stubMethod(GameSession, 'findOne', async () => null);
  const find = stubMethod(MiniGame, 'find', async () => []);
  const create = stubMethod(GameSession, 'create', async () => {
    created += 1;
    return { _id: 'x' };
  });
  try {
    await assert.rejects(
      rewardService.startGame(ME, { orderId: ORDER_ID }),
      (err: unknown) => isAppError(err, 503),
    );
    assert.equal(created, 0, 'no play may be created without an assignable game');
  } finally {
    create.restore();
    find.restore();
    findOne.restore();
    findById.restore();
  }
});

test('startGame rejects a second play for an already-played order', async () => {
  const findById = stubMethod(Order, 'findById', async () => ({
    _id: ORDER_ID,
    user: ME,
    status: 'completed',
  }));
  const findOne = stubMethod(GameSession, 'findOne', async () => ({
    _id: SESSION_ID,
    user: ME,
    order: ORDER_ID,
    status: 'completed',
    expiresAt: FUTURE,
  }));
  try {
    await assert.rejects(
      rewardService.startGame(ME, { orderId: ORDER_ID }),
      (err: unknown) => isAppError(err, 400, 'Đơn hàng này đã được chơi game rồi'),
    );
  } finally {
    findOne.restore();
    findById.restore();
  }
});

test('concurrent start for the same order resolves to the winning session (unique index)', async () => {
  let findOneCalls = 0;
  const findById = stubMethod(Order, 'findById', async () => ({
    _id: ORDER_ID,
    user: ME,
    status: 'completed',
  }));
  const findOne = stubMethod(GameSession, 'findOne', async () => {
    findOneCalls += 1;
    if (findOneCalls === 1) return null; // race window: nothing yet
    return {
      _id: 'winner',
      user: ME,
      order: ORDER_ID,
      game: GAME_ID,
      status: 'active',
      expiresAt: FUTURE,
    };
  });
  const find = stubMethod(MiniGame, 'find', async () => [GAME_DOC]);
  const findByIdGame = stubMethod(MiniGame, 'findById', async () => GAME_DOC);
  const tiers = stubMethod(GameRewardTier, 'find', async () => [tierDoc()]);
  const create = stubMethod(GameSession, 'create', async () => {
    throw Object.assign(new Error('E11000 duplicate key'), { code: 11000 });
  });
  try {
    const result = await rewardService.startGame(ME, { orderId: ORDER_ID });
    assert.equal(result.sessionId, 'winner');
    assert.equal(result.resumed, true);
  } finally {
    create.restore();
    tiers.restore();
    findByIdGame.restore();
    find.restore();
    findOne.restore();
    findById.restore();
  }
});

// ---------------------------------------------------------------------------
// Service: completion issues at most one voucher
// ---------------------------------------------------------------------------

function activeSessionDoc(overrides: Record<string, unknown> = {}) {
  return {
    _id: SESSION_ID,
    user: ME,
    order: ORDER_ID,
    game: GAME_ID,
    rewardTier: TIER_ID,
    status: 'active',
    score: undefined,
    rewardCoupon: null,
    rewardSnapshot: null,
    rewardSkipped: null,
    expiresAt: FUTURE,
    completedAt: null,
    save: async () => undefined,
    ...overrides,
  };
}

test('completeGame issues exactly one server-generated voucher bound to the owner', async () => {
  const session = activeSessionDoc();
  const stubs = [
    stubMethod(GameSession, 'findById', async () => session),
    stubMethod(MiniGame, 'findById', async () => GAME_DOC),
    stubMethod(GameSession, 'findOneAndUpdate', async (_filter: unknown, update: unknown) => ({
      ...session,
      status: 'completed',
      score: (update as { $set: { score: number } }).$set.score,
      completedAt: new Date(),
    })),
    stubMethod(GameRewardTier, 'findById', async () => tierDoc({ stock: 5, issued: 0 })),
    stubMethod(GameRewardTier, 'findOneAndUpdate', async () => tierDoc({ stock: 5, issued: 1 })),
    stubMethod(UserCoupon, 'create', async (payload: unknown) => {
      const data = payload as Record<string, unknown>;
      assert.equal(data.user, ME, 'voucher belongs to the authenticated customer');
      assert.equal(data.orderId, ORDER_ID);
      assert.equal(data.type, 'percent');
      assert.equal(data.discount, 10);
      assert.match(String(data.code), /^REWARD-[0-9A-F]{8}$/);
      return { _id: 'voucher1', ...data };
    }),
  ];
  try {
    const result = await rewardService.completeGame(ME, { sessionId: SESSION_ID, score: 80 });
    assert.equal(result.score, 80);
    assert.ok(result.reward);
    assert.equal(result.reward.type, 'percent');
    assert.equal(result.reward.value, 10);
    assert.match(result.reward.code, /^REWARD-[0-9A-F]{8}$/);
    assert.equal(stubs[5].calls.length, 1, 'only one voucher per play');
  } finally {
    for (const stub of stubs.reverse()) stub.restore();
  }
});

test('completeGame returns the stored outcome on duplicate submission (no second voucher)', async () => {
  const completed = activeSessionDoc({
    status: 'completed',
    score: 80,
    rewardCoupon: 'voucher1',
    rewardSnapshot: {
      code: 'REWARD-AAAAAAAA',
      label: 'Hạng nhất',
      type: 'percent',
      value: 10,
      minOrder: 0,
      maxDiscount: null,
      expiresAt: new Date('2026-12-09T00:00:00.000Z'),
    },
  });
  let voucherCreates = 0;
  const findById = stubMethod(GameSession, 'findById', async () => completed);
  const findGame = stubMethod(MiniGame, 'findById', async () => GAME_DOC);
  const findOneAndUpdate = stubMethod(GameSession, 'findOneAndUpdate', async () => null);
  const create = stubMethod(UserCoupon, 'create', async () => {
    voucherCreates += 1;
    return { _id: 'voucher2' };
  });
  try {
    const result = await rewardService.completeGame(ME, { sessionId: SESSION_ID, score: 80 });
    assert.equal(result.reward?.code, 'REWARD-AAAAAAAA');
    assert.equal(voucherCreates, 0, 'a retried completion must not mint another voucher');
  } finally {
    create.restore();
    findOneAndUpdate.restore();
    findGame.restore();
    findById.restore();
  }
});

test('completeGame skips the voucher when the tier stock is exhausted', async () => {
  const session = activeSessionDoc();
  let voucherCreates = 0;
  const stubs = [
    stubMethod(GameSession, 'findById', async () => session),
    stubMethod(MiniGame, 'findById', async () => GAME_DOC),
    stubMethod(GameSession, 'findOneAndUpdate', async (_filter: unknown, update: unknown) => ({
      ...session,
      status: 'completed',
      score: (update as { $set: { score: number } }).$set.score,
      completedAt: new Date(),
    })),
    stubMethod(GameRewardTier, 'findById', async () => tierDoc({ stock: 1, issued: 1 })),
    stubMethod(GameRewardTier, 'findOneAndUpdate', async () => null),
    stubMethod(UserCoupon, 'create', async () => {
      voucherCreates += 1;
      return { _id: 'voucher3' };
    }),
  ];
  try {
    const result = await rewardService.completeGame(ME, { sessionId: SESSION_ID, score: 50 });
    assert.equal(result.reward, null);
    assert.equal(result.rewardSkipped, 'stock-exhausted');
    assert.equal(voucherCreates, 0);
  } finally {
    for (const stub of stubs.reverse()) stub.restore();
  }
});

test('startTestGame creates an order-less session that can never mint a voucher', async () => {
  let created: Record<string, unknown> | null = null;
  const stubs = [
    stubMethod(GameSession, 'findOne', async () => null),
    stubMethod(MiniGame, 'find', async () => [GAME_DOC]),
    stubMethod(GameSession, 'create', async (payload: Record<string, unknown>) => {
      created = payload;
      return { _id: SESSION_ID, ...payload };
    }),
  ];
  try {
    const result = await rewardService.startTestGame(ME);
    assert.equal(result.game?.key, 'lucky-wheel');
    assert.equal(result.resumed, false);
    assert.ok(created, 'a session should be persisted');
    const payload = created as Record<string, unknown>;
    assert.equal(payload.order, null);
    assert.equal(payload.rewardSkipped, 'test-play');
    assert.equal(payload.status, 'active');
    assert.equal(payload.user, ME);
  } finally {
    for (const stub of stubs.reverse()) stub.restore();
  }
});

test('startTestGame without a key only offers active assignable games', async () => {
  const findGames = stubMethod(MiniGame, 'find', async () => [GAME_DOC]);
  const stubs = [
    stubMethod(GameSession, 'findOne', async () => null),
    findGames,
    stubMethod(GameSession, 'create', async (payload: Record<string, unknown>) => ({
      _id: SESSION_ID,
      ...payload,
    })),
  ];
  try {
    await rewardService.startTestGame(ME);
    assert.deepEqual(findGames.calls[0][0], { assignable: true, status: 'active' });
  } finally {
    for (const stub of stubs.reverse()) stub.restore();
  }
});

test('startTestGame with gameKey previews that exact game even when it is disabled', async () => {
  const disabled = {
    ...GAME_DOC,
    _id: '64b0000000000000000000a4',
    key: 'scratch-card',
    status: 'disabled',
    assignable: false,
  };
  let created: Record<string, unknown> | null = null;
  const retire = stubMethod(GameSession, 'updateMany', async () => ({ modifiedCount: 1 }));
  const stubs = [
    stubMethod(MiniGame, 'findOne', async () => disabled),
    retire,
    stubMethod(GameSession, 'create', async (payload: Record<string, unknown>) => {
      created = payload;
      return { _id: SESSION_ID, ...payload };
    }),
  ];
  try {
    const result = await rewardService.startTestGame(ME, 'scratch-card');
    assert.equal(result.game?.key, 'scratch-card');
    assert.ok(created, 'a session should be persisted');
    assert.equal((created as Record<string, unknown>).order, null);
    assert.equal((created as Record<string, unknown>).rewardSkipped, 'test-play');
    assert.equal(retire.calls.length, 1);
    assert.deepEqual(retire.calls[0][0], { user: ME, order: null, status: 'active' });
  } finally {
    for (const stub of stubs.reverse()) stub.restore();
  }
});

test('startTestGame rejects an unknown gameKey with 404', async () => {
  const stubs = [stubMethod(MiniGame, 'findOne', async () => null)];
  try {
    await assert.rejects(
      () => rewardService.startTestGame(ME, 'does-not-exist'),
      (err: unknown) => isAppError(err, 404),
    );
  } finally {
    for (const stub of stubs.reverse()) stub.restore();
  }
});

test('completeGame on an admin test play never mints a voucher', async () => {
  const session = activeSessionDoc({ order: null, rewardTier: null });
  let voucherCreates = 0;
  const stubs = [
    stubMethod(GameSession, 'findById', async () => session),
    stubMethod(MiniGame, 'findById', async () => GAME_DOC),
    stubMethod(GameSession, 'findOneAndUpdate', async (_filter: unknown, update: unknown) => ({
      ...session,
      status: 'completed',
      score: (update as { $set: { score: number } }).$set.score,
      completedAt: new Date(),
    })),
    stubMethod(UserCoupon, 'create', async () => {
      voucherCreates += 1;
      return { _id: 'voucher4' };
    }),
  ];
  try {
    const result = await rewardService.completeGame(ME, { sessionId: SESSION_ID, score: 40 });
    assert.equal(result.reward, null);
    assert.equal(result.rewardSkipped, 'test-play');
    assert.equal(voucherCreates, 0);
  } finally {
    for (const stub of stubs.reverse()) stub.restore();
  }
});
