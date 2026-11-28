import { Router } from 'express';
import { CategoryController, createCategorySchema } from '../controllers/categoryController';
import { authenticate } from '../middlewares/authMiddleware';
import { requireRoles } from '../middlewares/roleMiddleware';
import { validateRequest } from '../middlewares/validateRequest';

const router = Router();

// Public routes
router.get('/', CategoryController.getCategories);
router.get('/:identifier', CategoryController.getCategoryByIdOrSlug);

// Admin-only routes
router.post(
  '/',
  authenticate,
  requireRoles(['super_admin']),
  validateRequest(createCategorySchema),
  CategoryController.createCategory
);

router.put(
  '/:id',
  authenticate,
  requireRoles(['super_admin']),
  CategoryController.updateCategory
);

router.delete(
  '/:id',
  authenticate,
  requireRoles(['super_admin']),
  CategoryController.deleteCategory
);

export default router;
