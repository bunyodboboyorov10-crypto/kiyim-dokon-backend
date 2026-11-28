import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { Order } from '../models/Order';
import { Product } from '../models/Product';
import { Inventory } from '../models/Inventory';
import { Branch } from '../models/Branch';
import { User } from '../models/User';
import { Category } from '../models/Category';
import { sendSuccess, sendError } from '../utils/apiResponse';

export class ReportController {
  static async getDashboardOverview(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const matchQuery: any = {};

      if (req.user?.role === 'branch_admin') {
        matchQuery.branchId = req.user.branchId;
      } else if (req.query.branchId) {
        matchQuery.branchId = new mongoose.Types.ObjectId(req.query.branchId as string);
      }

      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

      // Aggregate revenue & orders
      const orderStats = await Order.aggregate([
        { $match: matchQuery },
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            totalRevenue: {
              $sum: {
                $cond: [{ $ne: ['$orderStatus', 'cancelled'] }, '$totalPrice', 0],
              },
            },
            todayOrders: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $gte: ['$createdAt', startOfToday] },
                      { $ne: ['$orderStatus', 'cancelled'] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            todayRevenue: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $gte: ['$createdAt', startOfToday] },
                      { $ne: ['$orderStatus', 'cancelled'] },
                    ],
                  },
                  '$totalPrice',
                  0,
                ],
              },
            },
            monthlyRevenue: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $gte: ['$createdAt', startOfMonth] },
                      { $ne: ['$orderStatus', 'cancelled'] },
                    ],
                  },
                  '$totalPrice',
                  0,
                ],
              },
            },
            pendingOrders: {
              $sum: { $cond: [{ $eq: ['$orderStatus', 'pending'] }, 1, 0] },
            },
            confirmedOrders: {
              $sum: { $cond: [{ $eq: ['$orderStatus', 'confirmed'] }, 1, 0] },
            },
            deliveredOrders: {
              $sum: { $cond: [{ $eq: ['$orderStatus', 'delivered'] }, 1, 0] },
            },
            cancelledOrders: {
              $sum: { $cond: [{ $eq: ['$orderStatus', 'cancelled'] }, 1, 0] },
            },
          },
        },
      ]);

      const inventoryQuery: any = {};
      if (req.user?.role === 'branch_admin' || req.user?.role === 'warehouse_manager') {
        inventoryQuery.branchId = req.user.branchId;
      } else if (req.query.branchId) {
        inventoryQuery.branchId = req.query.branchId;
      }

      // Low stock count
      const lowStockCount = await Inventory.countDocuments({
        ...inventoryQuery,
        $expr: {
          $lte: [{ $subtract: ['$stock', '$reservedStock'] }, '$lowStockThreshold'],
        },
      });

      // Total active products count
      const totalProducts = await Product.countDocuments({ isActive: true });

      // Total registered customers
      const totalCustomers = await User.countDocuments({ role: 'customer' });

      const stats = orderStats[0] || {
        totalOrders: 0,
        totalRevenue: 0,
        todayOrders: 0,
        todayRevenue: 0,
        monthlyRevenue: 0,
        pendingOrders: 0,
        confirmedOrders: 0,
        deliveredOrders: 0,
        cancelledOrders: 0,
      };

      sendSuccess(
        res,
        {
          ...stats,
          totalCustomers,
          lowStockCount,
          totalProducts,
        },
        'Dashboard overview retrieved'
      );
    } catch (error) {
      next(error);
    }
  }

  static async getSalesTrend(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const matchQuery: any = { orderStatus: { $ne: 'cancelled' } };

      if (req.user?.role === 'branch_admin') {
        matchQuery.branchId = req.user.branchId;
      } else if (req.query.branchId) {
        matchQuery.branchId = new mongoose.Types.ObjectId(req.query.branchId as string);
      }

      const timeframe = (req.query.timeframe as string) || 'weekly';
      const daysCount = timeframe === 'monthly' ? 30 : 7;
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - (daysCount - 1));
      startDate.setHours(0, 0, 0, 0);

      matchQuery.createdAt = { $gte: startDate };

      const aggregated = await Order.aggregate([
        { $match: matchQuery },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
            },
            revenue: { $sum: '$totalPrice' },
            orders: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]);

      const resultMap = new Map<string, { revenue: number; orders: number }>();
      aggregated.forEach((item) => {
        resultMap.set(item._id, { revenue: item.revenue, orders: item.orders });
      });

      // Generate sequence of dates
      const result: { name: string; date: string; revenue: number; orders: number }[] = [];
      const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

      for (let i = 0; i < daysCount; i++) {
        const d = new Date(startDate);
        d.setDate(d.getDate() + i);
        const dateKey = d.toISOString().slice(0, 10);
        const dayLabel = timeframe === 'weekly' ? dayNames[d.getDay()] : `${d.getMonth() + 1}/${d.getDate()}`;
        const data = resultMap.get(dateKey) || { revenue: 0, orders: 0 };

        result.push({
          name: dayLabel,
          date: dateKey,
          revenue: data.revenue,
          orders: data.orders,
        });
      }

      sendSuccess(res, result, 'Sales trend retrieved');
    } catch (error) {
      next(error);
    }
  }

  static async getCategoryDistribution(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const matchQuery: any = { orderStatus: { $ne: 'cancelled' } };

      if (req.user?.role === 'branch_admin') {
        matchQuery.branchId = req.user.branchId;
      }

      // Aggregate revenue by category from items
      const categorySales = await Order.aggregate([
        { $match: matchQuery },
        { $unwind: '$items' },
        {
          $lookup: {
            from: 'products',
            localField: 'items.productId',
            foreignField: '_id',
            as: 'product',
          },
        },
        { $unwind: '$product' },
        {
          $lookup: {
            from: 'categories',
            localField: 'product.categoryId',
            foreignField: '_id',
            as: 'category',
          },
        },
        { $unwind: '$category' },
        {
          $group: {
            _id: '$category.name',
            revenue: { $sum: { $multiply: ['$items.priceSnapshot', '$items.quantity'] } },
            count: { $sum: '$items.quantity' },
          },
        },
        { $sort: { revenue: -1 } },
      ]);

      const colors = ['#111111', '#C5A46D', '#555555', '#999999', '#B5945D', '#333333'];
      const totalVol = categorySales.reduce((acc, curr) => acc + curr.revenue, 0);

      const formatted = categorySales.map((item, idx) => ({
        name: item._id,
        value: totalVol > 0 ? Math.round((item.revenue / totalVol) * 100) : 0,
        revenue: item.revenue,
        color: colors[idx % colors.length],
      }));

      // If no orders yet, fallback to category product counts
      if (formatted.length === 0) {
        const categories = await Category.find({ isActive: true });
        const catStats = await Promise.all(
          categories.map(async (c, idx) => {
            const count = await Product.countDocuments({ categoryId: c._id, isActive: true });
            return {
              name: c.name,
              value: count,
              color: colors[idx % colors.length],
            };
          })
        );
        const sumVal = catStats.reduce((s, c) => s + c.value, 0);
        const fallback = catStats.map((c) => ({
          ...c,
          value: sumVal > 0 ? Math.round((c.value / sumVal) * 100) : 20,
        }));
        sendSuccess(res, fallback, 'Category distribution (product share)');
        return;
      }

      sendSuccess(res, formatted, 'Category distribution retrieved');
    } catch (error) {
      next(error);
    }
  }

  static async getSalesByBranch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const branchSales = await Order.aggregate([
        { $match: { orderStatus: { $ne: 'cancelled' } } },
        {
          $group: {
            _id: '$branchId',
            totalRevenue: { $sum: '$totalPrice' },
            orderCount: { $sum: 1 },
          },
        },
        {
          $lookup: {
            from: 'branches',
            localField: '_id',
            foreignField: '_id',
            as: 'branch',
          },
        },
        { $unwind: '$branch' },
        {
          $project: {
            branchId: '$_id',
            branchName: '$branch.name',
            branchAddress: '$branch.address',
            totalRevenue: 1,
            orderCount: 1,
          },
        },
        { $sort: { totalRevenue: -1 } },
      ]);

      sendSuccess(res, branchSales, 'Sales by branch retrieved');
    } catch (error) {
      next(error);
    }
  }

  static async getTopProducts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const limit = parseInt(req.query.limit as string, 10) || 5;

      const topProducts = await Product.find({ isActive: true })
        .populate('categoryId', 'name')
        .sort('-soldCount')
        .limit(limit)
        .select('name sku brand price discountPrice soldCount rating images');

      sendSuccess(res, topProducts, 'Top products retrieved');
    } catch (error) {
      next(error);
    }
  }
}
