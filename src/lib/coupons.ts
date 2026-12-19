import { z } from "zod";
import { prisma } from "@/lib/prisma";

export const couponInputSchema = z
  .object({
    id: z.string().optional(),
    revision: z.number().int().optional(),
    code: z.string(),
    percent: z.number().int(),
    minimum: z.number().int(),
    customer_limit: z.number().int(),
    expiry: z.string().nullable(),
    active: z.boolean(),
    featured: z.boolean().optional(),
  })
  .passthrough();

export type CouponInput = z.infer<typeof couponInputSchema>;

const valid = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max;

/** Parses an expiry date (Pakistan calendar day) into an exclusive unix timestamp. */
function parseExpiry(expiry: string | null): bigint | null {
  if (expiry === null) return null;
  if (!/^\d{4}-\d\d-\d\d$/.test(expiry)) throw new Error("Invalid expiry date.");
  const day = Date.parse(expiry + "T00:00:00Z");
  if (!Number.isFinite(day) || new Date(day).toISOString().slice(0, 10) !== expiry) {
    throw new Error("Invalid expiry date.");
  }
  // Exclusive midnight after the chosen Pakistan calendar day (UTC+5).
  return BigInt(day / 1000 + 19 * 3600);
}

export function formatExpiry(expiresAt: bigint | number | null): string | null {
  if (expiresAt == null) return null;
  return new Date((Number(expiresAt) - 1) * 1000).toLocaleDateString("sv-SE", { timeZone: "Asia/Karachi" });
}

export async function listCoupons() {
  const coupons = await prisma.coupon.findMany({ orderBy: { code: "asc" } });
  const uses = await prisma.order.groupBy({
    by: ["couponId"],
    where: { status: { not: "Cancelled" } },
    _count: { _all: true },
  });
  const useMap = new Map(uses.map((u) => [u.couponId ?? "", u._count._all]));
  return coupons.map((c) => ({
    id: c.id,
    code: c.code,
    percent: c.percent,
    active: c.active,
    expires_at: c.expiresAt === null ? null : Number(c.expiresAt),
    minimum: c.minimum,
    customer_limit: c.customerLimit,
    revision: c.revision,
    featured: c.featured,
    uses: useMap.get(c.id) ?? 0,
  }));
}

export async function saveCoupon(input: unknown): Promise<{ id: string }> {
  const parsed = couponInputSchema.safeParse(input);
  if (!parsed.success) throw new Error("Invalid coupon details.");
  const b = parsed.data;

  const edit = b.id !== undefined;
  if (edit && (!b.id || !Number.isSafeInteger(b.revision))) {
    throw new Error("Invalid coupon ID or revision.");
  }
  if (!/^[a-z0-9_-]{3,32}$/i.test(b.code.trim())) {
    throw new Error("Use 3–32 letters, digits, hyphens or underscores.");
  }
  const code = b.code.trim().toUpperCase();
  if (
    !valid(b.percent, 1, 99) ||
    !valid(b.minimum, 0, 1_000_000_000) ||
    !valid(b.customer_limit, 0, 1_000_000)
  ) {
    throw new Error("Check the percentage, minimum and customer limit.");
  }
  const expiresAt = parseExpiry(b.expiry);

  try {
    if (edit) {
      const result = await prisma.coupon.updateMany({
        where: { id: b.id, revision: b.revision },
        data: {
          code,
          percent: b.percent,
          active: b.active,
          expiresAt,
          minimum: b.minimum,
          customerLimit: b.customer_limit,
          featured: !!b.featured,
          revision: { increment: 1 },
        },
      });
      if (!result.count) throw new CouponConflict();
      return { id: b.id! };
    }
    const created = await prisma.coupon.create({
      data: {
        code,
        percent: b.percent,
        active: b.active,
        expiresAt,
        minimum: b.minimum,
        customerLimit: b.customer_limit,
        featured: !!b.featured,
      },
    });
    return { id: created.id };
  } catch (error) {
    if (error instanceof CouponConflict) throw error;
    if (isUniqueViolation(error)) throw new CouponConflict("That coupon code already exists.");
    throw error;
  }
}

export async function removeCoupon(input: unknown): Promise<void> {
  const parsed = z.object({ id: z.string().min(1), revision: z.number().int() }).safeParse(input);
  if (!parsed.success) throw new Error("Select a coupon.");
  const { id, revision } = parsed.data;
  const result = await prisma.coupon.deleteMany({ where: { id, revision } });
  if (!result.count) throw new CouponConflict();
}

export class CouponConflict extends Error {
  constructor(message = "Coupon changed or removed. Refresh the dashboard.") {
    super(message);
  }
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: string }).code === "P2002";
}
