import { adminRoute, json } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { mapOrder } from "@/lib/orders";

export const dynamic = "force-dynamic";

export const GET = adminRoute(async () =>
  json((await prisma.order.findMany({ orderBy: { created: "desc" } })).map(mapOrder)),
);
