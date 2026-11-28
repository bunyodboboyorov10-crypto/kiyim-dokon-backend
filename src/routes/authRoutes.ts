import { Router } from 'express';
import {
  AuthController,
  registerSchema,
  loginSchema,
  googleLoginSchema,
  refreshTokenSchema,
} from '../controllers/authController';
import { validateRequest } from '../middlewares/validateRequest';
import { authenticate } from '../middlewares/authMiddleware';

const router = Router();

router.post('/register', validateRequest(registerSchema), AuthController.register);
router.post('/login', validateRequest(loginSchema), AuthController.login);
router.post('/google', validateRequest(googleLoginSchema), AuthController.googleLogin);
router.post('/refresh-token', validateRequest(refreshTokenSchema), AuthController.refreshToken);
router.get('/me', authenticate, AuthController.getMe);
router.patch('/me', authenticate, AuthController.updateMe);

export default router;
