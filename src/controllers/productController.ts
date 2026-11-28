import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { Product, IProduct } from '../models/Product';
import { Category } from '../models/Category';
import { Review } from '../models/Review';
import { Inventory } from '../models/Inventory';
import { generateSlug } from '../utils/slugify';
import { sendSuccess, sendError } from '../utils/apiResponse';
import { ensureKidsProducts } from '../utils/ensureKidsProducts';

export const createProductSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Product name is required'),
    description: z.string().min(5, 'Description is required'),
    sku: z.string().min(3, 'SKU is required'),
    brand: z.string().min(1, 'Brand is required'),
    categoryId: z.string().min(1, 'Category is required'),
    gender: z.enum(['men', 'women', 'kids', 'unisex']),
    season: z.enum(['spring', 'summer', 'autumn', 'winter', 'all']).optional(),
    price: z.number().min(0, 'Price must be positive'),
    discountPrice: z.number().min(0).optional(),
    images: z.array(z.string()).min(1, 'At least one image is required'),
    variants: z
      .array(
        z.object({
          color: z.string(),
          size: z.string(),
          variantSku: z.string(),
        })
      )
      .min(1, 'At least one variant (color/size) is required'),
  }),
});

export const addReviewSchema = z.object({
  body: z.object({
    rating: z.number().min(1).max(5),
    comment: z.string().min(3, 'Comment must be at least 3 characters'),
  }),
});

export class ProductController {
  static async getProducts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const {
        search,
        category,
        gender,
        season,
        brand,
        minPrice,
        maxPrice,
        sort = '-createdAt',
        page = '1',
        limit = '12',
        includeInactive = 'false',
      } = req.query as Record<string, string>;

      const query: any = {};

      if (includeInactive !== 'true') {
        query.isActive = true;
      }

      if (category) {
        if (mongoose.Types.ObjectId.isValid(category)) {
          query.categoryId = category;
        } else {
          const catDoc = await Category.findOne({ slug: category.toLowerCase() });
          if (catDoc) {
            query.categoryId = catDoc._id;
          } else {
            query.categoryId = category;
          }
        }
      }

      if (gender) {
        const gLower = gender.toLowerCase();
        if (gLower === 'kids') {
          await ensureKidsProducts();
          query.gender = 'kids';
        } else {
          query.gender = { $in: [gLower, 'unisex'] };
        }
      }

      if (season && season !== 'all') {
        query.season = { $in: [season, 'all'] };
      }

      if (brand) {
        const escapedBrand = brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        query.brand = new RegExp(escapedBrand, 'i');
      }

      if (minPrice || maxPrice) {
        query.price = {};
        if (minPrice) query.price.$gte = Number(minPrice);
        if (maxPrice) query.price.$lte = Number(maxPrice);
      }

      if (search) {
        query.$or = [
          { name: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } },
          { brand: { $regex: search, $options: 'i' } },
          { sku: { $regex: search, $options: 'i' } },
        ];
      }

      const pageNum = parseInt(page, 10) || 1;
      const limitNum = parseInt(limit, 10) || 12;
      const skip = (pageNum - 1) * limitNum;

      const [products, total] = await Promise.all([
        Product.find(query)
          .populate('categoryId', 'name slug')
          .sort(sort)
          .skip(skip)
          .limit(limitNum),
        Product.countDocuments(query),
      ]);

      sendSuccess(res, products, 'Products retrieved successfully', 200, {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      });
    } catch (error) {
      next(error);
    }
  }

  static async getProductBySlugOrId(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { identifier } = req.params;
      const isObjectId = mongoose.Types.ObjectId.isValid(identifier);

      const query = isObjectId ? { _id: identifier } : { slug: identifier };
      const product = await Product.findOne(query).populate('categoryId', 'name slug');

      if (!product) {
        sendError(res, 'Product not found', 404);
        return;
      }

      // Aggregate live inventory per branch for this product
      const inventory = await Inventory.find({ productId: product._id })
        .populate('branchId', 'name address phone')
        .select('branchId color size stock reservedStock lowStockThreshold');

      sendSuccess(res, { product, inventory }, 'Product details retrieved');
    } catch (error) {
      next(error);
    }
  }

  static async createProduct(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body;
      const slug = generateSlug(body.name);

      const existingSlug = await Product.findOne({ slug });
      const finalSlug = existingSlug ? `${slug}-${Date.now()}` : slug;

      const product = await Product.create({
        ...body,
        slug: finalSlug,
      });

      sendSuccess(res, product, 'Product created successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  static async updateProduct(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const updateData = { ...req.body };

      if (updateData.name && !updateData.slug) {
        updateData.slug = generateSlug(updateData.name);
      }

      const product = await Product.findByIdAndUpdate(id, updateData, {
        new: true,
        runValidators: true,
      });

      if (!product) {
        sendError(res, 'Product not found', 404);
        return;
      }

      sendSuccess(res, product, 'Product updated successfully');
    } catch (error) {
      next(error);
    }
  }

  static async deleteProduct(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      // Soft delete requirement!
      const product = await Product.findByIdAndUpdate(
        id,
        { isActive: false },
        { new: true }
      );

      if (!product) {
        sendError(res, 'Product not found', 404);
        return;
      }

      sendSuccess(res, { id: product._id, isActive: false }, 'Product deactivated (soft deleted)');
    } catch (error) {
      next(error);
    }
  }

  static async addReview(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        sendError(res, 'Unauthorized', 401);
        return;
      }

      const { id: productId } = req.params;
      const { rating, comment } = req.body;

      const product = await Product.findById(productId);
      if (!product || !product.isActive) {
        sendError(res, 'Product not found', 404);
        return;
      }

      // Upsert review (one review per user per product)
      const review = await Review.findOneAndUpdate(
        { customerId: req.user._id, productId },
        { rating, comment },
        { new: true, upsert: true }
      );

      // Recalculate average rating
      const reviews = await Review.find({ productId });
      const totalRating = reviews.reduce((acc, curr) => acc + curr.rating, 0);
      const avgRating = Math.round((totalRating / reviews.length) * 10) / 10;

      product.rating = avgRating;
      product.numReviews = reviews.length;
      await product.save();

      sendSuccess(res, review, 'Review saved successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  static async getProductReviews(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { id: productId } = req.params;
      const reviews = await Review.find({ productId })
        .populate('customerId', 'firstName lastName')
        .sort('-createdAt');

      sendSuccess(res, reviews, 'Reviews retrieved');
    } catch (error) {
      next(error);
    }
  }
}
