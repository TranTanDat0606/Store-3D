import crypto from 'crypto';
import type { HydratedDocument } from 'mongoose';
import {
  GameRewardTier,
  GameSession,
  GameSessionStatus,
  MiniGame,
  MiniGameStatus,
  Order,
  OrderStatus,
  UserCoupon,
  UserCouponSource,
  type IGameRewardTier,
  type IGameSession,
  type IMiniGame,
  type IRewardSnapshot,
} from '../models';
import { AppError, FORBIDDEN_MESSAGE, resourceNotFound } from '../utils/AppError';
import { MAX_GAME_SCORE } from '../config/rewards';
import { MINI_GAME_SESSION_TIMEOUT_MS } from '../config/miniGames';
import {
  drawRewardTier,
  voucherDraftFor,
  type RewardKind,
  type RewardTierLike,
} from './miniGameReward';
import { pickAssignableGame } from './miniGameService';
import type { CompleteGameInput, StartGameInput } from '../validators/reward';

/**
 * GAP-6 — server-side validation of a game completion (pure seam).
 *
 * The score is cosmetic/statistical only: the reward was already decided by the
 * server from the admin-configured probability tiers when the session started,
 * so a tampered score can never change the outcome. This seam still validates
 * identity, session state, expiry and a per-game score range.
 */
export function validateGameCompletion(
  session: {
    user: unknown;
    status: string;
    expiresAt: Date;
    order?: unknown;
    rewardSnapshot?: unknown;
  } | null,
  userId: unknown,
  score: number,
  now: Date,
  maxScore: number = MAX_GAME_SCORE,
): { score: number } {
  if (!session) throw new AppError('Không tìm thấy phiên chơi', 404);
  if (String(session.user) !== String(userId)) throw new AppError(FORBIDDEN_MESSAGE, 403);
  if (session.status !== GameSessionStatus.Active) throw new AppError('Phiên chơi đã kết thúc', 400);
  if (new Date(session.expiresAt).getTime() <= now.getTime()) {
    throw new AppError('Phiên chơi đã hết hạn', 400);
  }
  if (!Number.isInteger(score)) throw new AppError('Điểm không hợp lệ', 400);
  if (score < 0) throw new AppError('Điểm không được âm', 400);
  if (score > maxScore) throw new AppError(`Điểm tối đa ${maxScore}`, 400);
  return { score };
}

export interface AssignedGameInfo {
  key: string;
  name: string;
  description: string;
  icon: string;
  config: {
    durationSeconds: number;
    targetScore: number;
    maxScore: number;
    instructions: string[];
  };
}

export interface RewardPayload {
  code: string;
  label: string;
  type: 'percent' | 'fixed';
  /** Percent value or fixed VND amount — `discount` mirrors it for older clients. */
  value: number;
  discount: number;
  minOrder: number;
  maxDiscount: number | null;
  expiresAt: Date;
}

export interface GameResultPayload {
  score: number;
  game: AssignedGameInfo | null;
  reward: RewardPayload | null;
  rewardSkipped: string | null;
}

/** One completed order still holding an unused mini-game play. */
export interface PendingPlayPayload {
  orderId: string;
  orderCode: string;
  total: number;
  completedAt: Date;
}

export interface PendingPlaysPayload {
  count: number;
  plays: PendingPlayPayload[];
}

/**
 * Pure seam: does this completed order still owe the customer a play?
 *
 * Entitlement is derived from the order itself (the existing single source of
 * truth) plus the one-session-per-order rule — nothing is created or consumed
 * by asking:
 * - no session yet            → pending (never played);
 * - `completed` session       → not pending (already played, voucher issued);
 * - `expired` session         → pending (the server reuses the same document);
 * - `active` but past expiry  → pending (same reuse rule);
 * - `active` and unexpired    → not pending (a play is literally in progress).
 */
export function isPendingPlay(
  session: { status: string; expiresAt: Date } | null | undefined,
  now: number = Date.now(),
): boolean {
  if (!session) return true;
  if (session.status === GameSessionStatus.Completed) return false;
  if (session.status === GameSessionStatus.Expired) return true;
  return new Date(session.expiresAt).getTime() <= now;
}

type TierDoc = IGameRewardTier & { _id: unknown };

function rollUnit(): number {
  return crypto.randomInt(0, 1_000_000) / 1_000_000;
}

function toGameInfo(game: IMiniGame): AssignedGameInfo {
  return {
    key: game.key,
    name: game.name,
    description: game.description,
    icon: game.icon,
    config: {
      durationSeconds: game.config.durationSeconds,
      targetScore: game.config.targetScore,
      maxScore: game.config.maxScore,
      instructions: [...(game.config.instructions ?? [])],
    },
  };
}

function toTierLike(tier: TierDoc): RewardTierLike {
  return {
    key: tier.key,
    label: tier.label,
    probability: tier.probability,
    type: tier.type as RewardKind,
    value: tier.value,
    minOrder: tier.minOrder,
    maxDiscount: tier.maxDiscount ?? null,
    validDays: tier.validDays,
    stock: tier.stock ?? null,
    issued: tier.issued,
    active: tier.active,
  };
}

function snapshotToReward(snapshot: IRewardSnapshot): RewardPayload {
  return {
    code: snapshot.code,
    label: snapshot.label,
    type: snapshot.type,
    value: snapshot.value,
    discount: snapshot.value,
    minOrder: snapshot.minOrder,
    maxDiscount: snapshot.maxDiscount ?? null,
    expiresAt: snapshot.expiresAt,
  };
}

function isDuplicateKey(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: number }).code === 11000;
}

function sanitizeMeta(meta: Record<string, number> | undefined): Record<string, number> | undefined {
  if (!meta) return undefined;
  const clean: Record<string, number> = {};
  for (const [key, value] of Object.entries(meta).slice(0, 20)) {
    if (typeof value === 'number' && Number.isFinite(value)) {
      clean[key.slice(0, 40)] = value;
    }
  }
  return clean;
}

class RewardService {
  /**
   * Every completed order of this user that still owes a mini-game play.
   *
   * Read-only: it never creates a session, never draws a reward tier and never
   * touches a voucher, so polling cannot mint plays. The answer is derived from
   * the orders + their existing sessions, which keeps the order as the single
   * entitlement record (no second store to drift out of sync).
   */
  async listPendingPlays(userId: string): Promise<PendingPlaysPayload> {
    const orders = await Order.find({ user: userId, status: OrderStatus.Completed })
      .select('_id total updatedAt')
      .sort({ updatedAt: -1 })
      .lean();

    if (orders.length === 0) return { count: 0, plays: [] };

    const sessions = await GameSession.find({ order: { $in: orders.map((order) => order._id) } })
      .select('order status expiresAt')
      .lean();
    const byOrder = new Map(sessions.map((session) => [String(session.order), session]));
    const now = Date.now();

    const plays: PendingPlayPayload[] = orders
      .filter((order) => isPendingPlay(byOrder.get(String(order._id)) ?? null, now))
      .map((order) => ({
        orderId: String(order._id),
        orderCode: `#${String(order._id).slice(-8).toUpperCase()}`,
        total: order.total ?? 0,
        completedAt: order.updatedAt,
      }));

    return { count: plays.length, plays };
  }

  /**
   * Current play state of one order (drives the customer entry point).
   *
   * Answers without creating anything: eligible / playing / already-played /
   * order-not-completed. The reward is only exposed once the play completed.
   */
  async getOrderGame(userId: string, orderId: string) {
    const order = await Order.findById(orderId);
    if (!order) throw resourceNotFound('order');
    if (String(order.user) !== userId) {
      throw new AppError('Đơn hàng không thuộc về bạn', 403);
    }
    if (order.status !== OrderStatus.Completed) {
      return { eligible: false, reason: 'order-not-completed' as const, play: null };
    }

    const play = await GameSession.findOne({ order: order._id });
    if (!play) {
      return { eligible: true, reason: 'ok' as const, play: null };
    }

    const game = play.game ? await MiniGame.findById(play.game) : null;
    const gameInfo = game ? toGameInfo(game) : null;

    if (play.status === GameSessionStatus.Completed) {
      return {
        eligible: false,
        reason: 'already-played' as const,
        play: {
          sessionId: String(play._id),
          status: play.status,
          expiresAt: play.expiresAt,
          game: gameInfo,
          result: this.resultFromSession(play, gameInfo),
        },
      };
    }

    if (play.expiresAt.getTime() <= Date.now()) {
      await GameSession.updateOne(
        { _id: play._id, status: GameSessionStatus.Active },
        { $set: { status: GameSessionStatus.Expired } },
      );
      return {
        eligible: true,
        reason: 'session-expired' as const,
        play: {
          sessionId: String(play._id),
          status: GameSessionStatus.Expired,
          expiresAt: play.expiresAt,
          game: gameInfo,
          result: null,
        },
      };
    }

    return {
      eligible: false,
      reason: 'playing' as const,
      play: {
        sessionId: String(play._id),
        status: play.status,
        expiresAt: play.expiresAt,
        game: gameInfo,
        result: null,
      },
    };
  }

  /**
   * Assigns exactly one random active game to a completed order and decides
   * the reward tier server-side (stored on the play, hidden from the client).
   */
  async startGame(userId: string, data: StartGameInput) {
    const order = await Order.findById(data.orderId);
    if (!order) throw resourceNotFound('order');
    if (String(order.user) !== userId) {
      throw new AppError('Đơn hàng không thuộc về bạn', 403);
    }
    if (order.status !== OrderStatus.Completed) {
      throw new AppError('Chỉ có thể chơi sau khi đơn hàng hoàn thành', 400);
    }

    const existing = await GameSession.findOne({ order: order._id });
    if (existing) {
      if (existing.status === GameSessionStatus.Completed) {
        throw new AppError('Đơn hàng này đã được chơi game rồi', 400);
      }
      if (existing.status === GameSessionStatus.Active && existing.expiresAt.getTime() > Date.now()) {
        const currentGame = existing.game ? await MiniGame.findById(existing.game) : null;
        return {
          sessionId: String(existing._id),
          expiresAt: existing.expiresAt,
          game: currentGame ? toGameInfo(currentGame) : null,
          resumed: true,
        };
      }
      // Expired play: reused (same document) so the one-play-per-order rule holds.
    }

    const games = await MiniGame.find({ assignable: true, status: MiniGameStatus.Active });
    const game = pickAssignableGame(games, rollUnit());
    if (!game) {
      throw new AppError('Hiện chưa có trò chơi nào khả dụng, vui lòng thử lại sau', 503);
    }

    const tiers = (await GameRewardTier.find({ game: game._id, active: true })) as TierDoc[];
    const candidates = tiers.map((tier) => ({ ...toTierLike(tier), _id: String(tier._id) }));
    const drawn = drawRewardTier(candidates, rollUnit());
    const drawnId = drawn?._id ?? null;

    const expiresAt = new Date(Date.now() + MINI_GAME_SESSION_TIMEOUT_MS);
    const payload = {
      user: userId,
      order: order._id,
      game: game._id,
      rewardTier: drawnId,
      status: GameSessionStatus.Active,
      score: undefined,
      scoreMeta: undefined,
      rewardCoupon: null,
      rewardSnapshot: null,
      rewardSkipped: drawn ? null : 'no-available-tier',
      expiresAt,
      completedAt: null,
    };

    try {
      if (existing) {
        const session = await GameSession.findOneAndUpdate(
          { _id: existing._id, status: { $ne: GameSessionStatus.Completed } },
          { $set: payload },
          { new: true },
        );
        if (!session) throw new AppError('Đơn hàng này đã được chơi game rồi', 400);
        return {
          sessionId: String(session._id),
          expiresAt,
          game: toGameInfo(game),
          resumed: false,
        };
      }

      const session = await GameSession.create(payload);
      return {
        sessionId: String(session._id),
        expiresAt,
        game: toGameInfo(game),
        resumed: false,
      };
    } catch (error) {
      // Concurrent start for the same order: the unique order index wins.
      if (isDuplicateKey(error)) {
        const current = await GameSession.findOne({ order: order._id });
        if (current?.status === GameSessionStatus.Completed) {
          throw new AppError('Đơn hàng này đã được chơi game rồi', 400);
        }
        if (current) {
          const currentGame = current.game ? await MiniGame.findById(current.game) : null;
          return {
            sessionId: String(current._id),
            expiresAt: current.expiresAt,
            game: currentGame ? toGameInfo(currentGame) : null,
            resumed: true,
          };
        }
      }
      throw error;
    }
  }

  /**
   * Admin-only test play: no order, no voucher, random game for QA.
   *
   * `gameKey` is an explicit preview (the per-card "Chơi thử" action). It may
   * point at a disabled/locked game, because QA needs to inspect every card;
   * the session stays order-less, so it can never mint a voucher or claim
   * reward-tier stock, and customer eligibility is untouched.
   */
  async startTestGame(userId: string, gameKey?: string) {
    if (gameKey) {
      const game = await MiniGame.findOne({ key: gameKey });
      if (!game) throw new AppError('Không tìm thấy trò chơi', 404);

      // Only one live test session per admin: retire the previous one instead
      // of resuming a game the admin did not ask for.
      await GameSession.updateMany(
        { user: userId, order: null, status: GameSessionStatus.Active },
        { $set: { status: GameSessionStatus.Expired } },
      );

      return this.createTestSession(userId, game);
    }

    const activeSession = await GameSession.findOne({
      user: userId,
      order: null,
      status: GameSessionStatus.Active,
      expiresAt: { $gt: new Date() },
    });
    if (activeSession) {
      const currentGame = activeSession.game ? await MiniGame.findById(activeSession.game) : null;
      return {
        sessionId: String(activeSession._id),
        expiresAt: activeSession.expiresAt,
        game: currentGame ? toGameInfo(currentGame) : null,
        resumed: true,
      };
    }

    const games = await MiniGame.find({ assignable: true, status: MiniGameStatus.Active });
    const game = pickAssignableGame(games, rollUnit());
    if (!game) {
      throw new AppError('Hiện chưa có trò chơi nào khả dụng', 503);
    }

    return this.createTestSession(userId, game);
  }

  private async createTestSession(userId: string, game: HydratedDocument<IMiniGame>) {
    const expiresAt = new Date(Date.now() + MINI_GAME_SESSION_TIMEOUT_MS);
    const session = await GameSession.create({
      user: userId,
      order: null,
      game: game._id,
      status: GameSessionStatus.Active,
      rewardSkipped: 'test-play',
      expiresAt,
    });

    return {
      sessionId: String(session._id),
      expiresAt,
      game: toGameInfo(game),
      resumed: false,
    };
  }

  /**
   * Completes a play and issues AT MOST one voucher.
   *
   * `active → completed` is a single atomic transition: only one request can
   * win, and every retry returns the persisted result (idempotent) instead of
   * minting another voucher. Stock is claimed with one conditional update.
   */
  async completeGame(userId: string, data: CompleteGameInput): Promise<GameResultPayload> {
    const now = new Date();
    const lookedUp = await GameSession.findById(data.sessionId);
    const assignedGame = lookedUp?.game ? await MiniGame.findById(lookedUp.game) : null;
    const maxScore = assignedGame?.config.maxScore ?? MAX_GAME_SCORE;
    const gameInfo = assignedGame ? toGameInfo(assignedGame) : null;

    // Duplicate submission of an already-completed play: return the stored
    // outcome (same voucher snapshot) — never a second draw or voucher.
    if (lookedUp?.status === GameSessionStatus.Completed) {
      if (String(lookedUp.user) !== String(userId)) throw new AppError(FORBIDDEN_MESSAGE, 403);
      return this.resultFromSession(lookedUp, gameInfo);
    }

    validateGameCompletion(lookedUp, userId, data.score, now, maxScore);

    // Atomic active → completed. Winner owns reward issuance.
    const session = await GameSession.findOneAndUpdate(
      {
        _id: data.sessionId,
        user: userId,
        status: GameSessionStatus.Active,
        expiresAt: { $gt: now },
      },
      {
        $set: {
          status: GameSessionStatus.Completed,
          score: data.score,
          scoreMeta: sanitizeMeta(data.meta),
          completedAt: now,
        },
      },
      { new: true },
    );

    if (!session) {
      const current = await GameSession.findById(data.sessionId);
      if (current?.status === GameSessionStatus.Completed && String(current.user) === String(userId)) {
        // Duplicate submission: same stored outcome, no second voucher.
        return this.resultFromSession(current, gameInfo);
      }
      validateGameCompletion(current, userId, data.score, new Date(), maxScore);
      throw new AppError('Phiên chơi đã kết thúc', 400);
    }

    try {
      return await this.issueReward(session, gameInfo);
    } catch (error) {
      // Nothing was issued — reopen the play so the customer can retry.
      await GameSession.updateOne(
        { _id: session._id, status: GameSessionStatus.Completed, rewardCoupon: null },
        { $set: { status: GameSessionStatus.Active, completedAt: null } },
      );
      throw error;
    }
  }

  private resultFromSession(
    session: Pick<IGameSession, 'score' | 'rewardSnapshot' | 'rewardSkipped'>,
    game: AssignedGameInfo | null,
  ): GameResultPayload {
    return {
      score: session.score ?? 0,
      game,
      reward: session.rewardSnapshot ? snapshotToReward(session.rewardSnapshot) : null,
      rewardSkipped: session.rewardSkipped ?? null,
    };
  }

  private async issueReward(
    session: HydratedDocument<IGameSession>,
    game: AssignedGameInfo | null,
  ): Promise<GameResultPayload> {
    // Test plays (order === null) never mint vouchers.
    if (!session.order) {
      session.rewardSkipped = 'test-play';
      await session.save();
      return this.resultFromSession(session, game);
    }

    if (!session.rewardTier) {
      session.rewardSkipped = session.rewardSkipped ?? 'no-available-tier';
      await session.save();
      return this.resultFromSession(session, game);
    }

    const tier = (await GameRewardTier.findById(session.rewardTier)) as TierDoc | null;
    const draft = tier ? voucherDraftFor(toTierLike(tier)) : null;
    if (!tier || !draft) {
      session.rewardSkipped = 'no-reward-tier';
      await session.save();
      return this.resultFromSession(session, game);
    }

    // Conditional atomic stock claim: `issued < stock`, or unlimited (stock null).
    const claimed = await GameRewardTier.findOneAndUpdate(
      {
        _id: tier._id,
        active: true,
        $or: [{ stock: null }, { $expr: { $lt: ['$issued', '$stock'] } }],
      },
      { $inc: { issued: 1 } },
      { new: true },
    );
    if (!claimed) {
      session.rewardSkipped = 'stock-exhausted';
      await session.save();
      return this.resultFromSession(session, game);
    }

    let voucherId: string | null = null;
    try {
      const { code, coupon } = await this.mintVoucher(session, draft);
      voucherId = String(coupon._id);
      session.rewardCoupon = coupon._id;
      session.rewardSnapshot = {
        code,
        label: draft.label,
        type: draft.type,
        value: draft.value,
        minOrder: draft.minOrder,
        maxDiscount: draft.maxDiscount,
        expiresAt: draft.expiresAt,
      };
      session.rewardSkipped = null;
      await session.save();
      return this.resultFromSession(session, game);
    } catch (error) {
      if (voucherId) {
        await UserCoupon.deleteOne({ _id: voucherId });
      }
      await GameRewardTier.updateOne({ _id: tier._id }, { $inc: { issued: -1 } });
      throw error;
    }
  }

  /** Server-generated code; retried on the (rare) unique-code collision. */
  private async mintVoucher(
    session: IGameSession,
    draft: NonNullable<ReturnType<typeof voucherDraftFor>>,
  ) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = `REWARD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      try {
        const coupon = await UserCoupon.create({
          user: session.user,
          code,
          discount: draft.value,
          type: draft.type,
          minOrder: draft.minOrder,
          maxDiscount: draft.maxDiscount,
          orderId: session.order,
          game: session.game,
          rewardTier: session.rewardTier,
          label: draft.label,
          source: UserCouponSource.Game,
          expiresAt: draft.expiresAt,
        });
        return { code, coupon };
      } catch (error) {
        if (!isDuplicateKey(error) || attempt === 4) throw error;
      }
    }
    throw new AppError('Không thể tạo mã giảm giá, vui lòng thử lại', 500);
  }

  async getMyCoupons(userId: string) {
    return UserCoupon.find({ user: userId }).sort({ createdAt: -1 });
  }
}

export const rewardService = new RewardService();
