import { Router } from 'express';
import { DiscountController, createDiscountSchema } from '../controllers/discountController';
import { authenticate } from '../middlewares/authMiddleware';
import { requireRoles } from '../middlewares/roleMiddleware';
import { validateRequest } from '../middlewares/validateRequest';

const router = Router();

// Publicly viewable active promotions
router.get('/', DiscountController.getDiscounts);
router.get('/:id', DiscountController.getDiscountById);

// Super admin management routes
router.post(
  '/',
  authenticate,
  requireRoles(['super_admin']),
  validateRequest(createDiscountSchema),
  DiscountController.createDiscount
);

router.put(
  '/:id',
  authenticate,
  requireRoles(['super_admin']),
  DiscountController.updateDiscount
);

router.delete(
  '/:id',
  authenticate,
  requireRoles(['super_admin']),
  DiscountController.deleteDiscount
);

export default router;
