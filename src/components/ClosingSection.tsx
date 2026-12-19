"use client";

export function ClosingSection({ onShopSneakers }: { onShopSneakers: () => void }) {
  return (
    <section className="finish" aria-labelledby="city-title">
      <div className="finish-art">
        <span aria-hidden="true">X</span>
        <picture>
          <source media="(max-width:760px)" srcSet="/assets/drop0-sm.webp" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img loading="lazy" src="/assets/drop0.webp" alt="Urban X-01 in ivory, graphite and orange" />
        </picture>
      </div>
      <div className="finish-copy">
        <div className="finish-label">Jhelum, Pakistan</div>
        <h2 id="city-title">
          Your city.
          <br />
          <em>Your pace.</em>
        </h2>
        <button onClick={onShopSneakers}>
          Shop sneakers <span aria-hidden="true">↗</span>
        </button>
      </div>
    </section>
  );
}
