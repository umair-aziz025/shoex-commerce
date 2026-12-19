import type { NextRequest } from "next/server";
import { adminRoute, fail, json } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { canTransitionPayment, ORDER_STATUSES } from "@/lib/pricing";

export const dynamic = "force-dynamic";

/**
 * Updates fulfilment status and/or payment state. Cancelling restores stock
 * exactly once. Payment moves are validated against the stored state so a
 * stale dashboard cannot skip or reverse steps.
 */
export const POST = adminRoute(async (req: NextRequest) => {
  const body = await req.json().catch(() => null);
  const id = String((body as { id?: unknown } | null)?.id ?? "").trim();
  const status = String((body as { status?: unknown } | null)?.status ?? "").trim();
  const paymentStatus = (body as { paymentStatus?: unknown } | null)?.paymentStatus;
  if (!id) return fail("Order reference is required");
  if (!status && paymentStatus === undefined) return fail("Nothing to update");
  if (status && !(ORDER_STATUSES as readonly string[]).includes(status)) return fail("Invalid status");
  if (paymentStatus !== undefined && typeof paymentStatus !== "string") return fail("Invalid payment status");

  const result = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id } });
    if (!order) return { error: "Order not found", status: 404 } as const;

    if (status && status !== order.status) {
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
        // Money captured for a cancelled order must be returned, never left as Paid.
        if (order.paymentStatus === "Paid") {
          await tx.order.update({ where: { id }, data: { status, paymentStatus: "Refunded" } });
          return { ok: true } as const;
        }
      }
      await tx.order.update({ where: { id }, data: { status } });
    }

    if (paymentStatus !== undefined && paymentStatus !== order.paymentStatus) {
      if (!canTransitionPayment(order.paymentStatus, paymentStatus)) {
        return {
          error: `Cannot change payment from ${order.paymentStatus} to ${paymentStatus}.`,
          status: 400,
        } as const;
      }
      await tx.order.update({ where: { id }, data: { paymentStatus } });
    }
    return { ok: true } as const;
  }, { timeout: 30_000, maxWait: 10_000 });

  if (!result.ok) return fail(result.error, result.status);
  return json({ ok: true });
});
