import { currentUser, json } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { ensureSeed } from "@/lib/catalog";
import type { SessionView } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await currentUser();
  await ensureSeed();
  const now = Date.now();
  const offers = await prisma.coupon.findMany({
    where: {
      featured: true,
      active: true,
      OR: [{ expiresAt: null }, { expiresAt: { gt: Math.floor(now / 1000) } }],
    },
    select: { code: true, percent: true, minimum: true, customerLimit: true, expiresAt: true },
    orderBy: [{ expiresAt: "asc" }, { code: "asc" }],
  });
  const body: SessionView = {
    admin: user?.role === "admin",
    signedIn: !!user,
    preview: true,
    offers: offers.map((o) => ({
      code: o.code,
      percent: o.percent,
      minimum: o.minimum,
      customerLimit: o.customerLimit,
      expiresAt: o.expiresAt === null ? null : Number(o.expiresAt),
    })),
    now,
    email: user?.email ?? null,
  };
  return json(body);
}
