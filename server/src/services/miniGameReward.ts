import { AppError } from '../utils/AppError';
import { PROBABILITY_TOTAL_TOLERANCE } from '../config/miniGames';

/**
 * Pure reward-draw module — no mongoose, no I/O, fully unit-testable.
 *
 * Server-authoritative outcome: the admin configures probability tiers, the
 * server rolls once at session start and stores the resulting tier on the play.
 * The client's score never participates in this decision.
 */

export type RewardKind = 'percent' | 'fixed' | 'none';

export interface RewardTierLike {
  key: string;
  label: string;
  probability: number;
  type: RewardKind;
  value: number;
  minOrder: number;
  maxDiscount?: number | null;
  validDays: number;
  /** `null` = unlimited. */
  stock: number | null;
  issued: number;
  active: boolean;
}

/** A tier can pay out only when it is active, has weight and is not sold out. */
export function isTierAvailable(tier: RewardTierLike): boolean {
  if (!tier.active) return false;
  if (!(tier.probability > 0)) return false;
  if (tier.stock !== null && tier.issued >= tier.stock) return false;
  return true;
}

/**
 * Validates an admin-submitted tier list.
 *
 * Rules:
 * - keys are unique and non-empty;
 * - probability is a finite percentage in [0, 100];
 * - ACTIVE tiers must sum to 100 ± tolerance (the explicitly defined rule);
 * - `percent` value 1..100, `fixed` value > 0, `none` value 0;
 * - stock may not be lowered below the quantity already issued;
 * - at least one active tier must exist.
 */
export function validateRewardTiers(tiers: RewardTierLike[]): void {
  if (!Array.isArray(tiers) || tiers.length === 0) {
    throw new AppError('Cần ít nhất một hạng phần thưởng', 400);
  }
  if (tiers.length > 20) {
    throw new AppError('Tối đa 20 hạng phần thưởng cho mỗi trò chơi', 400);
  }

  const keys = new Set<string>();
  for (const tier of tiers) {
    const key = String(tier.key ?? '').trim();
    if (!key) throw new AppError('Mỗi hạng phần thưởng cần có mã', 400);
    if (keys.has(key)) throw new AppError(`Mã hạng phần thưởng bị trùng: ${key}`, 400);
    keys.add(key);

    if (!Number.isFinite(tier.probability) || tier.probability < 0 || tier.probability > 100) {
      throw new AppError(`Xác suất của hạng “${key}” phải nằm trong khoảng 0 - 100%`, 400);
    }
    if (!Number.isFinite(tier.value) || tier.value < 0) {
      throw new AppError(`Giá trị giảm của hạng “${key}” không hợp lệ`, 400);
    }
    if (!Number.isFinite(tier.minOrder) || tier.minOrder < 0) {
      throw new AppError(`Giá trị đơn tối thiểu của hạng “${key}” không hợp lệ`, 400);
    }
    if (tier.maxDiscount !== null && tier.maxDiscount !== undefined) {
      if (!Number.isFinite(tier.maxDiscount) || tier.maxDiscount < 0) {
        throw new AppError(`Mức giảm tối đa của hạng “${key}” không hợp lệ`, 400);
      }
    }
    if (!Number.isInteger(tier.validDays) || tier.validDays < 1 || tier.validDays > 365) {
      throw new AppError(`Số ngày hiệu lực của hạng “${key}” phải từ 1 đến 365`, 400);
    }
    if (tier.stock !== null) {
      if (!Number.isInteger(tier.stock) || tier.stock < 0) {
        throw new AppError(`Số lượng voucher của hạng “${key}” không hợp lệ`, 400);
      }
      if (tier.stock < (tier.issued ?? 0)) {
        throw new AppError(
          `Không thể đặt số lượng của hạng “${key}” thấp hơn số voucher đã phát (${tier.issued})`,
          400,
        );
      }
    }

    if (tier.type === 'percent') {
      if (tier.value < 1 || tier.value > 100) {
        throw new AppError(`Phần trăm giảm của hạng “${key}” phải từ 1 đến 100`, 400);
      }
    } else if (tier.type === 'fixed') {
      if (tier.value <= 0) {
        throw new AppError(`Số tiền giảm của hạng “${key}” phải lớn hơn 0`, 400);
      }
    } else if (tier.type === 'none') {
      if (tier.value !== 0) {
        throw new AppError(`Hạng “${key}” không có thưởng nên giá trị giảm phải bằng 0`, 400);
      }
    } else {
      throw new AppError(`Loại phần thưởng của hạng “${key}” không hợp lệ`, 400);
    }
  }

  const active = tiers.filter((tier) => tier.active);
  if (active.length === 0) {
    throw new AppError('Cần ít nhất một hạng phần thưởng đang bật', 400);
  }

  // Rule: active probabilities must sum to 100 (tolerance covers float input).
  const total = active.reduce((sum, tier) => sum + tier.probability, 0);
  if (Math.abs(total - 100) > PROBABILITY_TOTAL_TOLERANCE) {
    throw new AppError(
      `Tổng xác suất của các hạng đang bật phải bằng 100% (hiện tại ${total.toFixed(2)}%)`,
      400,
    );
  }
}

/**
 * Weighted draw over the AVAILABLE tiers.
 *
 * Exhausted-stock and inactive tiers are excluded and their probability mass is
 * redistributed proportionally over what remains (weights are re-normalised by
 * the available total) — the explicit server-side rule for unavailable tiers.
 * Returns `null` when nothing is available.
 */
export function drawRewardTier<T extends RewardTierLike>(tiers: T[], roll = Math.random()): T | null {
  const available = tiers.filter(isTierAvailable);
  if (available.length === 0) return null;

  const total = available.reduce((sum, tier) => sum + tier.probability, 0);
  if (total <= 0) return null;

  const clamped = Math.min(Math.max(roll, 0), 0.999_999_999);
  let target = clamped * total;
  for (const tier of available) {
    target -= tier.probability;
    if (target < 0) return tier;
  }
  // Floating-point tail: the last available tier owns the remainder.
  return available[available.length - 1];
}

/** Explanation stored on a play when the server decided not to issue a voucher. */
export function rewardSkipReason(tier: RewardTierLike | null): string {
  if (!tier) return 'no-available-tier';
  if (tier.type === 'none') return 'no-reward-tier';
  return 'stock-exhausted';
}

/** Voucher fields derived from a drawn tier (code is minted by the service). */
export interface RewardVoucherDraft {
  label: string;
  type: 'percent' | 'fixed';
  value: number;
  minOrder: number;
  maxDiscount: number | null;
  expiresAt: Date;
}

export function voucherDraftFor(tier: RewardTierLike, now: Date = new Date()): RewardVoucherDraft | null {
  if (tier.type === 'none' || tier.value <= 0) return null;
  return {
    label: tier.label,
    type: tier.type,
    value: tier.value,
    minOrder: tier.minOrder ?? 0,
    maxDiscount: tier.maxDiscount ?? null,
    expiresAt: new Date(now.getTime() + tier.validDays * 24 * 60 * 60 * 1000),
  };
}
