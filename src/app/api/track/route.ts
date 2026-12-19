import type { NextRequest } from "next/server";
import { fail, json, userRoute } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { mapOrder } from "@/lib/orders";

export const dynamic = "force-dynamic";

export const GET = userRoute(async (req: NextRequest, user) => {
  const id = String(req.nextUrl.searchParams.get("id") ?? "").trim().slice(0, 200).toUpperCase();
  const order = await prisma.order.findFirst({ where: { id, userId: user.id } });
  return order ? json(mapOrder(order)) : fail("No matching order found.", 404);
});
