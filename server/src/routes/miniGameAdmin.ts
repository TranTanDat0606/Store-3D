import { Router } from 'express';
import { miniGameAdminController } from '../controllers/miniGameAdminController';
import { requireAuth, requireAdmin } from '../middleware/auth';
import { validateRequest } from '../middleware/validate';
import {
  gameConfigSchema,
  gameStatusSchema,
  replaceRewardTiersSchema,
} from '../validators/miniGame';

const router = Router();

router.use(requireAuth, requireAdmin);

router.get('/', miniGameAdminController.list);
router.get('/:key/stats', miniGameAdminController.stats);
router.patch('/:key/status', validateRequest(gameStatusSchema), miniGameAdminController.updateStatus);
router.put('/:key/config', validateRequest(gameConfigSchema), miniGameAdminController.updateConfig);
router.put(
  '/:key/rewards',
  validateRequest(replaceRewardTiersSchema),
  miniGameAdminController.replaceRewards,
);

export default router;
