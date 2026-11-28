import { Router } from 'express';
import authRoutes from './authRoutes';
import productRoutes from './productRoutes';
import categoryRoutes from './categoryRoutes';
import branchRoutes from './branchRoutes';
import inventoryRoutes from './inventoryRoutes';
import orderRoutes from './orderRoutes';
import customerRoutes from './customerRoutes';
import discountRoutes from './discountRoutes';
import reportRoutes from './reportRoutes';
import uploadRoutes from './uploadRoutes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/products', productRoutes);
router.use('/categories', categoryRoutes);
router.use('/branches', branchRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/orders', orderRoutes);
router.use('/customers', customerRoutes);
router.use('/favorites', customerRoutes);
router.use('/discounts', discountRoutes);
router.use('/reports', reportRoutes);
router.use('/uploads', uploadRoutes);

import mongoose from 'mongoose';

// Health check endpoint
router.get('/health', (req, res) => {
  const dbState = mongoose.connection.readyState;
  const dbStatusMap: Record<number, string> = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  const dbStatus = dbStatusMap[dbState] || 'unknown';

  res.json({
    status: 'online',
    database: dbStatus,
    timestamp: new Date().toISOString(),
    service: 'STYLESTORE API',
    swagger: '/docs',
    ...(dbStatus !== 'connected' && {
      databaseNotice: 'To connect a live MongoDB on Render/Cloud, configure MONGODB_URI in Render Dashboard -> Environment Variables.',
    }),
  });
});

export default router;
