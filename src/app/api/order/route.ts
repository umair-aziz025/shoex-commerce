import type { NextRequest } from "next/server";
import { fail, json, userRoute } from "@/lib/api";
import { BagError, placeOrder } from "@/lib/orders";

export const dynamic = "force-dynamic";

export const POST = userRoute(async (req: NextRequest, user) => {
  const body = await req.json().catch(() => null);
  if (!body || !Array.isArray(body.items)) return fail("Check your bag.");
  try {
    return json(await placeOrder(body, user.id));
  } catch (error) {
    if (error instanceof BagError) return fail(error.message, error.status);
    throw error;
  }
});
