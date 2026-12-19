"use client";

import { useEffect, useRef, useState } from "react";
import { useModal } from "@/components/ModalProvider";
import { api } from "@/lib/client";
import { CATEGORIES, sellingPrice } from "@/lib/pricing";
import { money } from "@/lib/ui";
import type { ProductView } from "@/lib/types";

type Entry = {
  url: string;
  source?: HTMLImageElement | HTMLCanvasElement;
  pending?: boolean;
  dirty?: boolean;
  zoom: number;
  x: number;
  y: number;
  rotation: number;
  bright: number;
  contrast: number;
};

const defaults = () => ({ zoom: 1, x: 0, y: 0, rotation: 0, bright: 100, contrast: 100 });
const SIZE = 900;
const MAX_PHOTOS = 8;

/** Product editor with an interactive photo cropper (pan, pinch, zoom, rotate, lighting). */
export function ProductEditor({ product }: { product?: ProductView }) {
  const { close } = useModal();
  const [entries, setEntries] = useState<Entry[]>(() =>
    (product?.images ?? []).map((url) => ({ url, ...defaults() })),
  );
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [variants, setVariants] = useState<{ size: string; color: string; stock: number }[]>(
    product?.variants.map((v) => ({ size: v.size, color: v.color, stock: v.stock })) ?? [
      { size: "42", color: "Black", stock: 5 },
    ],
  );
  const [price, setPrice] = useState(String(product?.listPrice ?? ""));
  const [discount, setDiscount] = useState(String(product?.discount ?? 0));
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointers = useRef(new Map<number, { clientX: number; clientY: number }>());
  const fileInput = useRef<HTMLInputElement>(null);

  const current = entries[index];

  // Load the selected photo into an image element the canvas can draw.
  useEffect(() => {
    const item = entries[index];
    if (!item || item.source || item.pending) return;
    const img = new Image();
    img.onload = () => {
      setEntries((list) => list.map((e, i) => (i === index ? { ...e, source: img, pending: false } : e)));
    };
    img.onerror = () => {
      setEntries((list) => list.map((e, i) => (i === index ? { ...e, pending: false } : e)));
      setError("Could not load photo. Replace it or try again.");
    };
    setEntries((list) => list.map((e, i) => (i === index ? { ...e, pending: true } : e)));
    img.src = item.url;
  }, [entries, index]);

  // Redraw whenever the crop parameters change.
  useEffect(() => {
    const cv = canvas.current;
    const item = entries[index];
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#e9e4de";
    ctx.fillRect(0, 0, SIZE, SIZE);
    if (!item?.source) return;
    const src = item.source;
    const w = src.width;
    const h = src.height;
    const scale = (SIZE / Math.min(w, h)) * item.zoom;
    const side = item.rotation % 180;
    const rangeX = Math.max(0, ((side ? h : w) * scale - SIZE) / 2);
    const rangeY = Math.max(0, ((side ? w : h) * scale - SIZE) / 2);
    const x = Math.max(-rangeX, Math.min(item.x, rangeX));
    const y = Math.max(-rangeY, Math.min(item.y, rangeY));
    ctx.save();
    ctx.translate(SIZE / 2 + x, SIZE / 2 + y);
    ctx.rotate((item.rotation * Math.PI) / 180);
    ctx.filter = `brightness(${item.bright}%) contrast(${item.contrast}%)`;
    ctx.drawImage(src, (-w * scale) / 2, (-h * scale) / 2, w * scale, h * scale);
    ctx.restore();
  }, [entries, index]);

  // React delegates onWheel through a passive root listener, so preventDefault()
  // there is ignored. Attach natively to keep the page still while zooming.
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      setEntries((list) =>
        list.map((entry, i) =>
          i === index ? { ...entry, zoom: Math.min(5, Math.max(1, entry.zoom * Math.exp(-e.deltaY * 0.0015))), dirty: true } : entry,
        ),
      );
    };
    cv.addEventListener("wheel", wheel, { passive: false });
    return () => cv.removeEventListener("wheel", wheel);
  }, [index]);

  function change(values: Partial<Entry>) {
    if (loading || !current?.source) return;
    setEntries((list) => list.map((e, i) => (i === index ? { ...e, ...values, dirty: true } : e)));
  }

  function zoom(value: number) {
    change({ zoom: Math.min(5, Math.max(1, value)) });
  }

  async function addFiles(files: File[]) {
    if (files.length + entries.length > MAX_PHOTOS) return setError("Add up to eight photos per product.");
    setLoading(true);
    setError("");
    try {
      const added: Entry[] = [];
      for (const file of files) {
        if (!/^image\/(jpeg|png|webp|avif)$/i.test(file.type) || file.size > 20e6) {
          throw new Error("Choose JPG, PNG, WebP or AVIF up to 20 MB each.");
        }
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.src = url;
        try {
          await img.decode();
          const ratio = Math.min(1, 1800 / Math.max(img.width, img.height));
          const source = document.createElement("canvas");
          source.width = Math.max(1, Math.round(img.width * ratio));
          source.height = Math.max(1, Math.round(img.height * ratio));
          source.getContext("2d")!.drawImage(img, 0, 0, source.width, source.height);
          added.push({ url: source.toDataURL("image/webp", 0.65), source, dirty: true, ...defaults() });
        } finally {
          URL.revokeObjectURL(url);
        }
      }
      setEntries((list) => {
        const next = [...list, ...added];
        setIndex(list.length);
        return next;
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    if (!entries.length) return setError("Add a product photo first.");
    if (!variants.length) return setError("Add at least one variant.");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setLoading(true);
    setError("");
    try {
      const images: string[] = [];
      for (const item of entries) {
        let url = item.url;
        if (item.dirty) {
          const cv = document.createElement("canvas");
          cv.width = SIZE;
          cv.height = SIZE;
          const ctx = cv.getContext("2d")!;
          ctx.fillStyle = "#e9e4de";
          ctx.fillRect(0, 0, SIZE, SIZE);
          if (item.source) {
            const scale = (SIZE / Math.min(item.source.width, item.source.height)) * item.zoom;
            const side = item.rotation % 180;
            const rangeX = Math.max(0, ((side ? item.source.height : item.source.width) * scale - SIZE) / 2);
            const rangeY = Math.max(0, ((side ? item.source.width : item.source.height) * scale - SIZE) / 2);
            const x = Math.max(-rangeX, Math.min(item.x, rangeX));
            const y = Math.max(-rangeY, Math.min(item.y, rangeY));
            ctx.save();
            ctx.translate(SIZE / 2 + x, SIZE / 2 + y);
            ctx.rotate((item.rotation * Math.PI) / 180);
            ctx.filter = `brightness(${item.bright}%) contrast(${item.contrast}%)`;
            ctx.drawImage(item.source, (-item.source.width * scale) / 2, (-item.source.height * scale) / 2, item.source.width * scale, item.source.height * scale);
            ctx.restore();
          }
          const blob = await new Promise<Blob | null>((resolve) => cv.toBlob(resolve, "image/webp", 0.89));
          if (!blob) throw new Error("Could not export this image.");
          const response = await fetch("/api/admin/upload", {
            method: "POST",
            headers: { "content-type": "image/webp" },
            body: blob,
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error);
          url = result.image;
        }
        images.push(url);
      }
      await api("admin/product", {
        ...data,
        id: product?.id,
        price: Number(data.price),
        discount: Number(data.discount),
        active: data.active === "1",
        image: images[0],
        images,
        variants,
      });
      close();
      window.location.reload();
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <div className="editor">
      <h2 style={{ fontSize: "2.9rem" }}>{product ? "Edit product." : "New product."}</h2>
      <form id="productForm" onSubmit={submit} autoComplete="off">
        <div className="edit-layout">
          <div className="photo-editor">
            <div className="image-label">
              <strong>Product photos</strong>
              <span>
                {entries.length} / {MAX_PHOTOS}
              </span>
            </div>
            <label className="uploader">
              ＋ Add photos
              <input
                ref={fileInput}
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/avif"
                disabled={loading || entries.length >= MAX_PHOTOS}
                onChange={(e) => {
                  const files = [...(e.target.files ?? [])];
                  e.target.value = "";
                  addFiles(files);
                }}
              />
            </label>
            <div id="photos">
              {entries.map((entry, i) => (
                <button
                  key={entry.url + i}
                  type="button"
                  aria-pressed={i === index}
                  title={i ? `Photo ${i + 1}` : "Cover photo"}
                  disabled={loading}
                  onClick={() => setIndex(i)}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={entry.url} alt={i ? `Photo ${i + 1}` : "Cover photo"} />
                </button>
              ))}
            </div>
            {current && (
              <>
                <div id="crop">
                  <canvas
                    id="cropCanvas"
                    ref={canvas}
                    width={SIZE}
                    height={SIZE}
                    tabIndex={0}
                    aria-label="Drag to reposition, pinch or scroll to zoom. Use arrow keys to move."
                    onPointerDown={(e) => {
                      if (!current.source || loading) return;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      pointers.current.set(e.pointerId, e);
                    }}
                    onLostPointerCapture={(e) => pointers.current.delete(e.pointerId)}
                    onPointerMove={(e) => {
                      const prev = pointers.current.get(e.pointerId);
                      if (!prev) return;
                      const before = [...pointers.current.values()];
                      pointers.current.set(e.pointerId, e);
                      const distance = (list: { clientX: number; clientY: number }[]) =>
                        list.length < 2 ? 1 : Math.hypot(list[0].clientX - list[1].clientX, list[0].clientY - list[1].clientY);
                      if (pointers.current.size === 2) {
                        return zoom((current.zoom * distance([...pointers.current.values()])) / Math.max(1, distance(before)));
                      }
                      const unit = SIZE / e.currentTarget.clientWidth;
                      const dx = (e.clientX - prev.clientX) * unit;
                      const dy = (e.clientY - prev.clientY) * unit;
                      change({ x: current.x + dx, y: current.y + dy });
                    }}
                    onKeyDown={(e) => {
                      const keys: Record<string, [number, number]> = {
                        ArrowLeft: [-16, 0],
                        ArrowRight: [16, 0],
                        ArrowUp: [0, -16],
                        ArrowDown: [0, 16],
                      };
                      const move = keys[e.key];
                      if (move) {
                        e.preventDefault();
                        change({ x: current.x + move[0], y: current.y + move[1] });
                      }
                    }}
                  />
                  <div className="canvas-actions">
                    <button type="button" aria-label="Zoom out" onClick={() => zoom(current.zoom - 0.2)}>
                      −
                    </button>
                    <span>{Math.round(current.zoom * 100)}%</span>
                    <button type="button" aria-label="Zoom in" onClick={() => zoom(current.zoom + 0.2)}>
                      +
                    </button>
                    <button type="button" aria-label="Rotate 90 degrees" onClick={() => change({ rotation: current.rotation + 90, x: 0, y: 0 })}>
                      ↻
                    </button>
                  </div>
                </div>
                <div id="photoOptions">
                  <p>Drag to move · Pinch or scroll to zoom</p>
                  <div className="image-tools">
                    <button
                      type="button"
                      disabled={!index || loading}
                      onClick={() => {
                        setEntries((list) => {
                          const next = [...list];
                          next.unshift(next.splice(index, 1)[0]);
                          return next;
                        });
                        setIndex(0);
                      }}
                    >
                      Make cover
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEntries((list) => list.map((e, i) => (i === index ? { ...e, ...defaults(), dirty: true } : e)));
                      }}
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      id="removePhoto"
                      disabled={loading}
                      onClick={() => {
                        setEntries((list) => list.filter((_, i) => i !== index));
                        setIndex((i) => Math.max(0, i - 1));
                      }}
                    >
                      Remove
                    </button>
                  </div>
                  <details>
                    <summary>Lighting</summary>
                    <label>
                      Brightness
                      <input type="range" min={60} max={150} value={current.bright} onChange={(e) => change({ bright: Number(e.target.value) })} />
                    </label>
                    <label>
                      Contrast
                      <input type="range" min={60} max={150} value={current.contrast} onChange={(e) => change({ contrast: Number(e.target.value) })} />
                    </label>
                  </details>
                </div>
              </>
            )}
          </div>
          <div>
            <div className="field">
              <label>Product name</label>
              <input name="name" defaultValue={product?.name} required />
            </div>
            <div className="form-grid">
              <div className="field">
                <label>Category</label>
                <select name="category" defaultValue={product?.category ?? "Sneakers"}>
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Price (PKR)</label>
                <input type="number" min={1} name="price" required value={price} onChange={(e) => setPrice(e.target.value)} />
              </div>
            </div>
            <div className="field">
              <label htmlFor="discount">Discount (%)</label>
              <input
                type="number"
                id="discount"
                name="discount"
                min={0}
                max={99}
                step={1}
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
              />
              <output>
                {Number(price) > 0 && Number(discount) >= 0 && Number(discount) < 100
                  ? `Selling price · ${money(sellingPrice(Number(price), Number(discount)))}`
                  : ""}
              </output>
            </div>
            <div className="field">
              <label>Description</label>
              <textarea name="description" defaultValue={product?.description} required />
            </div>
            <div className="field">
              <label>Visibility</label>
              <select name="active" defaultValue={product?.active === false ? "0" : "1"}>
                <option value="1">Published</option>
                <option value="0">Draft</option>
              </select>
            </div>
            <label>Variants &amp; inventory</label>
            <div className="variant-row">
              <small>Size</small>
              <small>Colour</small>
              <small>Stock</small>
            </div>
            <div id="variants">
              {variants.map((v, i) => (
                <div className="variant-row" key={i}>
                  <input
                    className="vsize"
                    aria-label="Size"
                    required
                    value={v.size}
                    onChange={(e) => setVariants((list) => list.map((x, j) => (j === i ? { ...x, size: e.target.value } : x)))}
                  />
                  <input
                    className="vcolor"
                    aria-label="Colour"
                    required
                    value={v.color}
                    onChange={(e) => setVariants((list) => list.map((x, j) => (j === i ? { ...x, color: e.target.value } : x)))}
                  />
                  <input
                    className="vstock"
                    aria-label="Stock"
                    type="number"
                    min={0}
                    required
                    value={v.stock}
                    onChange={(e) => setVariants((list) => list.map((x, j) => (j === i ? { ...x, stock: Number(e.target.value) } : x)))}
                  />
                  <button type="button" className="danger" onClick={() => setVariants((list) => list.filter((_, j) => j !== i))}>
                    ×
                  </button>
                </div>
              ))}
            </div>
            <button type="button" className="chip" onClick={() => setVariants((list) => [...list, { size: "", color: "", stock: 0 }])}>
              + Add variant
            </button>
          </div>
        </div>
        <p className="error" role="alert">
          {error}
        </p>
        <button className="btn full" type="submit" style={{ marginTop: 18 }} disabled={loading}>
          {loading ? "Saving…" : "Save product"}
        </button>
      </form>
    </div>
  );
}
