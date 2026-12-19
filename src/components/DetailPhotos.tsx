"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/lib/ui";

/** Large product inspector: slide deck with dots, swipe, pause and pointer zoom. */
export function DetailPhotos({ images, name }: { images: string[]; name: string }) {
  const shots = images.length ? images : [""];
  const [index, setIndex] = useState(0);
  const [magnified, setMagnified] = useState(false);
  const [paused, setPaused] = useState(false);
  const [point, setPoint] = useState("50% 50%");
  const host = useRef<HTMLDivElement>(null);
  const touch = useRef<number | null>(null);
  const last = useRef(performance.now());

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPaused(mq.matches);
    const onChange = () => setPaused(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (paused || magnified || shots.length < 2) return;
    last.current = performance.now();
    const timer = setInterval(() => {
      if (performance.now() - last.current >= 4400) {
        last.current = performance.now();
        setIndex((i) => (i + 1) % shots.length);
      }
    }, 600);
    return () => clearInterval(timer);
  }, [paused, magnified, shots.length]);

  return (
    <div
      className="detail-photos"
      ref={host}
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touch.current === null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        if (Math.abs(dx) > 40) {
          setPaused(true);
          setIndex((i) => (i + (dx > 0 ? -1 : 1) + shots.length) % shots.length);
        }
        touch.current = null;
      }}
    >
      <button
        className={"inspect" + (magnified ? " magnified" : "")}
        aria-label={magnified ? "Show full photo" : "Zoom product photo"}
        aria-pressed={magnified}
        onClick={() => setMagnified((m) => !m)}
        onPointerMove={(e) => {
          if (!magnified) return;
          const r = e.currentTarget.getBoundingClientRect();
          setPoint(`${(100 * (e.clientX - r.left)) / r.width}% ${(100 * (e.clientY - r.top)) / r.height}%`);
        }}
        style={{ ["--point" as string]: point }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="soft-fill" src={shots[index]} alt="" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="shoe-photo" src={shots[index]} alt={name} />
        <span className="logo">
          shoe<b>X</b>
        </span>
        <span className="lens" aria-hidden="true">
          <Icon name="search" />
        </span>
      </button>
      {shots.length > 1 && (
        <div className="photo-steps">
          {shots.map((_, i) => (
            <button
              key={i}
              aria-label={`Photo ${i + 1} of ${shots.length}`}
              aria-pressed={i === index}
              onClick={() => {
                setPaused(true);
                setIndex(i);
              }}
            />
          ))}
          <button aria-label={paused ? "Play photos" : "Pause photos"} onClick={() => setPaused((p) => !p)}>
            {paused ? "▶" : "Ⅱ"}
          </button>
        </div>
      )}
    </div>
  );
}
