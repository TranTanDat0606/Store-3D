import { GameRewardTier, GameSession, MiniGame, MiniGameStatus, UserCoupon, type IMiniGameConfig } from '../models';
import { AppError, resourceNotFound } from '../utils/AppError';
import { DEFAULT_REWARD_TIER_SEEDS, MINI_GAME_SEEDS } from '../config/miniGames';
import {
  validateRewardTiers,
  type RewardKind,
  type RewardTierLike,
} from './miniGameReward';

/** Shape shared by the pure assignment helper and the DB documents. */
export interface AssignableLike {
  key: string;
  status: string;
  assignable: boolean;
}

/** Only `active` + `assignable` games enter the random pool — never disabled/locked. */
export function isAssignable(game: AssignableLike): boolean {
  return game.assignable && game.status === MiniGameStatus.Active;
}

/**
 * Pure random assignment seam. `roll` is a [0,1) float from the caller
 * (`crypto.randomInt` on the server), so the selection is testable without
 * touching the DB. Returns `null` when no game is assignable.
 */
export function pickAssignableGame<T extends AssignableLike>(games: T[], roll = Math.random()): T | null {
  const pool = games.filter(isAssignable);
  if (pool.length === 0) return null;
  const index = Math.min(Math.floor(roll * pool.length), pool.length - 1);
  return pool[index];
}

export interface AdminTierInput {
  key: string;
  label: string;
  probability: number;
  type: RewardKind;
  value: number;
  minOrder: number;
  maxDiscount?: number | null;
  validDays: number;
  stock?: number | null;
  active: boolean;
}

export interface MiniGameStats {
  plays: number;
  completed: number;
  wins: number;
  noReward: number;
  vouchersIssued: number;
  byTier: Record<string, number>;
}

const EMPTY_STATS: MiniGameStats = {
  plays: 0,
  completed: 0,
  wins: 0,
  noReward: 0,
  vouchersIssued: 0,
  byTier: {},
};

/**
 * Ensures the six games and their default reward tiers exist.
 *
 * Idempotent and non-destructive: `$setOnInsert` only writes on creation, so a
 * restart never overwrites admin edits (status, config, probabilities).
 */
export async function ensureMiniGameCatalogue(): Promise<void> {
  for (const seed of MINI_GAME_SEEDS) {
    const game = await MiniGame.findOneAndUpdate(
      { key: seed.key },
      {
        $setOnInsert: {
          key: seed.key,
          name: seed.name,
          description: seed.description,
          icon: seed.icon,
          order: seed.order,
          status: MiniGameStatus.Active,
          assignable: true,
          config: seed.config,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    for (const tier of DEFAULT_REWARD_TIER_SEEDS) {
      await GameRewardTier.updateOne(
        { game: game._id, key: tier.key },
        {
          $setOnInsert: {
            game: game._id,
            key: tier.key,
            label: tier.label,
            probability: tier.probability,
            type: tier.type,
            value: tier.value,
            minOrder: tier.minOrder,
            maxDiscount: tier.maxDiscount,
            validDays: tier.validDays,
            stock: tier.stock,
            issued: 0,
            active: true,
            order: tier.order,
          },
        },
        { upsert: true },
      );
    }
  }

  // Retire the replaced game without deleting it: old sessions and their
  // statistics still reference the document, but it can no longer be assigned.
  await MiniGame.updateOne(
    { key: 'quick-reaction', assignable: true },
    { $set: { assignable: false, statusNote: 'Đã thay bằng Đào kho báu' } },
  );
}

/**
 * Boot-time index migration for `gamesessions`.
 *
 * Two historical index shapes are removed:
 * - the legacy TTL index on `expiresAt`, which deleted plays 5 minutes after
 *   creation and silently re-enabled a second play for the same order;
 * - the legacy PLAIN unique indexes `{user, order}` / `{order}`. MongoDB treats
 *   a null/missing value as a real key, so every order-less admin test session
 *   collided with the previous one (E11000 → HTTP 409). The schema now declares
 *   partial unique indexes filtered on `order: { $type: 'objectId' }`, so only
 *   real order ids are indexed.
 *
 * Mongoose never replaces an index on its own, so this runs at boot and is a
 * no-op once the correct indexes exist.
 */
export async function migrateGameSessionIndexes(): Promise<void> {
  try {
    const indexes = await GameSession.collection.indexes();
    for (const index of indexes) {
      const key = index.key as Record<string, unknown> | undefined;
      const name = index.name as string;
      if (!key) continue;

      if (index.expireAfterSeconds !== undefined && 'expiresAt' in key) {
        await GameSession.collection.dropIndex(name);
        console.log(`[MiniGame] Dropped legacy TTL index ${name}`);
        continue;
      }

      const isUserOrder = key.user === 1 && key.order === 1;
      const isOrderOnly = Object.keys(key).length === 1 && key.order === 1;
      if ((isUserOrder || isOrderOnly) && index.unique && !index.partialFilterExpression) {
        await GameSession.collection.dropIndex(name);
        console.log(`[MiniGame] Dropped legacy unique index ${name}`);
      }
    }

    // Re-create the declared partial indexes now that the legacy names are free.
    await GameSession.createIndexes();
  } catch (error) {
    // 26 = NamespaceNotFound (fresh DB without the collection yet).
    if ((error as { code?: number }).code !== 26) {
      console.warn('[MiniGame] Could not migrate gamesessions indexes:', error);
    }
  }
}

class MiniGameService {
  private async statsFor(gameIds: unknown[]): Promise<Map<string, MiniGameStats>> {
    const map = new Map<string, MiniGameStats>();
    if (gameIds.length === 0) return map;

    const sessionRows = await GameSession.aggregate<{
      _id: unknown;
      plays: number;
      completed: number;
      wins: number;
      noReward: number;
    }>([
      { $match: { game: { $in: gameIds } } },
      {
        $group: {
          _id: '$game',
          plays: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          wins: { $sum: { $cond: [{ $ne: ['$rewardCoupon', null] }, 1, 0] } },
          noReward: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$status', 'completed'] },
                    { $eq: ['$rewardCoupon', null] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]);

    for (const row of sessionRows) {
      map.set(String(row._id), {
        ...EMPTY_STATS,
        plays: row.plays,
        completed: row.completed,
        wins: row.wins,
        noReward: row.noReward,
      });
    }

    const tierRows = await GameSession.aggregate<{ _id: { game: unknown; tier: unknown }; count: number }>([
      { $match: { game: { $in: gameIds }, rewardTier: { $ne: null } } },
      { $group: { _id: { game: '$game', tier: '$rewardTier' }, count: { $sum: 1 } } },
    ]);
    for (const row of tierRows) {
      const key = String(row._id.game);
      const stats = map.get(key) ?? { ...EMPTY_STATS };
      stats.byTier[String(row._id.tier)] = row.count;
      map.set(key, stats);
    }

    const voucherRows = await UserCoupon.aggregate<{ _id: unknown; count: number }>([
      { $match: { game: { $in: gameIds } } },
      { $group: { _id: '$game', count: { $sum: 1 } } },
    ]);
    for (const row of voucherRows) {
      const key = String(row._id);
      const stats = map.get(key) ?? { ...EMPTY_STATS };
      stats.vouchersIssued = row.count;
      map.set(key, stats);
    }

    return map;
  }

  /** Admin list: six games, their tiers and derived statistics. */
  async list() {
    const games = await MiniGame.find().sort({ order: 1, createdAt: 1 }).lean();
    const ids = games.map((game) => game._id);
    const tiers = await GameRewardTier.find({ game: { $in: ids } }).sort({ order: 1 }).lean();
    const stats = await this.statsFor(ids);

    return games.map((game) => {
      const gameId = String(game._id);
      return {
        _id: gameId,
        key: game.key,
        name: game.name,
        description: game.description,
        icon: game.icon,
        status: game.status,
        statusNote: game.statusNote ?? '',
        assignable: game.assignable,
        order: game.order,
        config: game.config,
        tiers: tiers
          .filter((tier) => String(tier.game) === gameId)
          .map((tier) => ({
            _id: String(tier._id),
            key: tier.key,
            label: tier.label,
            probability: tier.probability,
            type: tier.type,
            value: tier.value,
            minOrder: tier.minOrder,
            maxDiscount: tier.maxDiscount ?? null,
            validDays: tier.validDays,
            stock: tier.stock ?? null,
            issued: tier.issued,
            active: tier.active,
            order: tier.order,
          })),
        stats: stats.get(gameId) ?? { ...EMPTY_STATS },
      };
    });
  }

  /** Enabled / disabled / locked toggle (disabled & locked are never assigned). */
  async updateStatus(key: string, status: string, note?: string) {
    if (!Object.values(MiniGameStatus).includes(status as MiniGameStatus)) {
      throw new AppError('Trạng thái trò chơi không hợp lệ', 400);
    }
    const game = await MiniGame.findOneAndUpdate(
      { key },
      { $set: { status, statusNote: note?.trim() ?? '' } },
      { new: true },
    );
    if (!game) throw resourceNotFound('mini-game');
    return game;
  }

  /** Gameplay/scoring config. Validated here because maxScore >= targetScore is cross-field. */
  async updateConfig(key: string, config: IMiniGameConfig) {
    if (config.maxScore < config.targetScore) {
      throw new AppError('Điểm tối đa phải lớn hơn hoặc bằng điểm mục tiêu', 400);
    }
    const game = await MiniGame.findOneAndUpdate(
      { key },
      {
        $set: {
          'config.durationSeconds': config.durationSeconds,
          'config.targetScore': config.targetScore,
          'config.maxScore': config.maxScore,
          'config.instructions': config.instructions,
        },
      },
      { new: true },
    );
    if (!game) throw resourceNotFound('mini-game');
    return game;
  }

  /**
   * Full replacement of a game's reward tiers.
   *
   * Submitted tiers are upserted (their `issued` counter is preserved). A tier
   * removed by the admin is deleted only when it never issued a voucher;
   * otherwise it is deactivated, so historical voucher references stay valid.
   */
  async replaceTiers(key: string, tiers: AdminTierInput[]) {
    const game = await MiniGame.findOne({ key });
    if (!game) throw resourceNotFound('mini-game');

    const existing = await GameRewardTier.find({ game: game._id });
    const byKey = new Map(existing.map((tier) => [tier.key, tier]));

    const merged: RewardTierLike[] = tiers.map((tier) => ({
      ...tier,
      stock: tier.stock ?? null,
      maxDiscount: tier.maxDiscount ?? null,
      issued: byKey.get(tier.key)?.issued ?? 0,
    }));
    validateRewardTiers(merged);

    for (const [index, tier] of tiers.entries()) {
      await GameRewardTier.findOneAndUpdate(
        { game: game._id, key: tier.key },
        {
          $set: {
            label: tier.label,
            probability: tier.probability,
            type: tier.type,
            value: tier.value,
            minOrder: tier.minOrder,
            maxDiscount: tier.maxDiscount ?? null,
            validDays: tier.validDays,
            stock: tier.stock ?? null,
            active: tier.active,
            order: index + 1,
          },
          $setOnInsert: { game: game._id, key: tier.key, issued: 0 },
        },
        { upsert: true, runValidators: true },
      );
    }

    const submitted = new Set(tiers.map((tier) => tier.key));
    for (const tier of existing) {
      if (submitted.has(tier.key)) continue;
      if (tier.issued > 0) {
        tier.active = false;
        await tier.save();
      } else {
        await GameRewardTier.deleteOne({ _id: tier._id });
      }
    }

    return this.findTiers(game._id);
  }

  private async findTiers(gameId: unknown) {
    const tiers = await GameRewardTier.find({ game: gameId }).sort({ order: 1 }).lean();
    return tiers.map((tier) => ({ ...tier, _id: String(tier._id), game: String(tier.game) }));
  }

  /** Statistics for one game or all games (admin dashboard). */
  async statistics(key?: string) {
    if (!key) {
      const games = await MiniGame.find().sort({ order: 1 }).lean();
      const stats = await this.statsFor(games.map((game) => game._id));
      return games.map((game) => ({
        key: game.key,
        name: game.name,
        status: game.status,
        stats: stats.get(String(game._id)) ?? { ...EMPTY_STATS },
      }));
    }

    const game = await MiniGame.findOne({ key });
    if (!game) throw resourceNotFound('mini-game');
    const stats = await this.statsFor([game._id]);
    return {
      key: game.key,
      name: game.name,
      status: game.status,
      stats: stats.get(String(game._id)) ?? { ...EMPTY_STATS },
    };
  }
}

export const miniGameService = new MiniGameService();
