import { Router } from 'express';
import { addressController } from '../controllers/addressController';
import { requireAuth } from '../middleware/auth';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { addressSchema, addressUpdateSchema } from '../validators/address';

const router = Router();

router.use(requireAuth);

router.get('/', asyncHandler(addressController.list));
router.get('/:id', asyncHandler(addressController.getById));
router.post('/', asyncHandler(async (req, res) => {
  const result = addressSchema.safeParse(req.body);
  if (!result.success) {
    throw new AppError(result.error.errors[0].message, 400);
  }
  req.body = result.data;
  return addressController.create(req, res);
}));
router.put('/:id', asyncHandler(async (req, res) => {
  const result = addressUpdateSchema.safeParse(req.body);
  if (!result.success) {
    throw new AppError(result.error.errors[0].message, 400);
  }
  req.body = result.data;
  return addressController.update(req, res);
}));
router.delete('/:id', asyncHandler(addressController.remove));
router.patch('/:id/default', asyncHandler(addressController.setDefault));

export default router;
