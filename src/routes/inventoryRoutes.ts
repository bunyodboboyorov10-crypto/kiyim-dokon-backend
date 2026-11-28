import { Router } from 'express';
import {
  InventoryController,
  adjustStockSchema,
  transferStockSchema,
} from '../controllers/inventoryController';
import { authenticate } from '../middlewares/authMiddleware';
import { requireRoles } from '../middlewares/roleMiddleware';
import { validateRequest } from '../middlewares/validateRequest';

const router = Router();

// All inventory endpoints require authentication & staff roles
router.use(authenticate);
router.use(requireRoles(['super_admin', 'branch_admin', 'warehouse_manager']));

router.get('/', InventoryController.getInventory);
router.get('/low-stock', InventoryController.getLowStockAlerts);
router.get('/logs', InventoryController.getLogs);

router.post('/adjust', validateRequest(adjustStockSchema), InventoryController.adjustStock);
router.post('/transfer', validateRequest(transferStockSchema), InventoryController.transferStock);

export default router;
