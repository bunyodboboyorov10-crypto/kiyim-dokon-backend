import { Discount, IDiscount } from '../models/Discount';
import mongoose from 'mongoose';

export class DiscountService {
  /**
   * Find active discounts applicable for given productIds
   */
  static async getActiveDiscountsForProducts(
    productIds: mongoose.Types.ObjectId[]
  ): Promise<IDiscount[]> {
    const now = new Date();
    return Discount.find({
      isActive: true,
      startDate: { $lte: now },
      endDate: { $gte: now },
      $or: [
        { productIds: { $size: 0 } }, // Applies to all products
        { productIds: { $in: productIds } },
      ],
    });
  }

  /**
   * Calculate best discount for a specific product
   */
  static calculateDiscountForProduct(
    originalPrice: number,
    discounts: IDiscount[],
    productId: string
  ): { finalPrice: number; discountAmount: number; discountTitle?: string } {
    let maxDiscountAmount = 0;
    let appliedTitle: string | undefined;

    for (const discount of discounts) {
      const appliesToThis =
        discount.productIds.length === 0 ||
        discount.productIds.some((p) => p.toString() === productId);

      if (!appliesToThis) continue;

      let currentDiscount = 0;
      if (discount.type === 'percentage') {
        currentDiscount = (originalPrice * discount.value) / 100;
      } else {
        currentDiscount = discount.value;
      }

      // Discount cannot exceed original price
      currentDiscount = Math.min(currentDiscount, originalPrice);

      if (currentDiscount > maxDiscountAmount) {
        maxDiscountAmount = currentDiscount;
        appliedTitle = discount.title;
      }
    }

    const finalPrice = Math.max(0, originalPrice - maxDiscountAmount);
    return {
      finalPrice: Math.round(finalPrice * 100) / 100,
      discountAmount: Math.round(maxDiscountAmount * 100) / 100,
      discountTitle: appliedTitle,
    };
  }
}
