import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { Order, OrderStatus } from '../models/Order';
import { OrderService } from '../services/orderService';
import { enforceBranchScope } from '../middlewares/roleMiddleware';
import { sendSuccess, sendError } from '../utils/apiResponse';

export const createOrderSchema = z.object({
  body: z.object({
    branchId: z.string().min(1, 'Branch ID is required'),
    customerName: z.string().min(2, 'Customer name is required'),
    phone: z.string().min(7, 'Phone number is required'),
    city: z.string().min(2, 'City is required'),
    address: z.string().min(3, 'Address is required'),
    comment: z.string().optional(),
    deliveryMethod: z.enum(['courier', 'pickup']).optional(),
    paymentMethod: z.enum(['cash', 'cod']).optional(),
    items: z
      .array(
        z.object({
          productId: z.string().min(1),
          color: z.string().min(1),
          size: z.string().min(1),
          quantity: z.number().int().positive('Quantity must be >= 1'),
        })
      )
      .min(1, 'At least one item is required'),
  }),
});

export const updateOrderStatusSchema = z.object({
  body: z.object({
    status: z.enum([
      'pending',
      'confirmed',
      'processing',
      'shipped',
      'delivered',
      'cancelled',
    ]),
    note: z.string().optional(),
  }),
});

export class OrderController {
  static async createOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        sendError(res, 'Authentication required', 401);
        return;
      }

      const {
        branchId,
        customerName,
        phone,
        city,
        address,
        comment,
        deliveryMethod,
        paymentMethod,
        items,
      } = req.body;

      const order = await OrderService.createOrder({
        customerId: req.user._id,
        branchId: new mongoose.Types.ObjectId(branchId),
        customerName,
        phone,
        city,
        address,
        comment,
        deliveryMethod,
        paymentMethod,
        items,
      });

      sendSuccess(res, order, 'Order placed successfully', 201);
    } catch (error: any) {
      sendError(res, error.message || 'Error creating order', 400);
    }
  }

  static async getMyOrders(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        sendError(res, 'Authentication required', 401);
        return;
      }

      const { page = '1', limit = '10' } = req.query as Record<string, string>;
      const pageNum = parseInt(page, 10) || 1;
      const limitNum = parseInt(limit, 10) || 10;
      const skip = (pageNum - 1) * limitNum;

      const [orders, total] = await Promise.all([
        Order.find({ customerId: req.user._id })
          .populate('branchId', 'name address phone')
          .sort('-createdAt')
          .skip(skip)
          .limit(limitNum),
        Order.countDocuments({ customerId: req.user._id }),
      ]);

      sendSuccess(res, orders, 'My orders retrieved', 200, {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      });
    } catch (error) {
      next(error);
    }
  }

  static async getOrderById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const order = await Order.findById(id)
        .populate('customerId', 'firstName lastName email phone')
        .populate('branchId', 'name address phone');

      if (!order) {
        sendError(res, 'Order not found', 404);
        return;
      }

      // Check access permission
      const user = req.user;
      if (!user) {
        sendError(res, 'Unauthorized', 401);
        return;
      }

      if (user.role === 'customer' && order.customerId._id.toString() !== user._id.toString()) {
        sendError(res, 'Access denied.', 403);
        return;
      }

      if (
        user.role === 'branch_admin' &&
        order.branchId._id.toString() !== user.branchId?.toString()
      ) {
        sendError(res, 'Access denied to orders from other branches.', 403);
        return;
      }

      sendSuccess(res, order, 'Order details retrieved');
    } catch (error) {
      next(error);
    }
  }

  static async getAllOrders(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const {
        branchId,
        orderStatus,
        paymentStatus,
        search,
        page = '1',
        limit = '20',
      } = req.query as Record<string, string>;

      const query: any = {};

      if (req.user?.role === 'branch_admin') {
        query.branchId = req.user.branchId;
      } else if (branchId) {
        query.branchId = branchId;
      }

      if (orderStatus) query.orderStatus = orderStatus;
      if (paymentStatus) query.paymentStatus = paymentStatus;

      if (search) {
        query.$or = [
          { orderNumber: { $regex: search, $options: 'i' } },
          { customerName: { $regex: search, $options: 'i' } },
          { phone: { $regex: search, $options: 'i' } },
        ];
      }

      const pageNum = parseInt(page, 10) || 1;
      const limitNum = parseInt(limit, 10) || 20;
      const skip = (pageNum - 1) * limitNum;

      const [orders, total] = await Promise.all([
        Order.find(query)
          .populate('customerId', 'firstName lastName email')
          .populate('branchId', 'name address')
          .sort('-createdAt')
          .skip(skip)
          .limit(limitNum),
        Order.countDocuments(query),
      ]);

      sendSuccess(res, orders, 'Orders retrieved', 200, {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      });
    } catch (error) {
      next(error);
    }
  }

  static async updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { status, note } = req.body;

      const order = await Order.findById(id);
      if (!order) {
        sendError(res, 'Order not found', 404);
        return;
      }

      // Check RBAC permission for this branch
      if (
        req.user?.role === 'branch_admin' &&
        order.branchId.toString() !== req.user.branchId?.toString()
      ) {
        sendError(res, 'Cannot modify orders for another branch.', 403);
        return;
      }

      const updated = await OrderService.updateOrderStatus(
        id,
        status as OrderStatus,
        note,
        req.user?._id
      );

      sendSuccess(res, updated, `Order status updated to ${status}`);
    } catch (error: any) {
      sendError(res, error.message || 'Error updating order status', 400);
    }
  }

  static async cancelOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { reason } = req.body;

      const order = await Order.findById(id);
      if (!order) {
        sendError(res, 'Order not found', 404);
        return;
      }

      // Customer can cancel only their own order if still pending
      if (req.user?.role === 'customer') {
        if (order.customerId.toString() !== req.user._id.toString()) {
          sendError(res, 'Access denied.', 403);
          return;
        }
        if (order.orderStatus !== 'pending') {
          sendError(res, 'Only pending orders can be cancelled by customers.', 400);
          return;
        }
      }

      const updated = await OrderService.updateOrderStatus(
        id,
        'cancelled',
        reason || 'Cancelled by user/admin',
        req.user?._id
      );

      sendSuccess(res, updated, 'Order cancelled and stock released');
    } catch (error: any) {
      sendError(res, error.message || 'Error cancelling order', 400);
    }
  }
}
