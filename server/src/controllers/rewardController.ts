import { Response } from 'express';
import { rewardService } from '../services/rewardService';
import { asyncHandler } from '../utils/asyncHandler';
import { successResponse } from '../utils/apiResponse';
import type { AuthRequest } from '../middleware/auth';

/** Human label for a voucher value (percent vs fixed VND). */
export function rewardMessage(result: { reward: { type: string; value: number } | null }): string {
  if (!result.reward) return 'Trò chơi đã kết thúc';
  const amount =
    result.reward.type === 'percent'
      ? `${result.reward.value}%`
      : `${result.reward.value.toLocaleString('vi-VN')}đ`;
  return `Chúc mừng! Bạn nhận được mã giảm giá ${amount}`;
}

export const rewardController = {
  listPendingPlays: asyncHandler(async (req: AuthRequest, res: Response) => {
    const result = await rewardService.listPendingPlays(req.user!._id);
    return successResponse(res, result);
  }),

  getOrderGame: asyncHandler(async (req: AuthRequest, res: Response) => {
    const result = await rewardService.getOrderGame(req.user!._id, req.params.orderId);
    return successResponse(res, result);
  }),

  startGame: asyncHandler(async (req: AuthRequest, res: Response) => {
    const result = await rewardService.startGame(req.user!._id, req.body);
    return successResponse(res, result, { message: 'Bắt đầu trò chơi thành công' });
  }),

  startTestGame: asyncHandler(async (req: AuthRequest, res: Response) => {
    const result = await rewardService.startTestGame(req.user!._id, req.body?.gameKey);
    return successResponse(res, result, { message: 'Bắt đầu trò chơi thử thành công' });
  }),

  completeGame: asyncHandler(async (req: AuthRequest, res: Response) => {
    const result = await rewardService.completeGame(req.user!._id, req.body);
    return successResponse(res, result, { message: rewardMessage(result) });
  }),

  getMyCoupons: asyncHandler(async (req: AuthRequest, res: Response) => {
    const coupons = await rewardService.getMyCoupons(req.user!._id);
    return successResponse(res, coupons);
  }),
};
