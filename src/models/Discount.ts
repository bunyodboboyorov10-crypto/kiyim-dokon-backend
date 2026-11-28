import mongoose, { Schema, Document } from 'mongoose';

export type DiscountType = 'percentage' | 'fixed';

export interface IDiscount extends Document {
  title: string;
  type: DiscountType;
  value: number;
  productIds: mongoose.Types.ObjectId[];
  startDate: Date;
  endDate: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const DiscountSchema = new Schema<IDiscount>(
  {
    title: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ['percentage', 'fixed'],
      required: true,
    },
    value: { type: Number, required: true, min: 0 },
    productIds: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const Discount = mongoose.model<IDiscount>('Discount', DiscountSchema);
