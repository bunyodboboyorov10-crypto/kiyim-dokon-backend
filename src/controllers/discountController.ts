import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Discount } from '../models/Discount';
import { sendSuccess, sendError } from '../utils/apiResponse';

export const createDiscountSchema = z.object({
  body: z.object({
    title: z.string().min(2, 'Title is required'),
    type: z.enum(['percentage', 'fixed']),
    value: z.number().positive('Discount value must be positive'),
    productIds: z.array(z.string()).optional(),
    startDate: z.string().datetime().or(z.string()),
    endDate: z.string().datetime().or(z.string()),
    isActive: z.boolean().optional(),
  }),
});

export class DiscountController {
  static async getDiscounts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { activeOnly } = req.query;
      const query: any = {};
      if (activeOnly === 'true') {
        const now = new Date();
        query.isActive = true;
        query.startDate = { $lte: now };
        query.endDate = { $gte: now };
      }

      const discounts = await Discount.find(query)
        .populate('productIds', 'name sku price images')
        .sort('-createdAt');

      sendSuccess(res, discounts, 'Discounts retrieved');
    } catch (error) {
      next(error);
    }
  }

  static async getDiscountById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const discount = await Discount.findById(id).populate(
        'productIds',
        'name sku price images'
      );

      if (!discount) {
        sendError(res, 'Discount not found', 404);
        return;
      }
      sendSuccess(res, discount, 'Discount retrieved');
    } catch (error) {
      next(error);
    }
  }

  static async createDiscount(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { title, type, value, productIds, startDate, endDate, isActive } = req.body;

      if (type === 'percentage' && value > 100) {
        sendError(res, 'Percentage discount cannot exceed 100%', 400);
        return;
      }

      const discount = await Discount.create({
        title,
        type,
        value,
        productIds: productIds || [],
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        isActive: isActive !== undefined ? isActive : true,
      });

      sendSuccess(res, discount, 'Discount created successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  static async updateDiscount(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const discount = await Discount.findByIdAndUpdate(id, req.body, {
        new: true,
        runValidators: true,
      });

      if (!discount) {
        sendError(res, 'Discount not found', 404);
        return;
      }
      sendSuccess(res, discount, 'Discount updated successfully');
    } catch (error) {
      next(error);
    }
  }

  static async deleteDiscount(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const discount = await Discount.findByIdAndDelete(id);

      if (!discount) {
        sendError(res, 'Discount not found', 404);
        return;
      }
      sendSuccess(res, { id: discount._id }, 'Discount deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}
