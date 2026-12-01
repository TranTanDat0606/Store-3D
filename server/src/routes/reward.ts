import { Router } from 'express';
import { rewardController } from '../controllers/rewardController';
import { requireAuth, requireAdmin } from '../middleware/auth';
import { validateRequest } from '../middleware/validate';
import { startGameSchema, testStartGameSchema, completeGameSchema } from '../validators/reward';

const router = Router();

router.use(requireAuth);

// Entry-point state for a completed order (eligible / playing / already played).
router.get('/orders/:orderId/game', rewardController.getOrderGame);

router.post('/game/start', validateRequest(startGameSchema), rewardController.startGame);
router.post('/game/test-start', requireAdmin, validateRequest(testStartGameSchema), rewardController.startTestGame);
router.post('/game/complete', validateRequest(completeGameSchema), rewardController.completeGame);
router.get('/my-coupons', rewardController.getMyCoupons);

export default router;
