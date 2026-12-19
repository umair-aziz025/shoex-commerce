import { adminRoute, json } from "@/lib/api";
import { listProducts } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export const GET = adminRoute(async () => json(await listProducts(true)));
