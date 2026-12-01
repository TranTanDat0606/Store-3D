import { z } from 'zod';

export const startGameSchema = z.object({
  orderId: z.string().min(1, 'Đơn hàng là bắt buộc'),
});

/**
 * Admin test play. `gameKey` is optional: omitted = random active game (the
 * normal QA path), present = explicit preview of that game, including a
 * disabled/locked one. Test sessions are always order-less, so they can never
 * mint a voucher or consume reward-tier stock.
 */
export const testStartGameSchema = z.object({
  gameKey: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[a-z0-9-]+$/, 'Mã trò chơi không hợp lệ')
    .optional(),
});

/**
 * The score is validated per game on the server (each game has its own
 * `config.maxScore`); this route-level schema only keeps the payload sane.
 */
export const completeGameSchema = z.object({
  sessionId: z.string().min(1, 'Phiên chơi là bắt buộc'),
  score: z
    .number()
    .int('Điểm phải là số nguyên')
    .min(0, 'Điểm không được âm')
    .max(10_000, 'Điểm vượt quá giới hạn'),
  /** Optional gameplay breakdown (e.g. matched pairs, accuracy) — cosmetic only. */
  meta: z.record(z.number().finite()).optional(),
});

export type StartGameInput = z.infer<typeof startGameSchema>;
export type TestStartGameInput = z.infer<typeof testStartGameSchema>;
export type CompleteGameInput = z.infer<typeof completeGameSchema>;
