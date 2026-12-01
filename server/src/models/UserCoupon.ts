import { Schema, model, models, type Model } from 'mongoose';
import type { Types } from 'mongoose';

/**
 * Issued customer voucher (the spec's `UserVoucher`).
 *
 * Reuses the existing `UserCoupon` collection so checkout redemption, order
 * cancellation release and the "Mã giảm giá của tôi" page keep working. New
 * fields only widen what a game reward can express:
 * - `type: 'fixed'` + VND `discount`
 * - `minOrder` (minimum order value)
 * - `maxDiscount` (percent cap in VND; null → global MAX_DISCOUNT_VND)
 * - `game` / `rewardTier` / `label` provenance
 */
export enum UserCouponSource {
  Game = 'game',
}

export const UserVoucherType = {
  Percent: 'percent',
  Fixed: 'fixed',
} as const;

export type UserVoucherTypeValue = (typeof UserVoucherType)[keyof typeof UserVoucherType];

export interface IUserCoupon {
  user: Types.ObjectId;
  code: string;
  /** Percent (1-100) or fixed amount in VND. */
  discount: number;
  type: UserVoucherTypeValue;
  minOrder: number;
  maxDiscount?: number | null;
  orderId?: Types.ObjectId | null;
  game?: Types.ObjectId | null;
  rewardTier?: Types.ObjectId | null;
  label?: string;
  source: UserCouponSource;
  expiresAt: Date;
  usedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userCouponSchema = new Schema<IUserCoupon>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Người dùng là bắt buộc'],
    },
    code: {
      type: String,
      required: [true, 'Mã giảm giá là bắt buộc'],
      uppercase: true,
      trim: true,
      unique: true,
    },
    discount: {
      type: Number,
      required: [true, 'Giá trị giảm là bắt buộc'],
      min: [1, 'Giá trị giảm tối thiểu 1'],
      max: [100_000_000, 'Giá trị giảm quá lớn'],
    },
    type: {
      type: String,
      enum: Object.values(UserVoucherType),
      default: UserVoucherType.Percent,
    },
    minOrder: { type: Number, default: 0, min: 0 },
    maxDiscount: { type: Number, default: null, min: 0 },
    orderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },
    game: { type: Schema.Types.ObjectId, ref: 'MiniGame', default: null },
    rewardTier: { type: Schema.Types.ObjectId, ref: 'GameRewardTier', default: null },
    label: { type: String, default: '', trim: true, maxlength: 120 },
    source: {
      type: String,
      enum: Object.values(UserCouponSource),
      default: UserCouponSource.Game,
    },
    expiresAt: {
      type: Date,
      required: [true, 'Ngày hết hạn là bắt buộc'],
    },
    usedAt: {
      type: Date,
    },
  },
  { timestamps: true },
);

userCouponSchema.index({ user: 1 });
userCouponSchema.index({ user: 1, usedAt: 1 });
userCouponSchema.index({ user: 1, expiresAt: 1 });

export const UserCoupon: Model<IUserCoupon> =
  models.UserCoupon || model<IUserCoupon>('UserCoupon', userCouponSchema);
