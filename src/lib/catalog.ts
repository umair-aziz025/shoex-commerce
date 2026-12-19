import { prisma } from "@/lib/prisma";
import { sellingPrice } from "@/lib/pricing";
import type { ProductView } from "@/lib/types";

const SEED = [
  ["urban-x", "Urban X-01", "Sneakers", "Engineered mesh, sculpted cushioning and a bold orange outsole. Built for the rhythm of everyday movement.", 6490, "/assets/p0.webp", "39,40,41,42,43,44", "Obsidian / Orange"],
  ["court-ivory", "Court 02", "Sneakers", "A clean retro court silhouette with soft-touch ivory panels and a cushioned footbed.", 4990, "/assets/p1.webp", "39,40,41,42,43,44", "Ivory"],
  ["terrain", "Terrain 03", "Boots", "Rugged tread meets a structured upper for confident everyday adventures.", 7490, "/assets/p2.webp", "40,41,42,43,44", "Black"],
  ["drift", "Drift Loafer", "Formal", "A refined sand suede-inspired silhouette for effortless smart casual style.", 5290, "/assets/p3.webp", "39,40,41,42,43,44", "Sand"],
  ["recovery", "Recovery Slide", "Slides", "Sculpted slip-on comfort with a lightweight, textured sole.", 2490, "/assets/p4.webp", "39,40,41,42,43,44", "Black"],
  ["essentials", "Street Essentials", "Accessories", "Ribbed crew socks and replacement laces to complete your rotation.", 890, "/assets/p5.webp", "One size", "White / Black"],
] as const;

/** Seeds the demo catalogue once, mirroring the original Worker's first-request seed. */
export async function ensureSeed(): Promise<void> {
  const seeded = await prisma.meta.findUnique({ where: { key: "seed" } });
  if (seeded) return;

  await prisma.$transaction(
    async (tx) => {
    for (const [id, name, category, description, price, image, sizes, color] of SEED) {
      const gallery = [image, image.replace(".webp", "-0.webp"), image.replace(".webp", "-1.webp")];
      await tx.product.upsert({
        where: { id },
        create: {
          id,
          name,
          category,
          description,
          price,
          image,
          gallery: JSON.stringify(gallery),
          discount: id === "court-ivory" ? 40 : 0,
        },
        update: {},
      });
      for (const size of sizes.split(",")) {
        await tx.variant.upsert({
          where: { productId_size_color: { productId: id, size, color } },
          create: { id: `${id}-${size}`, productId: id, size, color, stock: 8 },
          update: {},
        });
      }
    }
    await tx.meta.upsert({ where: { key: "seed" }, create: { key: "seed", value: "1" }, update: {} });
    // Featured homepage coupon, valid through 2026 in Pakistan.
    await tx.coupon.upsert({
      where: { code: "SHOEX10" },
      create: {
        code: "SHOEX10",
        percent: 10,
        featured: true,
        expiresAt: Math.floor(Date.parse("2026-12-31T19:00:00Z") / 1000),
      },
      update: {},
    });
    },
    // Remote Postgres round trips make the default 5s interactive budget too tight.
    { timeout: 30_000, maxWait: 10_000 },
  );
}

type ProductRow = Awaited<ReturnType<typeof prisma.product.findMany>>[number] & {
  variants: { id: string; productId: string; size: string; color: string; stock: number }[];
};

export function toProductView(row: ProductRow): ProductView {
  const images: string[] = JSON.parse(row.gallery || "[]");
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    description: row.description,
    price: sellingPrice(row.price, row.discount),
    listPrice: row.price,
    discount: row.discount,
    image: row.image,
    images: images.length ? images : [row.image],
    active: row.active,
    created: row.created.toISOString(),
    variants: row.variants.map((v) => ({
      id: v.id,
      productId: v.productId,
      size: v.size,
      color: v.color,
      stock: v.stock,
    })),
  };
}

export async function listProducts(admin = false): Promise<ProductView[]> {
  const rows = await prisma.product.findMany({
    where: admin ? undefined : { active: true },
    include: { variants: { orderBy: [{ size: "asc" }, { color: "asc" }] } },
    orderBy: [{ created: "desc" }, { id: "asc" }],
  });
  return rows
    .map(toProductView)
    .sort((a, b) => Number(b.discount > 0) - Number(a.discount > 0) || b.discount - a.discount);
}
