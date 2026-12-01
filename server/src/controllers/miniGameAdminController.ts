import { Response } from 'express';
import { miniGameService } from '../services/miniGameService';
import { asyncHandler } from '../utils/asyncHandler';
import { successResponse } from '../utils/apiResponse';
import type { AuthRequest } from '../middleware/auth';

export const miniGameAdminController = {
  list: asyncHandler(async (_req: AuthRequest, res: Response) => {
    const games = await miniGameService.list();
    return successResponse(res, games);
  }),

  stats: asyncHandler(async (req: AuthRequest, res: Response) => {
    const stats = await miniGameService.statistics(req.params.key);
    return successResponse(res, stats);
  }),

  updateStatus: asyncHandler(async (req: AuthRequest, res: Response) => {
    const game = await miniGameService.updateStatus(
      req.params.key,
      req.body.status,
      req.body.note,
    );
    return successResponse(res, game, { message: 'Cập nhật trạng thái trò chơi thành công' });
  }),

  updateConfig: asyncHandler(async (req: AuthRequest, res: Response) => {
    const game = await miniGameService.updateConfig(req.params.key, req.body);
    return successResponse(res, game, { message: 'Cập nhật cấu hình trò chơi thành công' });
  }),

  replaceRewards: asyncHandler(async (req: AuthRequest, res: Response) => {
    const tiers = await miniGameService.replaceTiers(req.params.key, req.body.tiers);
    return successResponse(res, tiers, { message: 'Cập nhật cấu hình phần thưởng thành công' });
  }),
};
