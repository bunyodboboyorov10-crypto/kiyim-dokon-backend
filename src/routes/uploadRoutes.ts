import { Router } from 'express';
import { UploadController } from '../controllers/uploadController';
import { authenticate } from '../middlewares/authMiddleware';
import { requireRoles } from '../middlewares/roleMiddleware';
import { upload } from '../middlewares/uploadMiddleware';

const router = Router();

router.use(authenticate);
router.use(requireRoles(['super_admin', 'branch_admin', 'warehouse_manager']));

router.post('/single', upload.single('image'), UploadController.uploadSingle);
router.post('/multiple', upload.array('images', 5), UploadController.uploadMultiple);

export default router;
