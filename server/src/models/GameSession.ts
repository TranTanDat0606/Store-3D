import { Schema, model, models, type Model } from 'mongoose';
import type { Types } from 'mongoose';

export enum GameSessionStatus {
  Active = 'active',
  Completed = 'completed',
  Expired = 'expired',
}

/** Frozen copy of what was issued, so a retried completion can answer idempotently. */
export interface IRewardSnapshot {
  code: string;
  label: string;
  type: 'percent' | 'fixed';
  /** Percent (1-100) or fixed VND amount. */
  value: number;
  minOrder: number;
  maxDiscount: number | null;
  expiresAt: Date;
}

export interface IGameSession {
  /** MiniGamePlay.user */
  user: Types.ObjectId;
  /** MiniGamePlay.order — unique for eligible order plays. */
  order: Types.ObjectId | null;
  /** Assigned game (null only on legacy rows created before assignment existed). */
  game?: Types.ObjectId | null;
  /** Server-decided outcome, hidden until the play completes. */
  rewardTier?: Types.ObjectId | null;
  status: GameSessionStatus;
  score?: number;
  scoreMeta?: Record<string, number>;
  rewardCoupon?: Types.ObjectId | null;
  rewardSnapshot?: IRewardSnapshot | null;
  /** Why no voucher was issued (stock exhausted / no reward tier). */
  rewardSkipped?: string | null;
  expiresAt: Date;
  completedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const rewardSnapshotSchema = new Schema<IRewardSnapshot>(
  {
    code: { type: String, required: true },
    label: { type: String, default: '' },
    type: { type: String, enum: ['percent', 'fixed'], required: true },
    value: { type: Number, required: true, min: 0 },
    minOrder: { type: Number, default: 0, min: 0 },
    maxDiscount: { type: Number, default: null, min: 0 },
    expiresAt: { type: Date, required: true },
  },
  { _id: false },
);

const gameSessionSchema = new Schema<IGameSession>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Người dùng là bắt buộc'],
    },
    order: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },
    game: {
      type: Schema.Types.ObjectId,
      ref: 'MiniGame',
      default: null,
    },
    rewardTier: {
      type: Schema.Types.ObjectId,
      ref: 'GameRewardTier',
      default: null,
    },
    status: {
      type: String,
      enum: Object.values(GameSessionStatus),
      default: GameSessionStatus.Active,
    },
    score: {
      type: Number,
      min: [0, 'Điểm không được âm'],
    },
    scoreMeta: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    rewardCoupon: {
      type: Schema.Types.ObjectId,
      ref: 'UserCoupon',
      default: null,
    },
    rewardSnapshot: {
      type: rewardSnapshotSchema,
      default: null,
    },
    rewardSkipped: { type: String, default: null },
    expiresAt: {
      type: Date,
      required: [true, 'Thời gian hết hạn là bắt buộc'],
    },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

/**
 * Concurrency guards (no TTL index!):
 * - `{user, order}` unique (partial): legacy guard, one play per user+order.
 * - `{order}` unique (partial): the authoritative rule — one play per order,
 *   regardless of who retries.
 *
 * A TTL index on `expiresAt` used to delete sessions after 5 minutes, which
 * silently re-enabled a second play for the same order. It was removed; only
 * application-level expiry is used (`status: 'active'` + `expiresAt` checks).
 */
gameSessionSchema.index(
  { user: 1, order: 1 },
  { unique: true, partialFilterExpression: { order: { $type: 'objectId' } } },
);
gameSessionSchema.index(
  { order: 1 },
  { unique: true, partialFilterExpression: { order: { $type: 'objectId' } } },
);
gameSessionSchema.index({ user: 1, createdAt: -1 });
gameSessionSchema.index({ game: 1, status: 1 });

export const GameSession: Model<IGameSession> =
  models.GameSession || model<IGameSession>('GameSession', gameSessionSchema);
