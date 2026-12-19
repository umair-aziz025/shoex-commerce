import type { NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { adminRoute, fail, json } from "@/lib/api";

export const dynamic = "force-dynamic";

/**
 * Accepts a WebP image (max 2 MB, exported by the photo editor).
 * Uploads to Cloudinary when configured; otherwise stores it in public/uploads for local dev.
 */
export const POST = adminRoute(async (req: NextRequest) => {
  const bytes = await req.arrayBuffer();
  if (bytes.byteLength > 2e6 || bytes.byteLength < 16 || req.headers.get("content-type") !== "image/webp") {
    return fail("Upload a WebP image under 2 MB.");
  }
  const a = new Uint8Array(bytes);
  const magic = (start: number, end: number) => String.fromCharCode(...a.slice(start, end));
  if (magic(0, 4) !== "RIFF" || magic(8, 12) !== "WEBP") return fail("Invalid WebP image");

  const key = randomUUID() + ".webp";
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  if (cloud && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
    const { v2: cloudinary } = await import("cloudinary");
    cloudinary.config({
      cloud_name: cloud,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
    const result = await new Promise<{ secure_url: string }>((resolve, reject) => {
      cloudinary.uploader
        .upload_stream({ folder: "shoex", public_id: key.replace(".webp", ""), format: "webp" }, (error, uploaded) => {
          if (error || !uploaded) reject(error ?? new Error("Upload failed"));
          else resolve(uploaded as { secure_url: string });
        })
        .end(Buffer.from(bytes));
    });
    return json({ image: result.secure_url });
  }

  // Local development fallback: write into the public folder.
  const dir = path.join(process.cwd(), "public", "uploads");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, key), Buffer.from(bytes));
  return json({ image: "/uploads/" + key });
});
