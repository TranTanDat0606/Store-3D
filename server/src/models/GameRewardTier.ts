import { Schema, model, models, type Model } from 'mongoose';
import type { Types } from 'mongoose';

/**
 * Reward configuration for one mini game (the spec's "reward configuration").
 *
 * `probability` is a percentage weight among the game's ACTIVE tiers; the
 * configured active tiers must sum to 100. A tier whose stock is exhausted is
 * skipped at draw time and its weight redistributed (see `miniGameReward.ts`).
 */
export const GameRewardType = {
  Percent: 'percent',
  Fixed: 'fixed',
  None: 'none',
} as const;

export type GameRewardTypeValue = (typeof GameRewardType)[keyof typeof GameRewardType];

export interface IGameRewardTier {
  game: Types.ObjectId;
  /** Stable per-game key (`special`, `first`, ...). */
  key: string;
  label: string;
  probability: number;
  type: GameRewardTypeValue;
  /** Percent (1-100) or fixed amount in VND; 0 for `none`. */
  value: number;
  minOrder: number;
  /** Percent tiers only: cap in VND (null → MAX_DISCOUNT_VND). */
  maxDiscount?: number | null;
  validDays: number;
  /** null = unlimited. */
  stock: number | null;
  issued: number;
  active: boolean;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

const gameRewardTierSchema = new Schema<IGameRewardTier>(
  {
    game: {
      type: Schema.Types.ObjectId,
      ref: 'MiniGame',
      required: [true, 'Trò chơi là bắt buộc'],
      index: true,
    },
    key: { type: String, required: [true, 'Mã hạng là bắt buộc'], trim: true },
    label: {
      type: String,
      required: [true, 'Tên hạng là bắt buộc'],
      trim: true,
      maxlength: [80, 'Tên hạng tối đa 80 ký tự'],
    },
    probability: { type: Number, required: true, min: 0, max: 100, default: 0 },
    type: {
      type: String,
      enum: Object.values(GameRewardType),
      default: GameRewardType.Percent,
    },
    value: { type: Number, default: 0, min: 0 },
    minOrder: { type: Number, default: 0, min: 0 },
    maxDiscount: { type: Number, default: null, min: 0 },
    validDays: { type: Number, default: 14, min: 1, max: 365 },
    stock: { type: Number, default: null, min: 0 },
    issued: { type: Number, default: 0, min: 0 },
    active: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true },
);

gameRewardTierSchema.index({ game: 1, key: 1 }, { unique: true });
gameRewardTierSchema.index({ game: 1, order: 1 });

export const GameRewardTier: Model<IGameRewardTier> =
  models.GameRewardTier || model<IGameRewardTier>('GameRewardTier', gameRewardTierSchema);
