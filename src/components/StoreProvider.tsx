import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { readLocal } from "@/lib/ui";
import type { CartItem } from "@/lib/types";

type Store = {
  cart: CartItem[];
  saved: string[];
  toast: (msg: string) => void;
  setCart: (updater: (cart: CartItem[]) => CartItem[]) => void;
  setSaved: (updater: (saved: string[]) => string[]) => void;
};

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [cart, setCartState] = useState<CartItem[]>([]);
  const [saved, setSavedState] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hydrated = useRef(false);

  // The bag and wishlist live in browser storage, like the original app.
  useEffect(() => {
    setCartState(readLocal<CartItem[]>("sx-cart", []));
    setSavedState(readLocal<string[]>("sx-saved", []));
    hydrated.current = true;
  }, []);

  useEffect(() => {
    if (hydrated.current) localStorage.setItem("sx-cart", JSON.stringify(cart));
  }, [cart]);
  useEffect(() => {
    if (hydrated.current) localStorage.setItem("sx-saved", JSON.stringify(saved));
  }, [saved]);

  const toast = useCallback((msg: string) => {
    setMessage(msg);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(""), 3200);
  }, []);

  const setCart = useCallback((updater: (cart: CartItem[]) => CartItem[]) => setCartState(updater), []);
  const setSaved = useCallback((updater: (saved: string[]) => string[]) => setSavedState(updater), []);

  return (
    <StoreContext.Provider value={{ cart, saved, toast, setCart, setSaved }}>
      {children}
      <div id="toast" role="status" className={message ? "show" : ""}>
        {message}
      </div>
    </StoreContext.Provider>
  );
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore must be used inside StoreProvider");
  return store;
}
