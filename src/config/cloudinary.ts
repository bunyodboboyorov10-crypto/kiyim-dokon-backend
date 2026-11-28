import { v2 as cloudinary } from 'cloudinary';
import { ENV } from './env';
import fs from 'fs';

const isCloudinaryConfigured = Boolean(
  ENV.CLOUDINARY_CLOUD_NAME && ENV.CLOUDINARY_API_KEY && ENV.CLOUDINARY_API_SECRET
);

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: ENV.CLOUDINARY_CLOUD_NAME,
    api_key: ENV.CLOUDINARY_API_KEY,
    api_secret: ENV.CLOUDINARY_API_SECRET,
  });
  console.log('[Cloudinary] Cloudinary configured successfully.');
} else {
  console.log('[Cloudinary] Cloudinary keys not provided. Falling back to local static storage.');
}

export const uploadImageToCloudOrLocal = async (
  filePath: string,
  folder = 'stylestore'
): Promise<string> => {
  if (isCloudinaryConfigured) {
    try {
      const result = await cloudinary.uploader.upload(filePath, {
        folder,
        resource_type: 'image',
      });
      // remove local temp file after upload to cloudinary
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      return result.secure_url;
    } catch (error) {
      console.error('[Cloudinary Upload Error]', error);
      throw error;
    }
  }

  // Local fallback: return relative static URL
  const filename = filePath.split(/[\\/]/).pop();
  return `/uploads/${filename}`;
};

export { cloudinary, isCloudinaryConfigured };
