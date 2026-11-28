import { Router } from 'express';
import { CustomerController } from '../controllers/customerController';
import { authenticate } from '../middlewares/authMiddleware';
import { requireRoles } from '../middlewares/roleMiddleware';

const router = Router();

router.use(authenticate);

// Customer favorite routes
router.post('/favorites/toggle', CustomerController.toggleFavorite);
router.get('/favorites', CustomerController.getFavorites);

// Admin-only customer management routes
router.get('/', requireRoles(['super_admin', 'branch_admin']), CustomerController.getCustomers);
router.get('/:id', requireRoles(['super_admin', 'branch_admin']), CustomerController.getCustomerById);

export default router;
