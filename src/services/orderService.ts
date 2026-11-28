import mongoose from 'mongoose';
import { Order, IOrder, OrderStatus, IOrderItem, DeliveryMethod, PaymentMethod } from '../models/Order';
import { Product } from '../models/Product';
import { InventoryService } from './inventoryService';
import { DiscountService } from './discountService';

export interface CreateOrderInput {
  customerId: mongoose.Types.ObjectId;
  branchId: mongoose.Types.ObjectId;
  customerName: string;
  phone: string;
  city: string;
  address: string;
  comment?: string;
  deliveryMethod?: DeliveryMethod;
  paymentMethod?: PaymentMethod;
  items: {
    productId: string;
    color: string;
    size: string;
    quantity: number;
  }[];
}

export class OrderService {
  /**
   * Generate sequential or timestamped unique orderNumber e.g. STY-2026-0001
   */
  static async generateOrderNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const count = await Order.countDocuments();
    const sequence = (count + 1).toString().padStart(5, '0');
    return `STY-${year}-${sequence}`;
  }

  /**
   * Create an order with server-verified prices and atomic stock reservation
   */
  static async createOrder(input: CreateOrderInput): Promise<IOrder> {
    if (!input.items || input.items.length === 0) {
      throw new Error('Order must contain at least one item.');
    }

    const productIds = input.items.map((i) => new mongoose.Types.ObjectId(i.productId));
    const products = await Product.find({ _id: { $in: productIds }, isActive: true });

    if (products.length !== input.items.length) {
      throw new Error('One or more selected products are invalid or inactive.');
    }

    const productMap = new Map<string, (typeof products)[0]>();
    for (const p of products) {
      productMap.set(p._id.toString(), p);
    }

    // Retrieve active discounts
    const activeDiscounts = await DiscountService.getActiveDiscountsForProducts(productIds);

    const orderItems: IOrderItem[] = [];
    let subtotal = 0;
    let totalDiscountAmount = 0;

    for (const item of input.items) {
      const product = productMap.get(item.productId);
      if (!product) {
        throw new Error(`Product not found: ${item.productId}`);
      }

      // Check variant existence
      const variantMatch = product.variants.find(
        (v) =>
          v.color.toLowerCase() === item.color.toLowerCase() &&
          v.size.toLowerCase() === item.size.toLowerCase()
      );

      if (!variantMatch) {
        throw new Error(
          `Invalid variant for ${product.name}: Color '${item.color}', Size '${item.size}' not available.`
        );
      }

      // Price calculation (always from DB, never from client)
      const basePrice = product.discountPrice ?? product.price;
      const { finalPrice, discountAmount } = DiscountService.calculateDiscountForProduct(
        basePrice,
        activeDiscounts,
        product._id.toString()
      );

      const priceSnapshot = finalPrice;
      const itemSubtotal = basePrice * item.quantity;
      const itemDiscount = discountAmount * item.quantity;

      subtotal += itemSubtotal;
      totalDiscountAmount += itemDiscount;

      orderItems.push({
        productId: product._id as mongoose.Types.ObjectId,
        productName: product.name,
        image: product.images[0] || '',
        color: item.color,
        size: item.size,
        quantity: item.quantity,
        priceSnapshot,
      });
    }

    const deliveryMethod = input.deliveryMethod || 'courier';
    const deliveryPrice = deliveryMethod === 'pickup' ? 0 : 30000; // Flat courier fee 30,000 UZS
    const totalPrice = Math.max(0, subtotal - totalDiscountAmount + deliveryPrice);

    // Atomic Stock Reservation
    await InventoryService.reserveOrderStock(
      orderItems.map((i) => ({
        productId: i.productId.toString(),
        branchId: input.branchId.toString(),
        color: i.color,
        size: i.size,
        quantity: i.quantity,
      })),
      input.customerId
    );

    const orderNumber = await this.generateOrderNumber();

    const order = await Order.create({
      orderNumber,
      customerId: input.customerId,
      branchId: input.branchId,
      items: orderItems,
      subtotal,
      discountAmount: totalDiscountAmount,
      deliveryPrice,
      totalPrice,
      deliveryMethod,
      customerName: input.customerName,
      phone: input.phone,
      city: input.city,
      address: input.address,
      comment: input.comment,
      paymentMethod: input.paymentMethod || 'cash',
      paymentStatus: 'unpaid',
      orderStatus: 'pending',
      statusHistory: [
        {
          status: 'pending',
          timestamp: new Date(),
          note: 'Order placed, inventory reserved.',
        },
      ],
    });

    return order;
  }

  /**
   * Transition order status and coordinate inventory state
   */
  static async updateOrderStatus(
    orderId: string,
    newStatus: OrderStatus,
    note?: string,
    userId?: mongoose.Types.ObjectId
  ): Promise<IOrder> {
    const order = await Order.findById(orderId);
    if (!order) {
      throw new Error('Order not found.');
    }

    const previousStatus = order.orderStatus;
    if (previousStatus === newStatus) {
      return order;
    }

    if (previousStatus === 'cancelled') {
      throw new Error('Cannot update status of an already cancelled order.');
    }

    // Lifecycle triggers
    if (
      previousStatus === 'pending' &&
      ['confirmed', 'processing', 'shipped', 'delivered'].includes(newStatus)
    ) {
      // Deduct from stock and reservedStock
      await InventoryService.confirmOrderStock(order.items, order.branchId, userId);
    } else if (newStatus === 'cancelled') {
      // Release reservation or restore stock
      await InventoryService.cancelOrderStock(order.items, order.branchId, previousStatus, userId);
    }

    // Auto mark paymentStatus if delivered
    if (newStatus === 'delivered' && order.paymentMethod === 'cod') {
      order.paymentStatus = 'paid';
    }

    order.orderStatus = newStatus;
    order.statusHistory.push({
      status: newStatus,
      timestamp: new Date(),
      note: note || `Status changed from ${previousStatus} to ${newStatus}`,
    });

    await order.save();
    return order;
  }
}
