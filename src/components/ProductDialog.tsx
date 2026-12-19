"use client";

import { useState } from "react";
import { Icon, money } from "@/lib/ui";
import { useModal } from "@/components/ModalProvider";
import { useStore } from "@/components/StoreProvider";
import { DetailPhotos } from "@/components/DetailPhotos";
import type { ProductView, VariantView } from "@/lib/types";

/** Product quick view: photo inspector, colour + size selection and add-to-bag. */
export function ProductDialog({ product }: { product: ProductView }) {
  const { close } = useModal();
  const { cart, setCart, saved, setSaved, toast } = useStore();
  const colours = [...new Set(product.variants.map((v) => v.color))];
  const first =
    product.variants.find((v) => v.stock > 0) ?? product.variants[0] ?? null;
  const [colour, setColour] = useState(first?.color ?? colours[0] ?? "");
  const [variant, setVariant] = useState<VariantView | null>(first);



  const liked = saved.includes(product.id);

  const left = variant ? variant.stock - (cart.find((r) => r.variant === variant.id)?.qty ?? 0) : 0;

  function chooseColour(next: string) {
    const previousSize = variant?.size;
    setColour(next);
    const variants = product.variants.filter((v) => v.color === next);
    const pick =
      variants.find((v) => v.size === previousSize && v.stock) ??
      variants.find((v) => v.stock) ??
      variants[0] ??
      null;
    setVariant(pick);
  }

  function addToBag() {
    if (!variant || !variant.stock) return toast("Not available");
    const row = cart.find((x) => x.variant === variant.id);
    if (row && row.qty >= variant.stock) return toast("Stock limit reached");
    setCart((current) =>
      row
        ? current.map((x) => (x.variant === variant.id ? { ...x, qty: x.qty + 1 } : x))
        : [...current, { variant: variant.id, qty: 1 }],
    );
    close();
    toast("Added to your bag");
  }

  function toggleSaved() {
    setSaved((current: string[]) =>
      current.includes(product.id) ? current.filter((x) => x !== product.id) : [...current, product.id],
    );
    toast(liked ? "Removed from saved" : "Saved to your collection");
  }

  return (
    <div className="fitting">
      <DetailPhotos images={product.images} name={product.name} />      <div className="specs">
        <div className="product-kicker">
          {product.category} <span>Demo product</span>
        </div>
        <h2 id="itemTitle">{product.name}</h2>
        <strong className="item-price">
          {money(product.price)} {product.discount ? <del>{money(product.listPrice)}</del> : null}
        </strong>{" "}
        {product.discount ? <span className="sale-mark">{product.discount}% OFF</span> : null}
        <p>{product.description}</p>
        <div className="colour-line">
          Colour <strong>{colour || "—"}</strong>
        </div>
        <div className="tone-options" role="group" aria-label="Colour">
          {colours.length > 1 &&
            colours.map((c) => (
              <button key={c} aria-pressed={c === colour} onClick={() => chooseColour(c)}>
                {c}
              </button>
            ))}
        </div>
        <div className="fit-label">
          <strong>{product.category === "Accessories" ? "Size" : "EU size"}</strong>
          <span id="stockNote" aria-live="polite">
            {left > 0 ? `${left} available` : variant?.stock ? "All in your bag" : "Sold out"}
          </span>
        </div>
        <div className="size-options" role="group" aria-label="Size">
          {product.variants
            .filter((v) => v.color === colour)
            .map((v) => (
              <button
                key={v.id}
                disabled={!v.stock}
                aria-pressed={variant?.id === v.id}
                onClick={() => setVariant(v)}
              >
                {v.size}
              </button>
            ))}
        </div>
        <div className="purchase">
          <button className="bag-action" disabled={left <= 0} onClick={addToBag}>
            <Icon name="bag" />{" "}
            <span>{left > 0 ? "Add to bag" : variant?.stock ? "Stock limit reached" : "Sold out"}</span>
          </button>
          <button
            className="keep"
            aria-pressed={liked}
            aria-label={liked ? "Remove from saved" : "Save for later"}
            title={liked ? "Remove from saved" : "Save for later"}
            onClick={toggleSaved}
          >
            <Icon name="heart" />
          </button>
        </div>
      </div>
    </div>
  );
}
