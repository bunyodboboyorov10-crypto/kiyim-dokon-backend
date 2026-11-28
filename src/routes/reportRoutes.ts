import { Router } from 'express';
import { ReportController } from '../controllers/reportController';
import { authenticate } from '../middlewares/authMiddleware';
import { requireRoles } from '../middlewares/roleMiddleware';

const router = Router();

router.use(authenticate);

router.get(
  '/overview',
  requireRoles(['super_admin', 'branch_admin']),
  ReportController.getDashboardOverview
);

router.get(
  '/sales-trend',
  requireRoles(['super_admin', 'branch_admin']),
  ReportController.getSalesTrend
);

router.get(
  '/category-distribution',
  requireRoles(['super_admin', 'branch_admin']),
  ReportController.getCategoryDistribution
);

router.get(
  '/sales-by-branch',
  requireRoles(['super_admin']),
  ReportController.getSalesByBranch
);

router.get(
  '/top-products',
  requireRoles(['super_admin', 'branch_admin']),
  ReportController.getTopProducts
);

export default router;
