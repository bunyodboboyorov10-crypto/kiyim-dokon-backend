import mongoose, { Schema, Document } from 'mongoose';

export type InventoryLogReason =
  | 'stock_in'
  | 'stock_out'
  | 'order_reserved'
  | 'order_confirmed'
  | 'order_cancelled'
  | 'manual_adjustment';

export interface IInventoryLog extends Document {
  productId: mongoose.Types.ObjectId;
  branchId: mongoose.Types.ObjectId;
  color: string;
  size: string;
  previousStock: number;
  change: number;
  newStock: number;
  reason: InventoryLogReason;
  note?: string;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
}

const InventoryLogSchema = new Schema<IInventoryLog>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    color: { type: String, required: true, trim: true },
    size: { type: String, required: true, trim: true },
    previousStock: { type: Number, required: true },
    change: { type: Number, required: true },
    newStock: { type: Number, required: true },
    reason: {
      type: String,
      enum: [
        'stock_in',
        'stock_out',
        'order_reserved',
        'order_confirmed',
        'order_cancelled',
        'manual_adjustment',
      ],
      required: true,
      index: true,
    },
    note: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false }
);

export const InventoryLog = mongoose.model<IInventoryLog>('InventoryLog', InventoryLogSchema);
