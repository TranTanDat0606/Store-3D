import { z } from 'zod';
import { GameRewardType } from '../models/GameRewardTier';
import { MiniGameStatus } from '../models/MiniGame';

export const gameStatusSchema = z.object({
  status: z.enum([MiniGameStatus.Active, MiniGameStatus.Disabled, MiniGameStatus.Locked]),
  note: z.string().trim().max(300, 'Ghi chú tối đa 300 ký tự').optional(),
});

export const gameConfigSchema = z
  .object({
    durationSeconds: z.coerce
      .number()
      .int()
      .min(10, 'Thời lượng tối thiểu 10 giây')
      .max(300, 'Thời lượng tối đa 300 giây'),
    targetScore: z.coerce
      .number()
      .int()
      .min(1, 'Điểm mục tiêu tối thiểu 1')
      .max(10_000, 'Điểm mục tiêu tối đa 10000'),
    maxScore: z.coerce
      .number()
      .int()
      .min(1, 'Điểm tối đa tối thiểu 1')
      .max(10_000, 'Điểm tối đa 10000'),
    instructions: z
      .array(z.string().trim().min(1).max(240, 'Mỗi dòng tối đa 240 ký tự'))
      .max(8, 'Tối đa 8 dòng hướng dẫn')
      .default([]),
  })
  .refine((config) => config.maxScore >= config.targetScore, {
    message: 'Điểm tối đa phải lớn hơn hoặc bằng điểm mục tiêu',
    path: ['maxScore'],
  });

export const rewardTierInputSchema = z.object({
  key: z.string().trim().min(1, 'Mã hạng là bắt buộc').max(40, 'Mã hạng tối đa 40 ký tự'),
  label: z.string().trim().min(1, 'Tên hạng là bắt buộc').max(80, 'Tên hạng tối đa 80 ký tự'),
  probability: z.coerce
    .number()
    .min(0, 'Xác suất không được âm')
    .max(100, 'Xác suất tối đa 100%'),
  type: z.enum([GameRewardType.Percent, GameRewardType.Fixed, GameRewardType.None]),
  value: z.coerce.number().min(0, 'Giá trị giảm không được âm'),
  minOrder: z.coerce.number().min(0, 'Đơn tối thiểu không được âm').default(0),
  maxDiscount: z.coerce.number().min(0, 'Mức giảm tối đa không được âm').nullable().optional(),
  validDays: z.coerce
    .number()
    .int()
    .min(1, 'Số ngày hiệu lực tối thiểu 1')
    .max(365, 'Số ngày hiệu lực tối đa 365')
    .default(14),
  stock: z.coerce.number().int().min(0, 'Số lượng không được âm').nullable().optional(),
  active: z.boolean().default(true),
});

export const replaceRewardTiersSchema = z.object({
  tiers: z
    .array(rewardTierInputSchema)
    .min(1, 'Cần ít nhất một hạng phần thưởng')
    .max(20, 'Tối đa 20 hạng phần thưởng'),
});

export type GameStatusInput = z.infer<typeof gameStatusSchema>;
export type GameConfigInput = z.infer<typeof gameConfigSchema>;
export type RewardTierInput = z.infer<typeof rewardTierInputSchema>;
