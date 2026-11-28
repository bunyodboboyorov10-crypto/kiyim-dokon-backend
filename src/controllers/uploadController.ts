import { Request, Response, NextFunction } from 'express';
import { uploadImageToCloudOrLocal } from '../config/cloudinary';
import { sendSuccess, sendError } from '../utils/apiResponse';

export class UploadController {
  static async uploadSingle(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.file) {
        sendError(res, 'No image file uploaded', 400);
        return;
      }

      const imageUrl = await uploadImageToCloudOrLocal(req.file.path, 'products');
      sendSuccess(res, { url: imageUrl }, 'Image uploaded successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  static async uploadMultiple(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0) {
        sendError(res, 'No image files uploaded', 400);
        return;
      }

      const uploadPromises = files.map((file) =>
        uploadImageToCloudOrLocal(file.path, 'products')
      );
      const urls = await Promise.all(uploadPromises);

      sendSuccess(res, { urls }, `${urls.length} images uploaded successfully`, 201);
    } catch (error) {
      next(error);
    }
  }
}
