"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

type ModalState = { content: ReactNode; narrow: boolean; variant?: string } | null;

type ModalApi = {
  open: (content: ReactNode, narrow?: boolean, variant?: string) => void;
  setVariant: (variant?: string) => void;
  close: () => void;
  isOpen: boolean;
};

const ModalContext = createContext<ModalApi | null>(null);

export function ModalProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ModalState>(null);
  const busy = useRef(false);
  const returnFocus = useRef<HTMLElement | null>(null);
  const isOpen = !!state;

  // Keep the page behind the dialog out of sight, out of reach and out of the accessibility tree.
  useEffect(() => {
    document
      .querySelectorAll<HTMLElement>("header, main, footer, .dock")
      .forEach((el) => {
        if (isOpen) {
          el.dataset.shaded = "";
          el.inert = true;
          el.setAttribute("aria-hidden", "true");
        } else if ("shaded" in el.dataset) {
          delete el.dataset.shaded;
          el.inert = false;
          el.removeAttribute("aria-hidden");
        }
      });
    return () => {
      document.querySelectorAll<HTMLElement>("[data-shaded]").forEach((el) => {
        delete el.dataset.shaded;
        el.inert = false;
        el.removeAttribute("aria-hidden");
      });
    };
  }, [isOpen]);

  const open = useCallback((content: ReactNode, narrow = false, variant?: string) => {
    returnFocus.current = document.activeElement as HTMLElement | null;
    busy.current = false;
    setState({ content, narrow, variant });
    document.body.style.overflow = "hidden";
  }, []);

  const close = useCallback(() => {
    if (busy.current) return;
    setState(null);
    document.body.style.overflow = "";
    returnFocus.current?.focus({ preventScroll: true });
  }, []);

  const setVariant = useCallback((variant?: string) => {
    setState((s) => (s ? { ...s, variant } : s));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [close]);

  return (
    <ModalContext.Provider value={{ open, close, setVariant, isOpen }}>
      <div className="page" data-shaded-page={isOpen ? "" : undefined}>
        {children}
      </div>
      <div id="overlay">
        {state && (
          <div
            className={
              "modal-bg" + (state.variant ? " item-shade" : "") + (state.variant && state.variant !== "item" ? " order-shade" : "")
            }
            onClick={(e) => e.target === e.currentTarget && close()}
          >
            <section
              role="dialog"
              aria-modal="true"
              className={
                "modal " +
                (state.variant === "item"
                  ? "item-dialog"
                  : state.variant
                    ? "purchase-panel " + state.variant
                    : state.narrow
                      ? "narrow"
                      : "")
              }
              data-busy={busy.current || undefined}
            >
              <button className="close" aria-label="Close" onClick={close}>
                ×
              </button>
              {state.content}
            </section>
          </div>
        )}
      </div>
    </ModalContext.Provider>
  );
}

export function useModal(): ModalApi {
  const api = useContext(ModalContext);
  if (!api) throw new Error("useModal must be used inside ModalProvider");
  return api;
}
