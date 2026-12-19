import type { NextRequest } from "next/server";
import { adminRoute, fail, json } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { ORDER_STATUSES } from "@/lib/pricing";

export const dynamic = "force-dynamic";

/** Updates fulfilment status. Cancelling restores stock exactly once. */
export const POST = adminRoute(async (req: NextRequest) => {
  const body = await req.json().catch(() => null);
  const id = String((body as { id?: unknown } | null)?.id ?? "").trim();
  const status = String((body as { status?: unknown } | null)?.status ?? "").trim();
  if (!(ORDER_STATUSES as readonly string[]).includes(status)) return fail("Invalid status");

  const result = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id } });
    if (!order) return { error: "Order not found", status: 404 } as const;
    if (order.status === "Cancelled" || order.status === "Delivered") {
      return { error: "This order is finalized.", status: 400 } as const;
    }
    if (status === "Cancelled") {
      for (const item of JSON.parse(order.items) as { variant: string; qty: number }[]) {
        await tx.variant.updateMany({
          where: { id: item.variant },
          data: { stock: { increment: item.qty } },
        });
      }
    }
    await tx.order.update({ where: { id }, data: { status } });
    return { ok: true } as const;
  }, { timeout: 30_000, maxWait: 10_000 });

  if (!result.ok) return fail(result.error, result.status);
  return json({ ok: true });
});
