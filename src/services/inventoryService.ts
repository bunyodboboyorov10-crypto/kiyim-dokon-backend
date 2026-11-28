import mongoose from 'mongoose';
import { Inventory, IInventory } from '../models/Inventory';
import { InventoryLog, InventoryLogReason } from '../models/InventoryLog';
import { Product } from '../models/Product';
import { IOrderItem, OrderStatus } from '../models/Order';

export interface StockReservationItem {
  productId: string;
  branchId: string;
  color: string;
  size: string;
  quantity: number;
}

export class InventoryService {
  /**
   * Atomically reserve stock for all items in an order.
   * If any single item fails (insufficient stock), rollback all previously reserved items.
   */
  static async reserveOrderStock(
    items: StockReservationItem[],
    userId?: mongoose.Types.ObjectId
  ): Promise<void> {
    const reservedItems: StockReservationItem[] = [];

    try {
      for (const item of items) {
        // Atomic findOneAndUpdate with condition: (stock - reservedStock) >= quantity
        const updated = await Inventory.findOneAndUpdate(
          {
            productId: item.productId,
            branchId: item.branchId,
            color: item.color,
            size: item.size,
            $expr: {
              $gte: [{ $subtract: ['$stock', '$reservedStock'] }, item.quantity],
            },
          },
          {
            $inc: { reservedStock: item.quantity },
          },
          { new: true }
        );

        if (!updated) {
          const product = await Product.findById(item.productId).select('name');
          const productName = product ? product.name : item.productId;
          throw new Error(
            `Insufficient stock for "${productName}" (Color: ${item.color}, Size: ${item.size}). Requested: ${item.quantity}.`
          );
        }

        reservedItems.push(item);

        // Record log
        await InventoryLog.create({
          productId: item.productId,
          branchId: item.branchId,
          color: item.color,
          size: item.size,
          previousStock: updated.stock,
          change: item.quantity,
          newStock: updated.stock,
          reason: 'order_reserved',
          note: `Reserved ${item.quantity} units for pending order`,
          createdBy: userId,
        });
      }
    } catch (error) {
      // Rollback already reserved items
      for (const rItem of reservedItems) {
        await Inventory.findOneAndUpdate(
          {
            productId: rItem.productId,
            branchId: rItem.branchId,
            color: rItem.color,
            size: rItem.size,
          },
          {
            $inc: { reservedStock: -rItem.quantity },
          }
        );
      }
      throw error;
    }
  }

  /**
   * On Confirm / Deliver: Deduct both stock and reservedStock, increment product soldCount
   */
  static async confirmOrderStock(
    items: IOrderItem[],
    branchId: mongoose.Types.ObjectId,
    userId?: mongoose.Types.ObjectId
  ): Promise<void> {
    for (const item of items) {
      const updated = await Inventory.findOneAndUpdate(
        {
          productId: item.productId,
          branchId,
          color: item.color,
          size: item.size,
        },
        {
          $inc: {
            stock: -item.quantity,
            reservedStock: -item.quantity,
          },
        },
        { new: true }
      );

      const previousStock = updated ? updated.stock + item.quantity : 0;
      const newStock = updated ? updated.stock : 0;

      await InventoryLog.create({
        productId: item.productId,
        branchId,
        color: item.color,
        size: item.size,
        previousStock,
        change: -item.quantity,
        newStock,
        reason: 'order_confirmed',
        note: `Order confirmed. Deducted ${item.quantity} units.`,
        createdBy: userId,
      });

      // Increment sold count on Product
      await Product.findByIdAndUpdate(item.productId, {
        $inc: { soldCount: item.quantity },
      });
    }
  }

  /**
   * On Cancel:
   * - If was in 'pending' status: release reservedStock
   * - If was already confirmed/delivered: restore stock and decrement soldCount
   */
  static async cancelOrderStock(
    items: IOrderItem[],
    branchId: mongoose.Types.ObjectId,
    previousStatus: OrderStatus,
    userId?: mongoose.Types.ObjectId
  ): Promise<void> {
    for (const item of items) {
      if (previousStatus === 'pending') {
        // Only release reservedStock
        const updated = await Inventory.findOneAndUpdate(
          {
            productId: item.productId,
            branchId,
            color: item.color,
            size: item.size,
          },
          {
            $inc: { reservedStock: -item.quantity },
          },
          { new: true }
        );

        await InventoryLog.create({
          productId: item.productId,
          branchId,
          color: item.color,
          size: item.size,
          previousStock: updated ? updated.stock : 0,
          change: 0,
          newStock: updated ? updated.stock : 0,
          reason: 'order_cancelled',
          note: `Pending order cancelled. Released ${item.quantity} reserved units.`,
          createdBy: userId,
        });
      } else {
        // Order was already confirmed/processed: restore physical stock
        const updated = await Inventory.findOneAndUpdate(
          {
            productId: item.productId,
            branchId,
            color: item.color,
            size: item.size,
          },
          {
            $inc: { stock: item.quantity },
          },
          { new: true }
        );

        await InventoryLog.create({
          productId: item.productId,
          branchId,
          color: item.color,
          size: item.size,
          previousStock: updated ? updated.stock - item.quantity : 0,
          change: item.quantity,
          newStock: updated ? updated.stock : 0,
          reason: 'order_cancelled',
          note: `Confirmed order cancelled. Restored ${item.quantity} units to stock.`,
          createdBy: userId,
        });

        // Revert soldCount
        await Product.findByIdAndUpdate(item.productId, {
          $inc: { soldCount: -item.quantity },
        });
      }
    }
  }

  /**
   * Manual Stock In or Stock Out adjustment
   */
  static async adjustStock(params: {
    productId: string;
    branchId: string;
    color: string;
    size: string;
    change: number; // positive for stock_in, negative for stock_out
    reason: InventoryLogReason;
    note?: string;
    userId?: mongoose.Types.ObjectId;
  }): Promise<IInventory> {
    const { productId, branchId, color, size, change, reason, note, userId } = params;

    let inventory = await Inventory.findOne({
      productId,
      branchId,
      color,
      size,
    });

    if (!inventory) {
      if (change < 0) {
        throw new Error('Cannot reduce stock for non-existent inventory item.');
      }
      inventory = await Inventory.create({
        productId,
        branchId,
        color,
        size,
        stock: 0,
        reservedStock: 0,
        lowStockThreshold: 5,
      });
    }

    const previousStock = inventory.stock;
    const newStock = previousStock + change;

    if (newStock < 0) {
      throw new Error(`Insufficient stock. Current: ${previousStock}, adjustment: ${change}`);
    }

    if (newStock < inventory.reservedStock) {
      throw new Error(
        `Cannot reduce stock below currently reserved stock (${inventory.reservedStock}).`
      );
    }

    inventory.stock = newStock;
    await inventory.save();

    await InventoryLog.create({
      productId,
      branchId,
      color,
      size,
      previousStock,
      change,
      newStock,
      reason,
      note: note || `Manual ${reason} adjustment`,
      createdBy: userId,
    });

    return inventory;
  }
}
