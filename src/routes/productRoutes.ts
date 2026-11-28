import { Router } from 'express';
import {
  ProductController,
  createProductSchema,
  addReviewSchema,
} from '../controllers/productController';
import { authenticate } from '../middlewares/authMiddleware';
import { requireRoles } from '../middlewares/roleMiddleware';
import { validateRequest } from '../middlewares/validateRequest';

const router = Router();

// Public routes
router.get('/', ProductController.getProducts);
router.get('/:identifier', ProductController.getProductBySlugOrId);
router.get('/:id/reviews', ProductController.getProductReviews);

// Customer review route
router.post(
  '/:id/reviews',
  authenticate,
  validateRequest(addReviewSchema),
  ProductController.addReview
);

// Admin-only management routes
router.post(
  '/',
  authenticate,
  requireRoles(['super_admin', 'branch_admin']),
  validateRequest(createProductSchema),
  ProductController.createProduct
);

router.put(
  '/:id',
  authenticate,
  requireRoles(['super_admin', 'branch_admin']),
  ProductController.updateProduct
);

router.delete(
  '/:id',
  authenticate,
  requireRoles(['super_admin']),
  ProductController.deleteProduct
);

export default router;
