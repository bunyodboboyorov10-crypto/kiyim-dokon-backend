import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { User } from '../models/User';
import { Order } from '../models/Order';
import { Product } from '../models/Product';
import { sendSuccess, sendError } from '../utils/apiResponse';

export class CustomerController {
  static async getCustomers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { search, page = '1', limit = '20' } = req.query as Record<string, string>;

      const query: any = { role: 'customer' };
      if (search) {
        query.$or = [
          { firstName: { $regex: search, $options: 'i' } },
          { lastName: { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } },
          { phone: { $regex: search, $options: 'i' } },
        ];
      }

      const pageNum = parseInt(page, 10) || 1;
      const limitNum = parseInt(limit, 10) || 20;
      const skip = (pageNum - 1) * limitNum;

      const [customers, total] = await Promise.all([
        User.find(query)
          .select('-password')
          .sort('-createdAt')
          .skip(skip)
          .limit(limitNum),
        User.countDocuments(query),
      ]);

      sendSuccess(res, customers, 'Customers retrieved', 200, {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      });
    } catch (error) {
      next(error);
    }
  }

  static async getCustomerById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const customer = await User.findById(id).select('-password');

      if (!customer) {
        sendError(res, 'Customer not found', 404);
        return;
      }

      const orders = await Order.find({ customerId: id }).sort('-createdAt').limit(10);
      sendSuccess(res, { customer, recentOrders: orders }, 'Customer profile retrieved');
    } catch (error) {
      next(error);
    }
  }

  static async toggleFavorite(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        sendError(res, 'Unauthorized', 401);
        return;
      }

      const { productId } = req.body;
      if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
        sendError(res, 'Valid Product ID is required', 400);
        return;
      }

      const product = await Product.findById(productId);
      if (!product) {
        sendError(res, 'Product not found', 404);
        return;
      }

      const user = await User.findById(req.user._id);
      if (!user) {
        sendError(res, 'User not found', 404);
        return;
      }

      const prodObjId = new mongoose.Types.ObjectId(productId);
      const isFav = user.favorites.some((f) => f.toString() === productId);

      if (isFav) {
        user.favorites = user.favorites.filter((f) => f.toString() !== productId);
      } else {
        user.favorites.push(prodObjId);
      }

      await user.save();
      sendSuccess(
        res,
        { favorited: !isFav, favoritesCount: user.favorites.length },
        !isFav ? 'Product added to favorites' : 'Product removed from favorites'
      );
    } catch (error) {
      next(error);
    }
  }

  static async getFavorites(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        sendError(res, 'Unauthorized', 401);
        return;
      }

      const user = await User.findById(req.user._id).populate({
        path: 'favorites',
        match: { isActive: true },
        select: 'name slug price discountPrice images brand rating numReviews variants categoryId',
      });

      sendSuccess(res, user?.favorites || [], 'Favorites retrieved');
    } catch (error) {
      next(error);
    }
  }
}
