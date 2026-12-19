import type { NextRequest } from "next/server";
import { adminRoute, fail, json } from "@/lib/api";
import { CouponConflict, listCoupons, removeCoupon, saveCoupon } from "@/lib/coupons";

export const dynamic = "force-dynamic";

export const GET = adminRoute(async () => json(await listCoupons()));

export const POST = adminRoute(async (req: NextRequest) => {
  const body = await req.json().catch(() => null);
  try {
    return json(await saveCoupon(body));
  } catch (error) {
    if (error instanceof CouponConflict) return fail(error.message, 409);
    if (error instanceof Error) return fail(error.message);
    throw error;
  }
});

export const DELETE = adminRoute(async (req: NextRequest) => {
  const body = await req.json().catch(() => null);
  try {
    await removeCoupon(body ?? {});
    return json({ ok: true });
  } catch (error) {
    if (error instanceof CouponConflict) return fail(error.message, 409);
    if (error instanceof Error) return fail(error.message);
    throw error;
  }
});
