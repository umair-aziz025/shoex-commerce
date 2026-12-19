"use client";

import { Icon } from "@/lib/ui";
import { useStore } from "@/components/StoreProvider";

export function Header({
  onShop,
  onCollections,
  onSearch,
  onSaved,
  onBag,
  onTrack,
}: {
  onShop: () => void;
  onCollections: () => void;
  onSearch: () => void;
  onSaved: () => void;
  onBag: () => void;
  onTrack: () => void;
}) {
  const { cart } = useStore();
  const count = cart.reduce((n, x) => n + x.qty, 0);

  return (
    <header className="header">
      <a className="logo" href="/">
        shoe<b>X</b>
      </a>
      <nav>
        <button onClick={onShop}>Shop</button>
        <button onClick={onCollections}>Collections</button>
        <button onClick={onTrack}>Track order</button>
      </nav>
      <div className="actions">
        <button className="mobile-track" aria-label="Track order" onClick={onTrack}>
          <Icon name="track" />
        </button>
        <button aria-label="Search" onClick={onSearch}>
          <Icon name="search" />
        </button>
        <button aria-label="Saved" onClick={onSaved}>
          <Icon name="heart" />
        </button>
        <button onClick={onBag} aria-label="Shopping bag">
          <Icon name="bag" /> <span id="bagNum">{count || ""}</span>
        </button>
      </div>
    </header>
  );
}

export function Dock({
  active,
  onHome,
  onShop,
  onSearch,
  onSaved,
  onBag,
}: {
  active: string;
  onHome: () => void;
  onShop: () => void;
  onSearch: () => void;
  onSaved: () => void;
  onBag: () => void;
}) {
  const { cart } = useStore();
  const count = cart.reduce((n, x) => n + x.qty, 0);
  const items: [string, string, () => void][] = [
    ["home", "Home", onHome],
    ["shop", "Shop", onShop],
    ["search", "Search", onSearch],
    ["heart", "Saved", onSaved],
    ["bag", "Bag", onBag],
  ];
  return (
    <div className="dock">
      {items.map(([icon, label, action]) => (
        <button key={icon} aria-label={label} onClick={action} className={icon === active ? "active" : ""}>
          <Icon name={icon} />
          {icon === "bag" && count ? <span className="count">{count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Marquee() {
  const phrase = "DEMO STORE · NO REAL PAYMENTS <i>×</i> FIND YOUR FIT <i>×</i> FROM JHELUM, WITH ATTITUDE <i>×</i> ";
  return (
    <div className="marquee">
      <span dangerouslySetInnerHTML={{ __html: phrase.repeat(5) }} />
    </div>
  );
}
