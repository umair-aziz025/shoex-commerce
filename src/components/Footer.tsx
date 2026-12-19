"use client";

import { CATS } from "@/lib/ui";

export function Footer({
  onHome,
  onCategory,
  onTrack,
  onSaved,
  onBag,
  onSearch,
}: {
  onHome: () => void;
  onCategory: (name: string) => void;
  onTrack: () => void;
  onSaved: () => void;
  onBag: () => void;
  onSearch: () => void;
}) {
  return (
    <footer className="endcap">
      <div className="foot-links">
        <div className="signature">
          <button className="logo" aria-label="shoeX home" onClick={onHome}>
            shoe<b>X</b>
          </button>
          <p>Independent footwear from Jhelum, Pakistan.</p>
        </div>
        <nav aria-label="Shop by category">
          <h3>Shop</h3>
          {CATS.slice(1).map((name) => (
            <button key={name} onClick={() => onCategory(name)}>
              {name}
            </button>
          ))}
        </nav>
        <nav aria-label="Shopping tools">
          <h3>Your shopping</h3>
          <button onClick={onTrack}>Track order</button>
          <button onClick={onSaved}>Saved items</button>
          <button onClick={onBag}>Shopping bag</button>
          <button onClick={onSearch}>Search</button>
        </nav>
        <button className="to-top" onClick={onHome} aria-label="Back to top">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 21V3M4 11l8-8 8 8" fill="none" stroke="currentColor" strokeWidth="1.8" />
          </svg>
        </button>
      </div>
      <div className="foot-base">
        <span>© {new Date().getFullYear()} shoeX</span>
        <span className="demo-note">Demo store · No payments collected</span>
        <a href="/admin">Store management ↗</a>
      </div>
    </footer>
  );
}
