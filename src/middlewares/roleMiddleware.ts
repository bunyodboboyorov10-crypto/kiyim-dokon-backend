import { Request, Response, NextFunction } from 'express';
import { UserRole } from '../models/User';
import { sendError } from '../utils/apiResponse';

export const requireRoles = (roles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      sendError(res, 'Authentication required.', 401);
      return;
    }

    if (!roles.includes(req.user.role)) {
      sendError(
        res,
        `Access denied. Role '${req.user.role}' is not authorized to access this resource.`,
        403
      );
      return;
    }

    next();
  };
};

/**
 * Checks if the user has permission to access the target branchId:
 * - super_admin can access any branch
 * - branch_admin and warehouse_manager can only access their assigned branchId
 */
export const enforceBranchScope = (
  req: Request,
  res: Response,
  targetBranchId?: string
): boolean => {
  if (!req.user) return false;
  if (req.user.role === 'super_admin') return true;

  if (['branch_admin', 'warehouse_manager'].includes(req.user.role)) {
    if (!req.user.branchId) return false;
    if (targetBranchId && req.user.branchId.toString() !== targetBranchId.toString()) {
      return false;
    }
    return true;
  }

  return false;
};
