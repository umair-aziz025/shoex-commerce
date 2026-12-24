import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { BANK_TRANSFER_ENABLED } from "@/lib/bank";
import {
  couponSavings as computeCouponSavings,
  deliveryFor,
  isPaymentMethod,
  MAX_BAG_LINES,
  MAX_QTY_PER_VARIANT,
} from "@/lib/pricing";
import type { CartItem, OrderLine, OrderView, QuoteView } from "@/lib/types";

export class BagError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export type PricedBag = {
  lines: OrderLine[];
  subtotal: number;
};

/** Prisma/driver errors that mean the transaction lost a race and can be retried. */
function isRetryableConflict(error: unknown) {
  const code = (error as { code?: string } | null)?.code;
  return code === "P2034" || code === "P2028" || code === "40001" || code === "40P01";
}

/** Validates the bag and re-prices it from stored variants (never trusts client prices). */
export async function priceBag(items: CartItem[]): Promise<PricedBag> {
  if (!Array.isArray(items) || !items.length || items.length > MAX_BAG_LINES) {
    throw new BagError("Check your bag.");
  }
  const grouped = new Map<string, number>();
  for (const item of items) {
    if (typeof item?.variant !== "string" || !item.variant) {
      throw new BagError("Invalid item.");
    }
    const qty = item.qty;
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY_PER_VARIANT) {
      throw new BagError("Invalid quantity");
    }
    grouped.set(item.variant, (grouped.get(item.variant) ?? 0) + qty);
  }

  const variants = await prisma.variant.findMany({
    where: { id: { in: [...grouped.keys()] } },
    include: { product: true },
  });

  const lines: OrderLine[] = [];
  let subtotal = 0;
  for (const [id, qty] of grouped) {
    const v = variants.find((x) => x.id === id);
    if (!v || !v.product.active || v.stock < qty || qty > MAX_QTY_PER_VARIANT) {
      throw new BagError("A selected variant is unavailable. Refresh your bag.", 409);
    }
    const price = Math.max(1, Math.round((v.product.price * (100 - v.product.discount)) / 100));
    lines.push({
      variant: id,
      name: v.product.name,
      size: v.size,
      color: v.color,
      qty,
      price,
      listPrice: v.product.price,
      discount: v.product.discount,
      image: v.product.image,
    });
    subtotal += price * qty;
  }
  return { lines, subtotal };
}

export type CouponTerms = {
  id: string;
  code: string;
  percent: number;
  minimum: number;
  customerLimit: number;
  revision: number;
};

async function resolveCoupon(raw: unknown, subtotal: number, userId: string): Promise<CouponTerms | null> {
  if (raw === undefined) return null;
  if (typeof raw !== "string" || raw.length > 64 || !/^([a-zA-Z0-9_-]{3,32})?$/.test(raw.trim()) || (raw && !raw.trim())) {
    throw new BagError("Enter a valid coupon code.");
  }
  const code = raw.trim().toUpperCase();
  if (!code) return null;

  const offer = await prisma.coupon.findFirst({
    where: { code, active: true, OR: [{ expiresAt: null }, { expiresAt: { gt: BigInt(Math.floor(Date.now() / 1000)) } }] },
  });
  if (!offer) throw new BagError("This coupon is invalid or has expired.");
  if (subtotal < offer.minimum) {
    throw new BagError(
      `This coupon requires Rs. ${offer.minimum.toLocaleString("en-US")} after product discounts, before delivery.`,
    );
  }
  if (offer.customerLimit) {
    const used = await prisma.order.count({
      where: { couponId: offer.id, userId, status: { not: "Cancelled" } },
    });
    if (used >= offer.customerLimit) throw new BagError("You have reached the usage limit for this coupon.");
  }
  return {
    id: offer.id,
    code: offer.code,
    percent: offer.percent,
    minimum: offer.minimum,
    customerLimit: offer.customerLimit,
    revision: offer.revision,
  };
}

export type QuoteInput = {
  items: CartItem[];
  coupon?: unknown;
  expectedSubtotal?: number;
};

export async function quoteBag(input: QuoteInput, userId: string): Promise<QuoteView> {
  const { subtotal } = await priceBag(input.items);
  if (input.expectedSubtotal !== undefined && input.expectedSubtotal !== subtotal) {
    throw new BagError("Prices changed. Reload the store and review your bag before ordering.", 409);
  }
  const offer = await resolveCoupon(input.coupon, subtotal, userId);
  const coupon = offer?.code ?? "";
  const coupon_savings = offer ? computeCouponSavings(subtotal, offer.percent) : 0;
  if (offer && !coupon_savings) throw new BagError("This coupon gives no savings on this bag.");
  const delivery = deliveryFor(subtotal);
  return { subtotal, delivery, total: subtotal - coupon_savings + delivery, coupon, coupon_savings };
}

export type PlaceOrderInput = QuoteInput & {
  name?: unknown;
  phone?: unknown;
  city?: unknown;
  address?: unknown;
  paymentMethod?: unknown;
  paymentRef?: unknown;
  expectedTotal?: number;
};

const clean = (v: unknown, n = 200) => String(v ?? "").trim().slice(0, n);

export async function placeOrder(input: PlaceOrderInput, userId: string) {
  const name = clean(input.name);
  const phone = clean(input.phone, 35);
  const city = clean(input.city, 80);
  const address = clean(input.address, 400);
  if (!name || !phone || !city || !address) {
    throw new BagError("Complete delivery details and choose at least one product.");
  }
  // Missing means the default (cash on delivery); anything else must be a known method.
  const paymentMethod =
    input.paymentMethod === undefined || input.paymentMethod === null || input.paymentMethod === ""
      ? "COD"
      : isPaymentMethod(input.paymentMethod)
        ? input.paymentMethod
        : null;
  if (!paymentMethod) throw new BagError("Choose a valid payment method.");
  // A transfer can only be confirmed against a slip number, so it is required there.
  const paymentRef = clean(input.paymentRef, 60);
  if (paymentMethod === "Bank transfer") {
    if (!BANK_TRANSFER_ENABLED) throw new BagError("Bank transfer is currently unavailable. Choose cash on delivery.");
    if (!/^[A-Za-z0-9 .\-/]{4,60}$/.test(paymentRef)) {
      throw new BagError("Enter the transfer reference or transaction ID (4–60 letters, digits or dashes).");
    }
  } else if (paymentRef) {
    throw new BagError("Payment reference applies to bank transfers only.");
  }

  // A stale session can carry a user id that no longer exists in the database.
  const account = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!account) throw new BagError("Your session has expired. Sign in again.", 401);

  const quote = await quoteBag(input, userId);
  if (input.expectedTotal !== undefined && input.expectedTotal !== quote.total) {
    throw new BagError("Total changed. Review your bag and reapply your coupon.", 409);
  }

  const id = "SX-" + randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
  const { lines } = await priceBag(input.items);
  const offer = quote.coupon
    ? await prisma.coupon.findUnique({ where: { code: quote.coupon } })
    : null;

  try {
    await prisma.$transaction(
      async (tx) => {
        // Re-check stock, coupon validity and redemption count inside the transaction.
        for (const line of lines) {
          const updated = await tx.variant.updateMany({
            where: { id: line.variant, stock: { gte: line.qty } },
            data: { stock: { decrement: line.qty } },
          });
          if (!updated.count) throw new Error("STOCK_CHANGED");
        }
        if (offer) {
          const fresh = await tx.coupon.findUnique({ where: { id: offer.id } });
          const now = BigInt(Math.floor(Date.now() / 1000));
          const valid =
            fresh &&
            fresh.active &&
            fresh.revision === offer.revision &&
            (fresh.expiresAt === null || fresh.expiresAt > now);
          if (!valid) throw new Error("COUPON_CHANGED");
          if (fresh.customerLimit) {
            const used = await tx.order.count({
              where: { couponId: fresh.id, userId, status: { not: "Cancelled" } },
            });
            if (used >= fresh.customerLimit) throw new Error("COUPON_CHANGED");
          }
        }
        await tx.order.create({
          data: {
            id,
            user: { connect: { id: userId } },
            name,
            phone,
            city,
            address,
            total: quote.total,
            delivery: quote.delivery,
            paymentMethod,
            paymentRef,
            items: JSON.stringify(lines),
            coupon: quote.coupon,
            couponSavings: quote.coupon_savings,
            couponRef: offer ? { connect: { id: offer.id } } : undefined,
          },
        });
      },
      { isolationLevel: "Serializable", timeout: 30_000, maxWait: 10_000 },
    );
  } catch (error) {
    if (error instanceof BagError) throw error;
    const message = error instanceof Error ? error.message : "";
    if (message === "STOCK_CHANGED") throw new BagError("Stock changed. Refresh your bag.", 409);
    if (message === "COUPON_CHANGED") {
      throw new BagError("Coupon is no longer available. Review your bag and reapply the code.", 409);
    }
    // Serialization failures and write conflicts from concurrent checkouts.
    if (isRetryableConflict(error)) throw new BagError("Bag changed while checking out. Try again.", 409);
    throw error;
  }

  return { id, paymentMethod, paymentRef, ...quote };
}

export function mapOrder(o: {
  id: string;
  userId: string;
  name: string;
  phone: string;
  city: string;
  address: string;
  total: number;
  delivery: number;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  paymentRef: string;
  items: string;
  created: Date;
  coupon: string;
  couponSavings: number;
  couponId: string | null;
}): OrderView {
  return {
    id: o.id,
    userId: o.userId,
    name: o.name,
    phone: o.phone,
    city: o.city,
    address: o.address,
    total: o.total,
    delivery: o.delivery,
    status: o.status,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    paymentRef: o.paymentRef,
    items: JSON.parse(o.items),
    created: o.created.toISOString().replace("T", " ").slice(0, 19),
    coupon: o.coupon,
    couponSavings: o.couponSavings,
    couponId: o.couponId,
  };
}
