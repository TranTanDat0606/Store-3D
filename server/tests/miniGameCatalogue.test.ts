import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MINI_GAME_SEEDS } from '../src/config/miniGames';
import { GameRewardTier, MiniGame } from '../src/models';
import { ensureMiniGameCatalogue } from '../src/services/miniGameService';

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

test('seeds expose treasure-hunt and no longer seed quick-reaction', () => {
  const keys = MINI_GAME_SEEDS.map((seed) => seed.key);
  assert.ok(keys.includes('treasure-hunt'));
  assert.ok(!keys.includes('quick-reaction'));
  assert.equal(new Set(keys).size, keys.length, 'seed keys must be unique');
  assert.equal(keys.length, 6, 'the assignable catalogue stays at six games');

  const treasure = MINI_GAME_SEEDS.find((seed) => seed.key === 'treasure-hunt');
  assert.ok(treasure);
  assert.equal(treasure.name, 'Đào kho báu');
  assert.equal(treasure.config.durationSeconds, 30);
  assert.equal(treasure.config.targetScore, 80);
  // The scoring formula tops out at 110, so the validation ceiling is 120.
  assert.equal(treasure.config.maxScore, 120);
  assert.ok(treasure.config.instructions.length > 0);
});

test('catalogue boot retires quick-reaction without deleting it', async () => {
  const restores: Array<() => void> = [];
  try {
    restores.push(
      stubMethod(MiniGame, 'findOneAndUpdate', (_filter: unknown, update: unknown) => {
        const setOnInsert = (update as { $setOnInsert?: { key?: string } }).$setOnInsert;
        return Promise.resolve({ _id: `game-${setOnInsert?.key ?? 'unknown'}`, ...setOnInsert });
      }).restore,
    );
    restores.push(stubMethod(GameRewardTier, 'updateOne', () => Promise.resolve({})).restore);

    const retire = stubMethod(MiniGame, 'updateOne', () => Promise.resolve({ acknowledged: true }));
    restores.push(retire.restore);

    // A delete would destroy legacy sessions/statistics — fail loudly if called.
    restores.push(
      stubMethod(MiniGame, 'deleteOne', () => {
        throw new Error('quick-reaction must never be deleted');
      }).restore,
    );
    restores.push(
      stubMethod(MiniGame, 'deleteMany', () => {
        throw new Error('quick-reaction must never be deleted');
      }).restore,
    );

    await ensureMiniGameCatalogue();

    assert.equal(retire.calls.length, 1, 'retire runs exactly once per boot');
    assert.deepEqual(retire.calls[0][0], { key: 'quick-reaction', assignable: true });
    assert.deepEqual(retire.calls[0][1], {
      $set: { assignable: false, statusNote: 'Đã thay bằng Đào kho báu' },
    });
  } finally {
    for (const restore of restores.reverse()) restore();
  }
});
