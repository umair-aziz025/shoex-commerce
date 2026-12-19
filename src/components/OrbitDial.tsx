"use client";

import { useEffect, useRef, useState } from "react";

export const COLLECTIONS: [string, string][] = [
  ["Sneakers", "drop0-sm"],
  ["Boots", "drop2-sm"],
  ["Formal", "p3"],
  ["Slides", "p4"],
  ["Classics", "drop1-sm"],
];

export function OrbitDial({
  selected,
  onSelect,
  stopped,
  onToggleStop,
}: {
  selected: string;
  onSelect: (name: string) => void;
  stopped: boolean;
  onToggleStop: () => void;
}) {
  const wheel = useRef<HTMLDivElement>(null);
  const [angle, setAngle] = useState(0);
  const [hover, setHover] = useState(false);
  const [visible, setVisible] = useState(true);
  const [reduce, setReduce] = useState(false);
  const target = useRef<number | null>(null);
  const hold = useRef(0);
  const drag = useRef<{
    x: number;
    y: number;
    start: number;
    id: number;
    moved: boolean;
    cx: number;
    cy: number;
    width: number;
    circular: boolean;
    bearing: number;
  } | null>(null);
  const angleRef = useRef(0);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduce(mq.matches);
    const onChange = () => setReduce(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!wheel.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(wheel.current);
    return () => observer.disconnect();
  }, []);

  // Continuous rotor: spins slowly, eases toward a selection, pauses on hover/focus.
  useEffect(() => {
    if (!visible || drag.current) return;
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      const dt = Math.min(now - last, 50);
      last = now;
      let next = angleRef.current;
      if (target.current !== null) {
        next += (target.current - next) * (1 - Math.exp(-dt / 125));
        if (Math.abs(target.current - next) < 0.1) {
          next = target.current;
          target.current = null;
        }
      } else if (!reduce && !hover && !stopped && !wheel.current?.matches(":focus-within:has(:focus-visible)")) {
        if (now > hold.current) next += dt * 0.009;
      } else if (!reduce && !hover && !stopped && target.current === null && now <= hold.current) {
        // waiting out the hold window
      } else if (reduce) {
        next = angleRef.current;
      }
      angleRef.current = next;
      setAngle(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [visible, hover, reduce, stopped]);

  useEffect(() => {
    const i = Math.max(0, COLLECTIONS.findIndex(([name]) => name === selected));
    const from = angleRef.current;
    const delta = (((-72 * i - from) % 360) + 540) % 360 - 180;
    hold.current = performance.now() + 2200;
    if (reduce) {
      angleRef.current = from + delta;
      setAngle(from + delta);
      target.current = null;
    } else target.current = from + delta;
  }, [selected, reduce]);

  const file = COLLECTIONS.find(([name]) => name === selected)?.[1] ?? "drop0-sm";

  return (
    <div
      className={"orbit" + (stopped ? " stopped" : "")}
      id="orbit"
      ref={wheel}
      style={{ ["--turn" as string]: angle + "deg" }}
      onPointerOver={(e) => {
        if (e.pointerType === "mouse") setHover(!!(e.target as HTMLElement).closest(".spoke"));
      }}
      onPointerLeave={() => setHover(false)}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0 || (e.target as HTMLElement).closest(".dial-nav")) return;
        const box = wheel.current!.getBoundingClientRect();
        const cx = box.left + box.width / 2;
        const cy = box.top + box.height / 2;
        drag.current = {
          x: e.clientX,
          y: e.clientY,
          start: angleRef.current,
          id: e.pointerId,
          moved: false,
          cx,
          cy,
          width: box.width,
          circular: Math.hypot(e.clientX - cx, e.clientY - cy) > box.width * 0.29,
          bearing: Math.atan2(e.clientY - cy, e.clientX - cx),
        };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || e.pointerId !== d.id) return;
        const dx = e.clientX - d.x;
        const dy = e.clientY - d.y;
        if (!d.moved && Math.hypot(dx, dy) < 8) return;
        if (!d.moved) {
          wheel.current!.setPointerCapture(e.pointerId);
          d.moved = true;
          target.current = null;
        }
        if (d.circular) {
          const bearing = Math.atan2(e.clientY - d.cy, e.clientX - d.cx);
          angleRef.current += ((((bearing - d.bearing) * 180) / Math.PI + 540) % 360) - 180;
          d.bearing = bearing;
        } else {
          angleRef.current = d.start + (dx * 220) / d.width;
        }
        setAngle(angleRef.current);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <div className="rotor" style={{ transform: `rotate(${angle}deg)` }}>
        {COLLECTIONS.map(([name, assetFile], i) => {
          const a = ((i * 72 - 90) * Math.PI) / 180;
          return (
            <div
              key={name}
              className="spoke"
              style={{ left: `${50 + 40 * Math.cos(a)}%`, top: `${50 + 40 * Math.sin(a)}%` }}
            >
              <button
                aria-label={name}
                aria-pressed={name === selected}
                onClick={() => onSelect(name)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className={assetFile.startsWith("p") ? "studio-shot" : ""} src={`/assets/${assetFile}.webp`} alt="" />
              </button>
            </div>
          );
        })}
      </div>
      <div className="hub">
        <div className="preview-pair">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={file.startsWith("p") ? "studio-shot" : ""} src={`/assets/${file}.webp`} alt="" />
        </div>
        <div className="dial-nav">
          <button aria-label="Previous collection" onClick={() => step(-1)}>
            ‹
          </button>
          <strong aria-live="polite">{selected}</strong>
          <button aria-label="Next collection" onClick={() => step(1)}>
            ›
          </button>
        </div>
      </div>
    </div>
  );

  function step(delta: number) {
    const i = COLLECTIONS.findIndex(([name]) => name === selected);
    onSelect(COLLECTIONS[(i + delta + 5) % 5][0]);
  }

  function release(e: React.PointerEvent) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const moved = d.moved;
    drag.current = null;
    if (moved) {
      const i = ((Math.round(-angleRef.current / 72) % 5) + 5) % 5;
      onSelect(COLLECTIONS[i][0]);
    }
  }
}
