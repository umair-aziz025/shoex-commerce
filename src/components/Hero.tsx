"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon, money } from "@/lib/ui";
import type { ProductView } from "@/lib/types";

export const HERO_SCENES = [
  { id: "urban-x", title: "URBAN", collection: "Street", name: "Urban X-01", alt: "Ivory mesh runner with graphite overlays and an orange sole" },
  { id: "court-ivory", title: "COURT", collection: "Classic", name: "Court 02", alt: "Sand suede and leather court sneaker" },
  { id: "terrain", title: "TERRAIN", collection: "Terrain", name: "Terrain 03", alt: "Black leather hiking boot with a lug sole" },
];

const DURATION = 6500;

export function Hero({
  catalog,
  promo,
  onChoose,
  onSale,
}: {
  catalog: ProductView[];
  promo?: React.ReactNode;
  onChoose: (id: string) => void;
  onSale: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  const elapsed = useRef(0);
  const visible = useRef(true);
  const hovering = useRef(false);
  const focused = useRef(false);
  const reduced = useRef(false);
  const leaving = useRef<number | null>(null);
  const lastTime = useRef(0);
  const frame = useRef(0);
  const touch = useRef<[number, number] | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    reduced.current = mq.matches;
    setPaused(mq.matches);
    const onChange = () => {
      reduced.current = mq.matches;
      setPaused(mq.matches);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const hero = rootRef.current;
    if (!hero || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        visible.current = entries[0].intersectionRatio >= 0.12;
        setPlaying(visible.current && !paused && !hovering.current && !focused.current);
      },
      { threshold: [0, 0.12] },
    );
    observer.observe(hero);
    return () => observer.disconnect();
  }, [paused]);

  const go = useCallback((next: number, manual = false) => {
    if (next === index) {
      if (manual) {
        elapsed.current = 0;
        setProgress(0);
      }
      return;
    }
    leaving.current = index;
    setIndex(next);
    elapsed.current = 0;
    setProgress(0);
    window.setTimeout(() => {
      leaving.current = null;
    }, 1200);
  }, [index]);

  const canRun = !paused && playing && !hovering.current && !focused.current;

  useEffect(() => {
    if (!canRun || typeof document === "undefined" || document.hidden) return;
    let raf = 0;
    lastTime.current = 0;
    const tick = (t: number) => {
      if (lastTime.current) elapsed.current += Math.min(t - lastTime.current, 250);
      lastTime.current = t;
      setProgress(Math.min(elapsed.current / DURATION, 1));
      if (elapsed.current >= DURATION) {
        elapsed.current = 0;
        setIndex((i) => (i + 1) % HERO_SCENES.length);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [canRun, index]);

  const toggle = () => {
    setPaused((p) => {
      const next = !p;
      if (!next) {
        hovering.current = false;
        focused.current = false;
      }
      return next;
    });
  };

  const slideNum = `0${index + 1} / 03`;
  const current = HERO_SCENES[index];
  const onSaleItems = catalog.filter((p) => p.discount && p.variants.some((v) => v.stock));
  const peak = onSaleItems.length ? Math.max(...onSaleItems.map((p) => p.discount)) : 0;
  const sale = peak ? { peak, every: onSaleItems.every((p) => p.discount === peak) } : null;

  return (
    <section
      ref={rootRef}
      className={"cinematic" + (playing && canRun ? " is-playing" : "")}
      aria-label="Featured footwear"
      aria-roledescription="carousel"
      tabIndex={0}
      onFocus={(e) => {
        focused.current = e.target.matches(":focus-visible");
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) focused.current = false;
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          go((index + (e.key === "ArrowLeft" ? 2 : 1)) % 3, true);
        }
      }}
      onTouchStart={(e) => {
        touch.current = [e.touches[0].clientX, e.touches[0].clientY];
      }}
      onTouchEnd={(e) => {
        if (!touch.current) return;
        const dx = e.changedTouches[0].clientX - touch.current[0];
        const dy = e.changedTouches[0].clientY - touch.current[1];
        if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) {
          go((index + (dx < 0 ? 1 : 2)) % 3, true);
        }
        touch.current = null;
      }}
      style={{ ["--progress" as string]: progress }}
    >
      <div className="studio">
        <div className="dust"></div>
      </div>
      {HERO_SCENES.map((scene, i) => {
        const p = catalog.find((x) => x.id === scene.id);
        const active = i === index;
        const isLeaving = leaving.current === i;
        const available = p?.variants.some((v) => v.stock);
        return (
          <div
            key={scene.id}
            className={"hero-visual" + (active ? " is-current" : "") + (isLeaving ? " is-leaving" : "")}
            data-scene={i}
            aria-hidden={!active}
          >
            <svg className="billboard" viewBox="0 0 1000 220" preserveAspectRatio="none" aria-hidden="true">
              <text transform="translate(12 209) skewX(-10)" textLength="938" lengthAdjust="spacingAndGlyphs">
                {scene.title}
              </text>
            </svg>
            <picture>
              <source media="(max-width:760px)" srcSet={`/assets/drop${i}-sm.webp`} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/assets/drop${i}.webp`} alt={scene.alt} decoding="async" fetchPriority={i ? "auto" : "high"} />
            </picture>
          </div>
        );
      })}
      {HERO_SCENES.map((scene, i) => {
        const p = catalog.find((x) => x.id === scene.id);
        const active = i === index;
        const available = p?.variants.some((v) => v.stock);
        return (
          <div
            key={scene.id}
            className={"scene-copy" + (active ? " is-current" : "")}
            data-copy={i}
            aria-hidden={!active}
            inert={!active}
          >
            <div className="eyebrow">{scene.collection} collection</div>
            <h1>{p?.name ?? scene.name}</h1>
            <p>
              {p ? (
                <>
                  {money(p.price)} {p.discount ? <del>{money(p.listPrice)}</del> : null}
                </>
              ) : (
                "Unavailable"
              )}
            </p>
            <button className="choose" onClick={() => onChoose(scene.id)} disabled={!available}>
              {available ? "Choose size" : "Sold out"}
            </button>
          </div>
        );
      })}
      <div
        className="hero-controls"
        role="group"
        aria-label="Select shoe"
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") hovering.current = true;
        }}
        onPointerLeave={() => {
          hovering.current = false;
        }}
      >
        {HERO_SCENES.map((scene, i) => (
          <button
            key={scene.id}
            type="button"
            className={"hero-tab" + (i === index ? " is-current" : "")}
            aria-pressed={i === index}
            aria-label={`Show ${scene.name}`}
            onClick={() => go(i, true)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt="" src={`/assets/thumb${i}.webp`} />
          </button>
        ))}
      </div>
      <div className="slide-meta">
        <button
          id="heroPause"
          aria-label={paused ? "Play slideshow" : "Pause slideshow"}
          onClick={toggle}
        >
          {paused ? (
            <svg className="icon" viewBox="0 0 24 24">
              <path d="m9 5 11 7-11 7z" />
            </svg>
          ) : (
            <svg className="icon" viewBox="0 0 24 24">
              <path d="M9 5v14M15 5v14" />
            </svg>
          )}
        </button>
        <div className="meter">
          <i style={{ ["--progress" as string]: progress }} />
        </div>
        <span id="slideNum">{slideNum}</span>
      </div>
      <span className="sr-only">{current.name}</span>
      {promo ?? (sale ? (
        <button className="promo" onClick={onSale}>
          <b>{sale.every ? "" : "Up to "}{sale.peak}% off</b>
          <span>Shop sale ↗</span>
        </button>
      ) : (
        <div className="origin">Jhelum, PK</div>
      ))}
    </section>
  );
}

