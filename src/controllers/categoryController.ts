import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { Category } from '../models/Category';
import { generateSlug } from '../utils/slugify';
import { sendSuccess, sendError } from '../utils/apiResponse';

export const createCategorySchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Category name is required'),
    image: z.string().optional(),
    isActive: z.boolean().optional(),
  }),
});

export class CategoryController {
  static async getCategories(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { all } = req.query;
      const query = all === 'true' ? {} : { isActive: true };
      const categories = await Category.find(query).sort({ name: 1 });
      sendSuccess(res, categories, 'Categories retrieved');
    } catch (error) {
      next(error);
    }
  }

  static async getCategoryByIdOrSlug(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { identifier } = req.params;
      const isObjectId = mongoose.Types.ObjectId.isValid(identifier);
      const query = isObjectId ? { _id: identifier } : { slug: identifier };

      const category = await Category.findOne(query);
      if (!category) {
        sendError(res, 'Category not found', 404);
        return;
      }
      sendSuccess(res, category, 'Category details retrieved');
    } catch (error) {
      next(error);
    }
  }

  static async createCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { name, image, isActive } = req.body;
      const slug = generateSlug(name);

      const existing = await Category.findOne({ slug });
      if (existing) {
        sendError(res, `Category with name "${name}" already exists.`, 409);
        return;
      }

      const category = await Category.create({
        name,
        slug,
        image: image || '',
        isActive: isActive !== undefined ? isActive : true,
      });

      sendSuccess(res, category, 'Category created successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  static async updateCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { name, image, isActive } = req.body;

      const category = await Category.findById(id);
      if (!category) {
        sendError(res, 'Category not found', 404);
        return;
      }

      if (name && name !== category.name) {
        category.name = name;
        category.slug = generateSlug(name);
      }
      if (image !== undefined) category.image = image;
      if (isActive !== undefined) category.isActive = isActive;

      await category.save();
      sendSuccess(res, category, 'Category updated successfully');
    } catch (error) {
      next(error);
    }
  }

  static async deleteCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const category = await Category.findByIdAndUpdate(
        id,
        { isActive: false },
        { new: true }
      );

      if (!category) {
        sendError(res, 'Category not found', 404);
        return;
      }

      sendSuccess(res, { id: category._id, isActive: false }, 'Category deactivated');
    } catch (error) {
      next(error);
    }
  }
}
