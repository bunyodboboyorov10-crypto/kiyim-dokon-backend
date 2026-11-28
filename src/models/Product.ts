import mongoose, { Schema, Document } from 'mongoose';

export type ProductGender = 'men' | 'women' | 'kids' | 'unisex';
export type ProductSeason = 'spring' | 'summer' | 'autumn' | 'winter' | 'all';

export interface IVariant {
  color: string;
  size: string;
  variantSku: string;
}

export interface IProduct extends Document {
  name: string;
  slug: string;
  description: string;
  sku: string;
  brand: string;
  categoryId: mongoose.Types.ObjectId;
  gender: ProductGender;
  season: ProductSeason;
  price: number;
  discountPrice?: number;
  images: string[];
  variants: IVariant[];
  soldCount: number;
  rating: number;
  numReviews: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const VariantSchema = new Schema<IVariant>(
  {
    color: { type: String, required: true, trim: true },
    size: { type: String, required: true, trim: true },
    variantSku: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const ProductSchema = new Schema<IProduct>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    description: { type: String, required: true },
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    brand: { type: String, required: true, trim: true, index: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    gender: {
      type: String,
      enum: ['men', 'women', 'kids', 'unisex'],
      required: true,
      index: true,
    },
    season: {
      type: String,
      enum: ['spring', 'summer', 'autumn', 'winter', 'all'],
      default: 'all',
      index: true,
    },
    price: { type: Number, required: true, min: 0 },
    discountPrice: { type: Number, min: 0 },
    images: [{ type: String }],
    variants: [VariantSchema],
    soldCount: { type: Number, default: 0, min: 0 },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    numReviews: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

// Text index for search functionality
ProductSchema.index({ name: 'text', description: 'text', brand: 'text' });

export const Product = mongoose.model<IProduct>('Product', ProductSchema);
