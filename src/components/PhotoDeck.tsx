"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Product photo deck for catalogue cards: auto-advances, supports manual dots,
 * pause and swipe. Mirrors the original mountPhotos() behaviour (4.4s cadence, 40px swipe).
 */
export function PhotoDeck({
  images,
  slot = 0,
  onOpen,
  label,
  className = "open-pick",
}: {
  images: string[];
  slot?: number;
  onOpen: () => void;
  label: string;
  className?: string;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduce, setReduce] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const shot = useRef<HTMLImageElement>(null);
  const shown = useRef(0);
  const touch = useRef<number | null>(null);
  const last = useRef(performance.now());
  const shots = images.length ? images : [""];
  const shotsRef = useRef(shots);
  shotsRef.current = shots;

  // Mirrors the original: incoming photo slides in 8% while the previous one fades out.
  useEffect(() => {
    const previous = shown.current;
    shown.current = index;
    const img = shot.current;
    if (previous === index || reduce || !img) return;
    const ghost = document.createElement("img");
    ghost.src = shotsRef.current[previous];
    ghost.alt = "";
    ghost.className = "primary-shot outgoing";
    img.before(ghost);
    img.animate(
      [
        { opacity: 0, translate: "8% 0" },
        { opacity: 1, translate: "0 0" },
      ],
      { duration: 480, easing: "ease-out" },
    );
    ghost
      .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, fill: "forwards" })
      .finished.then(
        () => ghost.remove(),
        () => ghost.remove(),
      );
  }, [index, reduce]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduce(mq.matches);
    setPaused(mq.matches);
    const onChange = () => {
      setReduce(mq.matches);
      setPaused(mq.matches);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (paused || shots.length < 2) return;
    last.current = performance.now();
    const timer = setInterval(() => {
      if (document.hidden || !host.current) return;
      const box = host.current.getBoundingClientRect();
      if (box.bottom <= 0 || box.top >= window.innerHeight) return;
      if (performance.now() - last.current >= 4400) {
        last.current = performance.now();
        setIndex((i) => (i + 1) % shots.length);
      }
    }, 600);
    return () => clearInterval(timer);
  }, [paused, shots.length, slot]);

  return (
    <div
      className="photo-deck"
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
      <button className={className} aria-label={label} onClick={onOpen}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={shot}
          className="primary-shot"
          loading="lazy"
          src={shots[index]}
          alt={label}
        />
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