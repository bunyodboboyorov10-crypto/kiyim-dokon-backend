import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { Inventory } from '../models/Inventory';
import { InventoryLog } from '../models/InventoryLog';
import { InventoryService } from '../services/inventoryService';
import { enforceBranchScope } from '../middlewares/roleMiddleware';
import { sendSuccess, sendError } from '../utils/apiResponse';

export const adjustStockSchema = z.object({
  body: z.object({
    productId: z.string().min(1, 'Product ID is required'),
    branchId: z.string().min(1, 'Branch ID is required'),
    color: z.string().min(1, 'Color is required'),
    size: z.string().min(1, 'Size is required'),
    quantity: z.number().int().positive('Quantity must be a positive integer'),
    action: z.enum(['stock_in', 'stock_out', 'manual_adjustment']),
    note: z.string().optional(),
  }),
});

export const transferStockSchema = z.object({
  body: z.object({
    productId: z.string().min(1),
    fromBranchId: z.string().min(1),
    toBranchId: z.string().min(1),
    color: z.string().min(1),
    size: z.string().min(1),
    quantity: z.number().int().positive(),
    note: z.string().optional(),
  }),
});

export class InventoryController {
  static async getInventory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const {
        branchId,
        productId,
        color,
        size,
        lowStockOnly,
        page = '1',
        limit = '20',
      } = req.query as Record<string, string>;

      const query: any = {};

      // RBAC check
      if (req.user?.role === 'branch_admin' || req.user?.role === 'warehouse_manager') {
        query.branchId = req.user.branchId;
      } else if (branchId) {
        query.branchId = branchId;
      }

      if (productId) query.productId = productId;
      if (color) query.color = color;
      if (size) query.size = size;

      if (lowStockOnly === 'true') {
        query.$expr = {
          $lte: [{ $subtract: ['$stock', '$reservedStock'] }, '$lowStockThreshold'],
        };
      }

      const pageNum = parseInt(page, 10) || 1;
      const limitNum = parseInt(limit, 10) || 20;
      const skip = (pageNum - 1) * limitNum;

      const [inventory, total] = await Promise.all([
        Inventory.find(query)
          .populate('productId', 'name sku images price brand categoryId')
          .populate('branchId', 'name address phone')
          .skip(skip)
          .limit(limitNum)
          .sort('-updatedAt'),
        Inventory.countDocuments(query),
      ]);

      sendSuccess(res, inventory, 'Inventory retrieved', 200, {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      });
    } catch (error) {
      next(error);
    }
  }

  static async adjustStock(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { productId, branchId, color, size, quantity, action, note } = req.body;

      // Check RBAC permission for this branch
      if (!enforceBranchScope(req, res, branchId)) {
        sendError(res, 'Access denied. You can only adjust inventory in your assigned branch.', 403);
        return;
      }

      const change = action === 'stock_out' ? -quantity : quantity;

      const result = await InventoryService.adjustStock({
        productId,
        branchId,
        color,
        size,
        change,
        reason: action,
        note,
        userId: req.user?._id,
      });

      sendSuccess(res, result, `Inventory adjusted successfully (${action})`);
    } catch (error: any) {
      sendError(res, error.message || 'Error adjusting stock', 400);
    }
  }

  static async transferStock(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { productId, fromBranchId, toBranchId, color, size, quantity, note } = req.body;

      if (fromBranchId === toBranchId) {
        sendError(res, 'Source and destination branches cannot be the same.', 400);
        return;
      }

      // Check RBAC
      if (req.user?.role !== 'super_admin') {
        if (req.user?.branchId?.toString() !== fromBranchId) {
          sendError(res, 'You can only initiate transfers out of your assigned branch.', 403);
          return;
        }
      }

      // Deduct from source branch
      await InventoryService.adjustStock({
        productId,
        branchId: fromBranchId,
        color,
        size,
        change: -quantity,
        reason: 'stock_out',
        note: note || `Transfer to branch ${toBranchId}`,
        userId: req.user?._id,
      });

      // Add to destination branch
      await InventoryService.adjustStock({
        productId,
        branchId: toBranchId,
        color,
        size,
        change: quantity,
        reason: 'stock_in',
        note: note || `Transfer from branch ${fromBranchId}`,
        userId: req.user?._id,
      });

      sendSuccess(res, null, `Transferred ${quantity} items successfully.`);
    } catch (error: any) {
      sendError(res, error.message || 'Failed to transfer stock', 400);
    }
  }

  static async getLowStockAlerts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query: any = {
        $expr: {
          $lte: [{ $subtract: ['$stock', '$reservedStock'] }, '$lowStockThreshold'],
        },
      };

      if (req.user?.role === 'branch_admin' || req.user?.role === 'warehouse_manager') {
        query.branchId = req.user.branchId;
      } else if (req.query.branchId) {
        query.branchId = req.query.branchId;
      }

      const lowStockItems = await Inventory.find(query)
        .populate('productId', 'name sku brand images')
        .populate('branchId', 'name address')
        .sort('stock');

      sendSuccess(res, lowStockItems, 'Low stock alerts retrieved');
    } catch (error) {
      next(error);
    }
  }

  static async getLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const {
        branchId,
        productId,
        reason,
        page = '1',
        limit = '25',
      } = req.query as Record<string, string>;

      const query: any = {};

      if (req.user?.role === 'branch_admin' || req.user?.role === 'warehouse_manager') {
        query.branchId = req.user.branchId;
      } else if (branchId) {
        query.branchId = branchId;
      }

      if (productId) query.productId = productId;
      if (reason) query.reason = reason;

      const pageNum = parseInt(page, 10) || 1;
      const limitNum = parseInt(limit, 10) || 25;
      const skip = (pageNum - 1) * limitNum;

      const [logs, total] = await Promise.all([
        InventoryLog.find(query)
          .populate('productId', 'name sku')
          .populate('branchId', 'name')
          .populate('createdBy', 'firstName lastName role')
          .sort('-createdAt')
          .skip(skip)
          .limit(limitNum),
        InventoryLog.countDocuments(query),
      ]);

      sendSuccess(res, logs, 'Inventory logs retrieved', 200, {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      });
    } catch (error) {
      next(error);
    }
  }
}
