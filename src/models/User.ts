import mongoose, { Schema, Document } from 'mongoose';
import bcrypt from 'bcryptjs';

export type UserRole = 'customer' | 'super_admin' | 'branch_admin' | 'warehouse_manager';

export interface IUser extends Document {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  avatar?: string;
  password?: string;
  role: UserRole;
  branchId?: mongoose.Types.ObjectId;
  favorites: mongoose.Types.ObjectId[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const UserSchema = new Schema<IUser>(
  {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: {
      type: String,
      required: false,
      sparse: true,
      trim: true,
    },
    avatar: {
      type: String,
      default: '',
    },
    password: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['customer', 'super_admin', 'branch_admin', 'warehouse_manager'],
      default: 'customer',
      index: true,
    },
    branchId: {
      type: Schema.Types.ObjectId,
      ref: 'Branch',
      validate: {
        validator: function (this: IUser, val: mongoose.Types.ObjectId) {
          if (['branch_admin', 'warehouse_manager'].includes(this.role)) {
            return Boolean(val);
          }
          return true;
        },
        message: 'branchId is required for branch_admin and warehouse_manager roles.',
      },
    },
    favorites: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Hash password before save
UserSchema.pre('save', async function (next) {
  if (!this.isModified('password') || !this.password) {
    return next();
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

UserSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
  if (!this.password) return false;
  return bcrypt.compare(candidatePassword, this.password);
};

export const User = mongoose.model<IUser>('User', UserSchema);
