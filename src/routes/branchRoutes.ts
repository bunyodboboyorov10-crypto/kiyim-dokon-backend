import { Router } from 'express';
import { BranchController, createBranchSchema } from '../controllers/branchController';
import { authenticate } from '../middlewares/authMiddleware';
import { requireRoles } from '../middlewares/roleMiddleware';
import { validateRequest } from '../middlewares/validateRequest';

const router = Router();

// Public routes
router.get('/', BranchController.getBranches);
router.get('/:id', BranchController.getBranchById);

// Super Admin only routes
router.post(
  '/',
  authenticate,
  requireRoles(['super_admin']),
  validateRequest(createBranchSchema),
  BranchController.createBranch
);

router.put(
  '/:id',
  authenticate,
  requireRoles(['super_admin']),
  BranchController.updateBranch
);

router.delete(
  '/:id',
  authenticate,
  requireRoles(['super_admin']),
  BranchController.deleteBranch
);

export default router;
