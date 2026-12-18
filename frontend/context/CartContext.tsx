"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { sumMoney } from "@/lib/format";

/**
 * Guest-friendly cart kept in localStorage. Prices here are for display only;
 * the server recalculates every price and checks stock at checkout.
 */
export interface CartLine {
  productId: number;
  slug: string;
  title: string;
  image: string;
  price: string;
  variantId: number;
  size: string;
  color: string;
  quantity: number;
}

export const MAX_QTY = 20;
const CART_KEY = "tl_cart_v2";
const WISHLIST_KEY = "tl_wishlist_v2";

interface CartContextValue {
  items: CartLine[];
  hydrated: boolean;
  isOpen: boolean;
  totalItems: number;
  subtotal: number;
  addItem: (line: Omit<CartLine, "quantity">, quantity?: number) => void;
  updateQuantity: (variantId: number, productId: number, quantity: number) => void;
  removeItem: (variantId: number, productId: number) => void;
  clearCart: () => void;
  openCart: () => void;
  closeCart: () => void;
  wishlist: string[];
  toggleWishlist: (slug: string) => void;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const same = (a: { variantId: number; productId: number }, variantId: number, productId: number) =>
  a.variantId === variantId && a.productId === productId;

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartLine[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    // Hydrate after mount so server and client render the same HTML first.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setItems(readStorage<CartLine[]>(CART_KEY, []).filter((l) => l && typeof l.variantId === "number"));
    setWishlist(readStorage<string[]>(WISHLIST_KEY, []));
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) localStorage.setItem(CART_KEY, JSON.stringify(items));
  }, [items, hydrated]);

  useEffect(() => {
    if (hydrated) localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
  }, [wishlist, hydrated]);

  const addItem = useCallback((line: Omit<CartLine, "quantity">, quantity = 1) => {
    setItems((prev) => {
      const existing = prev.find((i) => same(i, line.variantId, line.productId));
      if (existing) {
        return prev.map((i) =>
          same(i, line.variantId, line.productId) ? { ...i, quantity: Math.min(MAX_QTY, i.quantity + quantity) } : i,
        );
      }
      return [...prev, { ...line, quantity: Math.min(MAX_QTY, quantity) }];
    });
    setIsOpen(true);
  }, []);

  const removeItem = useCallback((variantId: number, productId: number) => {
    setItems((prev) => prev.filter((i) => !same(i, variantId, productId)));
  }, []);

  const updateQuantity = useCallback((variantId: number, productId: number, quantity: number) => {
    setItems((prev) =>
      quantity <= 0
        ? prev.filter((i) => !same(i, variantId, productId))
        : prev.map((i) => (same(i, variantId, productId) ? { ...i, quantity: Math.min(MAX_QTY, quantity) } : i)),
    );
  }, []);

  const toggleWishlist = useCallback((slug: string) => {
    setWishlist((prev) => (prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]));
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      hydrated,
      isOpen,
      totalItems: items.reduce((n, i) => n + i.quantity, 0),
      subtotal: sumMoney(items.map((i) => Number(i.price) * i.quantity)),
      addItem,
      updateQuantity,
      removeItem,
      clearCart: () => setItems([]),
      openCart: () => setIsOpen(true),
      closeCart: () => setIsOpen(false),
      wishlist,
      toggleWishlist,
    }),
    [items, hydrated, isOpen, addItem, updateQuantity, removeItem, wishlist, toggleWishlist],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
