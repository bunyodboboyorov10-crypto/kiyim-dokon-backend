import { Router } from 'express';
import {
  OrderController,
  createOrderSchema,
  updateOrderStatusSchema,
} from '../controllers/orderController';
import { authenticate } from '../middlewares/authMiddleware';
import { requireRoles } from '../middlewares/roleMiddleware';
import { validateRequest } from '../middlewares/validateRequest';

const router = Router();

router.use(authenticate);

// Customer routes
router.post('/', validateRequest(createOrderSchema), OrderController.createOrder);
router.get('/my', OrderController.getMyOrders);
router.get('/:id', OrderController.getOrderById);
router.post('/:id/cancel', OrderController.cancelOrder);

// Admin & Branch Admin routes
router.get('/', requireRoles(['super_admin', 'branch_admin']), OrderController.getAllOrders);
router.patch(
  '/:id/status',
  requireRoles(['super_admin', 'branch_admin']),
  validateRequest(updateOrderStatusSchema),
  OrderController.updateStatus
);

export default router;
