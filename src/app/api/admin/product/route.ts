import type { NextRequest } from "next/server";
import { adminRoute, fail, json } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { CATEGORIES } from "@/lib/pricing";

export const dynamic = "force-dynamic";

const clean = (v: unknown, n = 200) => String(v ?? "").trim().slice(0, n);
const IMAGE = /^(\/assets\/[a-z0-9.-]+\.webp|\/uploads\/[a-z0-9.-]+\.webp|https:\/\/res\.cloudinary\.com\/\S+)$/i;

export const POST = adminRoute(async (req: NextRequest) => {
  const b = await req.json().catch(() => null);
  if (!b) return fail("Invalid product details.");

  const id = clean(b.id, 80) || crypto.randomUUID();
  const name = clean(b.name, 120);
  const category = clean(b.category);
  const description = clean(b.description, 2000);
  const price = Number(b.price);
  const image = clean(b.image, 400);

  if (
    !name ||
    !(CATEGORIES as readonly string[]).includes(category) ||
    !description ||
    !Number.isInteger(price) ||
    price < 1 ||
    price > 1_000_000 ||
    !IMAGE.test(image) ||
    !Array.isArray(b.variants) ||
    b.variants.length < 1 ||
    b.variants.length > 100
  ) {
    return fail("Check required product details, image and variants.");
  }

  const images: unknown[] = b.images ?? [image];
  const discount = Number(b.discount ?? 0);
  if (!Number.isInteger(discount) || discount < 0 || discount > 99) {
    return fail("Enter a discount from 0 to 99 percent.");
  }
  if (
    !Array.isArray(images) ||
    !images.length ||
    images.length > 8 ||
    images[0] !== image ||
    images.some((url) => typeof url !== "string" || url.length > 400 || !IMAGE.test(url))
  ) {
    return fail("Choose one to eight valid product images.");
  }

  const variants: { id: string; size: string; color: string; stock: number }[] = [];
  const seen = new Set<string>();
  for (const v of b.variants) {
    const size = clean(v.size, 30);
    const color = clean(v.color, 60);
    const stock = Number(v.stock);
    const key = size + "|" + color;
    if (!size || !color || !Number.isInteger(stock) || stock < 0 || stock > 100_000 || seen.has(key)) {
      return fail("Invalid or duplicate variant.");
    }
    seen.add(key);
    variants.push({ id: `${id}-${encodeURIComponent(size)}-${encodeURIComponent(color)}`, size, color, stock });
  }

  await prisma.$transaction(async (tx) => {
    const old = await tx.variant.findMany({ where: { productId: id } });
    await tx.product.upsert({
      where: { id },
      create: {
        id,
        name,
        category,
        description,
        price,
        image,
        active: !!b.active,
        gallery: JSON.stringify(images),
        discount,
      },
      update: {
        name,
        category,
        description,
        price,
        image,
        active: !!b.active,
        gallery: JSON.stringify(images),
        discount,
      },
    });
    for (const v of old) {
      if (!variants.some((x) => x.size === v.size && x.color === v.color)) {
        await tx.variant.delete({ where: { id: v.id } });
      }
    }
    for (const v of variants) {
      const existing = old.find((x) => x.size === v.size && x.color === v.color);
      await tx.variant.upsert({
        where: { productId_size_color: { productId: id, size: v.size, color: v.color } },
        create: { id: existing?.id ?? v.id, productId: id, size: v.size, color: v.color, stock: v.stock },
        update: { stock: v.stock },
      });
    }
  }, { timeout: 30_000, maxWait: 10_000 });

  return json({ id });
});

export const DELETE = adminRoute(async (req: NextRequest) => {
  const id = clean(req.nextUrl.searchParams.get("id"));
  await prisma.product.delete({ where: { id } });
  return json({ ok: true });
});
