"use client";

import { useEffect, useState } from "react";
import { StoreProvider } from "@/components/StoreProvider";
import { ModalProvider } from "@/components/ModalProvider";
import { Storefront } from "@/components/Storefront";
import type { ProductView, SessionView } from "@/lib/types";

/**
 * Loads the catalogue and session from the API, mirroring the original
 * "Loading collection…" boot screen and its retry state.
 */
export function HomeShell() {
  const [data, setData] = useState<{ catalog: ProductView[]; session: SessionView } | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setError("");
    Promise.all([
      fetch("/api/products").then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error || "Request failed");
        return body as ProductView[];
      }),
      fetch("/api/session").then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error || "Request failed");
        return body as SessionView;
      }),
    ])
      .then(([catalog, session]) => {
        if (live) setData({ catalog, session });
      })
      .catch((e: Error) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [attempt]);

  if (error) {
    return (
      <div className="loading">
        <div className="logo">
          shoe<b>X</b>
        </div>
        <p>{error}</p>
        <button className="btn" onClick={() => setAttempt((n) => n + 1)}>
          Retry
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="loading">
        <div className="logo">
          shoe<b>X</b>
        </div>
        <p>Loading collection…</p>
      </div>
    );
  }

  return (
    <StoreProvider>
      <ModalProvider>
        <Storefront catalog={data.catalog} session={data.session} />
      </ModalProvider>
    </StoreProvider>
  );
}
