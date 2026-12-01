import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AppError, FORBIDDEN_MESSAGE } from '../src/utils/AppError';
import { GameSession, GameSessionStatus } from '../src/models';
import { rewardService } from '../src/services/rewardService';

interface CompletionSeams {
  validateGameCompletion: (
    session: { user: unknown; status: string; expiresAt: Date; order?: unknown } | null,
    userId: unknown,
    score: number,
    now: Date,
    maxScore?: number,
  ) => { score: number };
}

/**
 * Loads the completion seam lazily so each title fails on its own assertion,
 * not on module resolution.
 */
async function loadSeams(): Promise<CompletionSeams> {
  const mod = (await import('../src/services/rewardService')) as unknown as Record<string, unknown>;
  const missing = ['validateGameCompletion'].filter((name) => typeof mod[name] !== 'function');
  assert.deepEqual(missing, [], `seams not implemented yet: ${missing.join(', ')}`);
  return mod as unknown as CompletionSeams;
}

const NOW = new Date('2026-10-17T10:00:00.000Z');
const ME = '64b000000000000000000001';
const SOMEONE_ELSE = '64b000000000000000000002';

function activeSession(overrides: Record<string, unknown> = {}) {
  return {
    user: ME,
    status: GameSessionStatus.Active,
    expiresAt: new Date(NOW.getTime() + 5 * 60 * 1000),
    order: '64b000000000000000000010',
    ...overrides,
  };
}

function isAppError(err: unknown, statusCode: number, message: string): boolean {
  return err instanceof AppError && err.statusCode === statusCode && err.message === message;
}

/** Replaces one static model method for one test (zero-dep stub, restored after). */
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

// --- GAP-6: a completion must reference a session that exists (404) ---

test('game completion requires an existing session (404 otherwise)', async () => {
  const { validateGameCompletion } = await loadSeams();

  assert.throws(
    () => validateGameCompletion(null, ME, 100, NOW),
    (err: unknown) => isAppError(err, 404, 'Không tìm thấy phiên chơi'),
  );

  // Wire: completeGame answers 404 before touching any state when the session
  // does not exist (no findOneAndUpdate, no coupon creation).
  const findById = stubMethod(GameSession, 'findById', () => null);
  try {
    await assert.rejects(
      rewardService.completeGame(ME, { sessionId: '64b000000000000000000099', score: 100 }),
      (err: unknown) => isAppError(err, 404, 'Không tìm thấy phiên chơi'),
    );
    assert.equal(findById.calls.length, 1, 'service must look the session up first');
  } finally {
    findById.restore();
  }
});

// --- GAP-6: a session belongs to exactly one user (403) ---

test('game completion rejects sessions owned by another user (403)', async () => {
  const { validateGameCompletion } = await loadSeams();

  assert.throws(
    () => validateGameCompletion(activeSession({ user: SOMEONE_ELSE }), ME, 100, NOW),
    (err: unknown) => isAppError(err, 403, FORBIDDEN_MESSAGE),
  );

  // Wire: the service answers 403 with the shared forbidden copy.
  const findById = stubMethod(GameSession, 'findById', () =>
    activeSession({ user: SOMEONE_ELSE }),
  );
  try {
    await assert.rejects(
      rewardService.completeGame(ME, { sessionId: '64b000000000000000000099', score: 100 }),
      (err: unknown) => isAppError(err, 403, FORBIDDEN_MESSAGE),
    );
  } finally {
    findById.restore();
  }
});

// --- GAP-6: only an unexpired, still-active session can be completed (400) ---

test('game completion rejects expired or non-active sessions (400)', async () => {
  const { validateGameCompletion } = await loadSeams();

  // Non-active (already completed / expired state) — no replay, ever.
  for (const status of [GameSessionStatus.Completed, GameSessionStatus.Expired]) {
    assert.throws(
      () => validateGameCompletion(activeSession({ status }), ME, 100, NOW),
      (err: unknown) => isAppError(err, 400, 'Phiên chơi đã kết thúc'),
      `status ${status} must be rejected`,
    );
  }

  // Active but past its session window (expiry boundary: exactly now is out).
  assert.throws(
    () => validateGameCompletion(activeSession({ expiresAt: NOW }), ME, 100, NOW),
    (err: unknown) => isAppError(err, 400, 'Phiên chơi đã hết hạn'),
  );
  assert.throws(
    () =>
      validateGameCompletion(
        activeSession({ expiresAt: new Date(NOW.getTime() - 1) }),
        ME,
        100,
        NOW,
      ),
    (err: unknown) => isAppError(err, 400, 'Phiên chơi đã hết hạn'),
  );

  // A session one millisecond inside the window stays valid.
  assert.doesNotThrow(() =>
    validateGameCompletion(activeSession({ expiresAt: new Date(NOW.getTime() + 1) }), ME, 100, NOW),
  );
});

// --- GAP-6: the score is range-checked server-side, never trusted (0..200) ---

test('game completion rejects scores outside 0..200', async () => {
  const { validateGameCompletion } = await loadSeams();

  assert.throws(
    () => validateGameCompletion(activeSession(), ME, -1, NOW),
    (err: unknown) => isAppError(err, 400, 'Điểm không được âm'),
  );
  assert.throws(
    () => validateGameCompletion(activeSession(), ME, 201, NOW),
    (err: unknown) => isAppError(err, 400, 'Điểm tối đa 200'),
  );

  // Both endpoints of the allowed range pass through untouched.
  assert.deepEqual(validateGameCompletion(activeSession(), ME, 0, NOW), { score: 0 });
  assert.deepEqual(validateGameCompletion(activeSession(), ME, 200, NOW), { score: 200 });
});

// --- per-game max score replaces the old global 200 ceiling ---

test('game completion uses the assigned game max score', async () => {
  const { validateGameCompletion } = await loadSeams();

  assert.deepEqual(validateGameCompletion(activeSession(), ME, 250, NOW, 500), { score: 250 });
  assert.throws(
    () => validateGameCompletion(activeSession(), ME, 251, NOW, 250),
    (err: unknown) => isAppError(err, 400, 'Điểm tối đa 250'),
  );
  assert.throws(
    () => validateGameCompletion(activeSession(), ME, 1.5, NOW, 500),
    (err: unknown) => isAppError(err, 400, 'Điểm không hợp lệ'),
  );
});

