import mongoose, { Schema, Document } from 'mongoose';

export interface IInventory extends Document {
  productId: mongoose.Types.ObjectId;
  branchId: mongoose.Types.ObjectId;
  color: string;
  size: string;
  stock: number;
  reservedStock: number;
  lowStockThreshold: number;
  availableStock: number; // Virtual getter
  createdAt: Date;
  updatedAt: Date;
}

const InventorySchema = new Schema<IInventory>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    color: { type: String, required: true, trim: true },
    size: { type: String, required: true, trim: true },
    stock: { type: Number, required: true, min: 0, default: 0 },
    reservedStock: { type: Number, required: true, min: 0, default: 0 },
    lowStockThreshold: { type: Number, default: 5, min: 0 },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual for available stock (stock - reservedStock)
InventorySchema.virtual('availableStock').get(function (this: IInventory) {
  return Math.max(0, this.stock - this.reservedStock);
});

// Compound unique index ensuring only one record per product-branch-color-size
InventorySchema.index(
  { productId: 1, branchId: 1, color: 1, size: 1 },
  { unique: true }
);

export const Inventory = mongoose.model<IInventory>('Inventory', InventorySchema);
