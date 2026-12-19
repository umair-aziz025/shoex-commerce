"use client";

import { useCallback, useState } from "react";
import { Hero } from "@/components/Hero";
import { OrbitDial } from "@/components/OrbitDial";
import { Catalog, type CatalogMode } from "@/components/Catalog";
import { ClosingSection } from "@/components/ClosingSection";
import { Footer } from "@/components/Footer";
import { Dock, Header, Marquee } from "@/components/Header";
import { FeaturedDeals } from "@/components/FeaturedDeals";
import { ProductDialog } from "@/components/ProductDialog";
import { BagPanel, TrackPanel } from "@/components/BagPanel";
import { useModal } from "@/components/ModalProvider";
import type { ProductView, SessionView } from "@/lib/types";

export function Storefront({ catalog, session }: { catalog: ProductView[]; session: SessionView }) {
  const { open } = useModal();
  const [mode, setMode] = useState<CatalogMode>("all");
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [collection, setCollection] = useState("Sneakers");
  const [orbitStopped, setOrbitStopped] = useState(false);
  const [dock, setDock] = useState("home");

  const scrollTo = (selector: string) =>
    document.querySelector(selector)?.scrollIntoView({ behavior: "smooth", block: "start" });

  const reset = useCallback(() => {
    setMode("all");
    setCategory("All");
    setQuery("");
  }, []);

  const shop = (focus = false) => {
    setDock(focus ? "search" : "shop");
    setMode("all");
    if (focus) setCategory("All");
    scrollTo("#shop");
    if (focus) window.dispatchEvent(new Event("shoex:focus-search"));
  };

  const saved = () => {
    setDock("heart");
    setMode("saved");
    setCategory("All");
    setQuery("");
    scrollTo("#shop");
  };

  const sale = () => {
    setMode("sale");
    setCategory("All");
    setQuery("");
    scrollTo("#shop");
  };

  const openProduct = (id: string) => {
    const product = catalog.find((p) => p.id === id);
    if (product) open(<ProductDialog product={product} />, false, "item");
  };

  const openBag = () => {
    setDock("bag");
    open(<BagPanel catalog={catalog} onBrowse={() => shop()} />, false, "drawer");
  };

  const openTrack = () => open(<TrackPanel />, false, "tracker");

  const heading =
    mode === "saved" ? "Saved <em>picks.</em>" : mode === "sale" ? "On <em>sale.</em>" : "Fresh <em>picks.</em>";

  const shopCollection = () => {
    setCategory(collection === "Classics" ? "Sneakers" : collection);
    setQuery(collection === "Classics" ? "Court" : "");
    shop();
  };

  return (
    <>
      <Header
        onShop={() => {
          setCategory("All");
          setQuery("");
          shop();
        }}
        onCollections={() => scrollTo(".discovery")}
        onSearch={() => shop(true)}
        onSaved={saved}
        onBag={openBag}
        onTrack={openTrack}
      />
      <main>
        <Hero
          catalog={catalog}
          onChoose={openProduct}
          onSale={sale}
        />
        <FeaturedDeals offers={session.offers} now={session.now} />
        <Marquee />
        <section className="section discovery">
          <OrbitDial
            selected={collection}
            onSelect={setCollection}
            stopped={orbitStopped}
            onToggleStop={() => setOrbitStopped((v) => !v)}
          />
          <div className="collection-copy">
            <div className="upper">Shop by collection</div>
            <h2 id="collectionTitle">
              Find your <em>stride.</em>
            </h2>
            <p id="collectionDesc">Turn the dial to explore.</p>
            <button className="btn dark" id="collectionBtn" onClick={shopCollection}>
              Shop {collection.toLowerCase()} ↗
            </button>
            <button className="wheel-toggle" onClick={() => setOrbitStopped((v) => !v)}>
              {orbitStopped ? "▶  Play" : "Ⅱ  Pause"}
            </button>
          </div>
        </section>
        <Catalog
          catalog={catalog}
          mode={mode}
          category={category}
          query={query}
          onCategory={setCategory}
          onQuery={setQuery}
          onReset={reset}
          onOpen={openProduct}
          heading={heading}
        />
        <ClosingSection
          onShopSneakers={() => {
            setCategory("Sneakers");
            setQuery("");
            shop();
          }}
        />
      </main>
      <Footer
        onHome={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        onCategory={(name) => {
          setCategory(name);
          setQuery("");
          shop();
        }}
        onTrack={openTrack}
        onSaved={saved}
        onBag={openBag}
        onSearch={() => shop(true)}
      />
      <Dock
        active={dock}
        onHome={() => {
          setDock("home");
          reset();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onShop={() => shop()}
        onSearch={() => shop(true)}
        onSaved={saved}
        onBag={openBag}
      />
    </>
  );
}
