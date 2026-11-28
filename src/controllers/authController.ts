import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { User, IUser } from '../models/User';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../utils/tokens';
import { sendSuccess, sendError } from '../utils/apiResponse';

export const registerSchema = z.object({
  body: z.object({
    firstName: z.string().min(2, 'First name is required'),
    lastName: z.string().min(2, 'Last name is required'),
    email: z.string().email('Invalid email address'),
    phone: z.string().min(7, 'Valid phone number is required'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    role: z.enum(['customer', 'super_admin', 'branch_admin', 'warehouse_manager']).optional(),
    branchId: z.string().optional(),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email address format'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
  }),
});

export const googleLoginSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email address format'),
    name: z.string().optional(),
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    googleId: z.string().optional(),
    avatar: z.string().optional(),
    picture: z.string().optional(),
  }),
});

export const refreshTokenSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(1, 'Refresh token is required'),
  }),
});

export function extractNameFromEmail(email: string): { firstName: string; lastName: string } {
  const prefix = email.split('@')[0] || 'client';
  // Remove trailing digits like '0', '123'
  const withoutTrailingDigits = prefix.replace(/\d+$/, '');
  // Split on dots, underscores, dashes
  const parts = withoutTrailingDigits.split(/[._-]+/).filter(Boolean);

  if (parts.length >= 2) {
    const fn = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
    const ln = parts[1].charAt(0).toUpperCase() + parts[1].slice(1);
    return { firstName: fn, lastName: ln };
  }

  const raw = parts[0] || withoutTrailingDigits || 'Client';
  const uzbekSuffixes = ['boboyorov', 'karimov', 'rahimov', 'aliyev', 'usmonov', 'nazarov', 'valiyev', 'ahmedov', 'qodirov', 'sodiqov'];
  for (const suf of uzbekSuffixes) {
    if (raw.toLowerCase().endsWith(suf) && raw.length > suf.length) {
      const fn = raw.slice(0, -suf.length);
      const ln = suf;
      return {
        firstName: fn.charAt(0).toUpperCase() + fn.slice(1),
        lastName: ln.charAt(0).toUpperCase() + ln.slice(1),
      };
    }
  }

  return {
    firstName: raw.charAt(0).toUpperCase() + raw.slice(1),
    lastName: 'Customer',
  };
}

export class AuthController {
  static async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { firstName, lastName, email, phone, password, role, branchId } = req.body;
      const normalizedEmail = email ? email.trim().toLowerCase() : '';
      const normalizedPhone = phone ? phone.trim() : '';

      const existingUser = await User.findOne({
        $or: [{ email: normalizedEmail }, { phone: normalizedPhone }],
      });
      if (existingUser) {
        sendError(res, 'User with this email or phone already exists.', 409);
        return;
      }

      // Default registration role is customer unless created by super_admin
      let assignedRole = 'customer';
      if (role && req.user && req.user.role === 'super_admin') {
        assignedRole = role;
      }

      const user = await User.create({
        firstName: firstName ? firstName.trim() : 'Customer',
        lastName: lastName ? lastName.trim() : 'User',
        email: normalizedEmail,
        phone: normalizedPhone,
        password,
        role: assignedRole,
        branchId: assignedRole !== 'customer' ? branchId : undefined,
      });

      const accessToken = generateAccessToken(user);
      const refreshToken = generateRefreshToken(user);

      sendSuccess(
        res,
        {
          user: {
            id: user._id,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            phone: user.phone,
            role: user.role,
            branchId: user.branchId,
          },
          accessToken,
          refreshToken,
        },
        'Registration successful',
        201
      );
    } catch (error) {
      next(error);
    }
  }

  static async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password } = req.body;
      const normalizedEmail = email ? email.trim().toLowerCase() : '';
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!normalizedEmail || !emailRegex.test(normalizedEmail) || !password || password.length < 6) {
        sendError(res, 'Email yoki parol noto‘g‘ri. Parol kamida 6 belgidan iborat bo‘lishi kerak.', 400);
        return;
      }

      let user = await User.findOne({ email: normalizedEmail }).select('+password');

      if (user) {
        // User exists: verify password
        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
          sendError(res, 'Email yoki parol noto‘g‘ri.', 401);
          return;
        }

        if (!user.isActive) {
          sendError(res, 'Account is disabled. Please contact support.', 403);
          return;
        }
      } else {
        // New user: seamlessly auto-provision customer account!
        const { firstName, lastName } = extractNameFromEmail(normalizedEmail);
        const randomDigits = Math.floor(1000000 + Math.random() * 9000000);
        const generatedPhone = `+99890${randomDigits}`;

        user = await User.create({
          firstName,
          lastName,
          email: normalizedEmail,
          phone: generatedPhone,
          password,
          role: 'customer',
          isActive: true,
          favorites: [],
        });
      }

      const accessToken = generateAccessToken(user);
      const refreshToken = generateRefreshToken(user);

      sendSuccess(
        res,
        {
          user: {
            id: user._id,
            _id: user._id,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            phone: user.phone,
            avatar: user.avatar || '',
            role: user.role,
            branchId: user.branchId,
            favorites: user.favorites || [],
          },
          token: accessToken,
          accessToken,
          refreshToken,
        },
        '✓ EMAIL VA PAROL TASDIQLANDI',
        200
      );
    } catch (error) {
      next(error);
    }
  }

  static async googleLogin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, name, firstName: reqFirstName, lastName: reqLastName, avatar, picture } = req.body;
      const normalizedEmail = email ? email.trim().toLowerCase() : '';

      if (!normalizedEmail) {
        sendError(res, 'Valid email is required for Google sign-in.', 400);
        return;
      }

      const finalAvatar = (avatar || picture || '').trim();

      // Case-insensitive search by email
      let user = await User.findOne({
        email: { $regex: new RegExp(`^${normalizedEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
      });

      if (user) {
        // If user already exists, update avatar with the real Google picture URL if provided
        if (finalAvatar && user.avatar !== finalAvatar) {
          user.avatar = finalAvatar;
          await user.save();
        }
      } else {
        let firstName = reqFirstName ? reqFirstName.trim() : '';
        let lastName = reqLastName ? reqLastName.trim() : '';

        if (!firstName) {
          if (name && typeof name === 'string' && name.trim()) {
            const parts = name.trim().split(' ');
            firstName = parts[0];
            lastName = lastName || parts.slice(1).join(' ') || 'User';
          } else {
            const extracted = extractNameFromEmail(normalizedEmail);
            firstName = extracted.firstName;
            lastName = lastName || extracted.lastName;
          }
        }
        if (!lastName) {
          lastName = 'User';
        }

        const secureRandomPass = `GoogleAuth_${Math.random().toString(36).slice(-8)}!2026`;

        try {
          user = await User.create({
            firstName,
            lastName,
            email: normalizedEmail,
            avatar: finalAvatar,
            password: secureRandomPass,
            role: 'customer',
            isActive: true,
            favorites: [],
          });
        } catch (createErr: any) {
          if (createErr.code === 11000 && createErr.keyPattern?.phone) {
            try {
              await User.collection.dropIndex('phone_1');
            } catch (_) {}
            user = await User.create({
              firstName,
              lastName,
              email: normalizedEmail,
              avatar: finalAvatar,
              password: secureRandomPass,
              role: 'customer',
              isActive: true,
              favorites: [],
            });
          } else {
            throw createErr;
          }
        }
      }

      if (!user.isActive) {
        sendError(res, 'Account is disabled. Please contact support.', 403);
        return;
      }

      const accessToken = generateAccessToken(user);
      const refreshToken = generateRefreshToken(user);

      sendSuccess(
        res,
        {
          user: {
            id: user._id,
            _id: user._id,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            phone: user.phone || '',
            avatar: user.avatar || finalAvatar || '',
            role: user.role,
            branchId: user.branchId,
            favorites: user.favorites || [],
          },
          token: accessToken,
          accessToken,
          refreshToken,
        },
        '✓ GOOGLE AKKOUNT TASDIQLANDI',
        200
      );
    } catch (error) {
      next(error);
    }
  }

  static async refreshToken(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { refreshToken } = req.body;
      const decoded = verifyRefreshToken(refreshToken);

      const user = await User.findById(decoded.userId);
      if (!user || !user.isActive) {
        sendError(res, 'Invalid refresh token or inactive account.', 401);
        return;
      }

      const newAccessToken = generateAccessToken(user);
      const newRefreshToken = generateRefreshToken(user);

      sendSuccess(
        res,
        {
          accessToken: newAccessToken,
          refreshToken: newRefreshToken,
        },
        'Tokens refreshed successfully'
      );
    } catch (error) {
      next(error);
    }
  }

  static async getMe(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        sendError(res, 'Unauthorized', 401);
        return;
      }

      const user = await User.findById(req.user._id)
        .populate('branchId', 'name address phone')
        .populate('favorites', 'name slug price discountPrice images');

      sendSuccess(res, user, 'Profile retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  static async updateMe(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        sendError(res, 'Unauthorized', 401);
        return;
      }

      const { firstName, lastName, phone } = req.body;
      const user = await User.findById(req.user._id);
      if (!user) {
        sendError(res, 'User not found', 404);
        return;
      }

      if (firstName) user.firstName = firstName;
      if (lastName) user.lastName = lastName;
      if (phone) user.phone = phone;

      await user.save();
      sendSuccess(res, user, 'Profile updated successfully');
    } catch (error) {
      next(error);
    }
  }
}
