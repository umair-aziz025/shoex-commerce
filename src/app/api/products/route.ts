import { json } from "@/lib/api";
import { ensureSeed, listProducts } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureSeed();
  return json(await listProducts());
}
