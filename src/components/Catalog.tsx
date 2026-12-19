"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CATS, Icon, money } from "@/lib/ui";
import { useStore } from "@/components/StoreProvider";
import { PhotoDeck } from "@/components/PhotoDeck";
import type { ProductView } from "@/lib/types";

export type CatalogMode = "all" | "saved" | "sale";

/** Collection grid. Filters are owned by the page so header/dock/hero can drive them. */
export function Catalog({
  catalog,
  mode,
  category,
  query,
  onCategory,
  onQuery,
  onReset,
  onOpen,
  heading,
}: {
  catalog: ProductView[];
  mode: CatalogMode;
  category: string;
  query: string;
  onCategory: (name: string) => void;
  onQuery: (text: string) => void;
  onReset: () => void;
  onOpen: (id: string) => void;
  heading: string;
}) {
  const { saved, setSaved, toast } = useStore();
  const [size, setSize] = useState("");
  const [sort, setSort] = useState("");
  const [saleOnly, setSaleOnly] = useState(false);
  const [inStock, setInStock] = useState(false);
  const search = useRef<HTMLInputElement>(null);

  // Exposed through the id so the dock's Search entry can focus the field.
  useSearchFocus(search);

  const sizes = useMemo(
    () =>
      [...new Set(catalog.flatMap((p) => p.variants.map((v) => v.size)))].sort((a, b) =>
        a.localeCompare(b, "en", { numeric: true }),
      ),
    [catalog],
  );

  const filtered = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const list = catalog.filter(
      (p) =>
        (category === "All" || category === p.category) &&
        (mode !== "saved" || saved.includes(p.id)) &&
        (!(saleOnly || mode === "sale") || p.discount > 0) &&
        p.variants.some(
          (v) =>
            (!size || size === v.size) &&
            (!(inStock || size) || v.stock > 0) &&
            words.every((term) =>
              [p.name, p.category, p.description, v.color, v.size].join(" ").toLowerCase().includes(term),
            ),
        ),
    );
    if (sort) {
      list.sort((a, b) =>
        sort === "sale" ? b.discount - a.discount : sort === "high" ? b.price - a.price : a.price - b.price,
      );
    }
    return list;
  }, [catalog, category, query, size, sort, saleOnly, inStock, mode, saved]);

  const reset = () => {
    setSize("");
    setSort("");
    setSaleOnly(false);
    setInStock(false);
    onReset();
  };

  const toggleSave = (id: string) => {
    const next = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id];
    setSaved(() => next);
    toast(next.includes(id) ? "Saved to your collection" : "Removed from saved");
  };

  return (
    <section className="section" id="shop">
      <div className="section-top">
        <div>
          <div className="upper">shoeX / Collection</div>
          <h2 id="shopTitle" dangerouslySetInnerHTML={{ __html: heading }} />
        </div>
        <p>Demo collection · No real payments</p>
      </div>
      <div className="filters" id="filters">
        <div className="find-pair">
          <Icon name="search" />
          <input
            ref={search}
            id="search"
            type="search"
            aria-label="Search products"
            placeholder="Search by name, colour or style"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
          />
        </div>
        <div className="types">
          {CATS.map((n) => (
            <button key={n} aria-pressed={category === n} onClick={() => onCategory(n)}>
              {n}
            </button>
          ))}
        </div>
        <div className="refine">
          <button className="deals" aria-pressed={saleOnly} onClick={() => setSaleOnly((s) => !s)}>
            Sale
          </button>
          <button aria-pressed={inStock} onClick={() => setInStock((s) => !s)}>
            In stock
          </button>
          <select aria-label="Size" value={size} onChange={(e) => setSize(e.target.value)}>
            <option value="">All sizes</option>
            {sizes.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          <select aria-label="Sort products" value={sort} onChange={(e) => setSort(e.target.value)}>
            {[["", "Newest"], ["low", "Price ↑"], ["high", "Price ↓"], ["sale", "Biggest discount"]].map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <button onClick={reset}>Reset</button>
          <span id="matches" role="status">
            {filtered.length} result{filtered.length === 1 ? "" : "s"}
          </span>
        </div>
      </div>
      <div id="products" className="products">
        {filtered.map((p, i) => {
          const liked = saved.includes(p.id);
          const available = p.variants.some((v) => v.stock);
          return (
            <article key={p.id} className="pick" style={{ ["--delay" as string]: `${Math.min(i, 6) * 45}ms` }}>
              <div className="photo-deck">
                <PhotoDeck images={p.images} slot={i % 6} onOpen={() => onOpen(p.id)} label={`View ${p.name}`} />
                <span className={"pick-label " + (p.discount ? "" : "demo-tag")}>
                  {p.discount ? `${p.discount}% OFF` : "Demo"}
                </span>
                <button
                  className="wish"
                  aria-label={`Save ${p.name}`}
                  aria-pressed={liked}
                  onClick={() => toggleSave(p.id)}
                >
                  <Icon name="heart" />
                </button>
              </div>
              <div className="pick-body">
                <div className="pick-meta">
                  {p.category} · {p.variants[0]?.color}
                </div>
                <h3>{p.name}</h3>
                <strong>
                  {money(p.price)} {p.discount ? <del>{money(p.listPrice)}</del> : null}
                </strong>
                <button className="pick-buy" onClick={() => onOpen(p.id)}>
                  {available ? "Choose options" : "Sold out"} <span>↗</span>
                </button>
              </div>
            </article>
          );
        })}
        {!filtered.length && (
          <div className="no-picks">
            No matching products. <button onClick={reset}>Clear filters</button>
          </div>
        )}
      </div>
    </section>
  );
}

function useSearchFocus(ref: React.RefObject<HTMLInputElement | null>) {
  // Focus requests arrive as a custom event so the page stays decoupled from the grid.
  useEffect(() => {
    const focus = () => window.setTimeout(() => ref.current?.focus(), 300);
    window.addEventListener("shoex:focus-search", focus);
    return () => window.removeEventListener("shoex:focus-search", focus);
  }, [ref]);
}
