import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Branch } from '../models/Branch';
import { sendSuccess, sendError } from '../utils/apiResponse';

export const createBranchSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Branch name is required'),
    address: z.string().min(3, 'Address is required'),
    phone: z.string().min(7, 'Phone number is required'),
    workingHours: z.string().optional(),
    managerId: z.string().optional(),
    isActive: z.boolean().optional(),
  }),
});

export class BranchController {
  static async getBranches(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { all } = req.query;
      const query = all === 'true' ? {} : { isActive: true };
      const branches = await Branch.find(query)
        .populate('managerId', 'firstName lastName email phone')
        .sort({ name: 1 });
      sendSuccess(res, branches, 'Branches retrieved');
    } catch (error) {
      next(error);
    }
  }

  static async getBranchById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const branch = await Branch.findById(id).populate(
        'managerId',
        'firstName lastName email phone'
      );

      if (!branch) {
        sendError(res, 'Branch not found', 404);
        return;
      }
      sendSuccess(res, branch, 'Branch details retrieved');
    } catch (error) {
      next(error);
    }
  }

  static async createBranch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const branch = await Branch.create(req.body);
      sendSuccess(res, branch, 'Branch created successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  static async updateBranch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const branch = await Branch.findByIdAndUpdate(id, req.body, {
        new: true,
        runValidators: true,
      });

      if (!branch) {
        sendError(res, 'Branch not found', 404);
        return;
      }
      sendSuccess(res, branch, 'Branch updated successfully');
    } catch (error) {
      next(error);
    }
  }

  static async deleteBranch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const branch = await Branch.findByIdAndUpdate(
        id,
        { isActive: false },
        { new: true }
      );

      if (!branch) {
        sendError(res, 'Branch not found', 404);
        return;
      }
      sendSuccess(res, { id: branch._id, isActive: false }, 'Branch deactivated');
    } catch (error) {
      next(error);
    }
  }
}
