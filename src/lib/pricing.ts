// Shared pricing rules. The server always recalculates from stored variants.
export const CATEGORIES = [
  "Sneakers",
  "Boots",
  "Formal",
  "Slides",
  "Accessories",
] as const;

export const ORDER_STATUSES = [
  "Placed",
  "Confirmed",
  "Packed",
  "Shipped",
  "Out for delivery",
  "Delivered",
  "Cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const FREE_DELIVERY_AT = 8000;
export const DELIVERY_FEE = 250;
export const LOW_STOCK_LIMIT = 3;
export const MAX_BAG_LINES = 40;
export const MAX_QTY_PER_VARIANT = 20;

export function sellingPrice(price: number, discount: number): number {
  return Math.max(1, Math.round((price * (100 - discount)) / 100));
}

export function couponSavings(subtotal: number, percent: number): number {
  return Math.min(subtotal - 1, Math.round((subtotal * percent) / 100));
}

export function deliveryFor(subtotal: number): number {
  return subtotal >= FREE_DELIVERY_AT ? 0 : DELIVERY_FEE;
}

export function isOpenOrder(status: string): boolean {
  return status !== "Cancelled" && status !== "Delivered";
}
