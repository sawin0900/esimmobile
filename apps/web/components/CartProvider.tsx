"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type CartItem = {
  productId: string;
  productName: string;
  price: number;
  destination: string;
  internet: string;
  duration: string;
  quantity: number;
};

type CartContextValue = {
  items: CartItem[];
  ready: boolean;
  count: number;
  total: number;
  addItem: (item: Omit<CartItem, "quantity">) => void;
  setQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "esimmobile-cart-v1";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setItems(parsed.filter((item): item is CartItem =>
            item && typeof item.productId === "string" &&
            typeof item.productName === "string" &&
            typeof item.price === "number" && Number.isFinite(item.price) &&
            typeof item.destination === "string" &&
            typeof item.internet === "string" &&
            typeof item.duration === "string" &&
            Number.isInteger(item.quantity) && item.quantity > 0
          ));
        }
      }
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    if (ready) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items, ready]);

  const addItem = useCallback((item: Omit<CartItem, "quantity">) => {
    if (!item.productId || !Number.isFinite(item.price) || item.price <= 0) return;
    setItems(current => {
      const found = current.find(row => row.productId === item.productId);
      if (found) return current.map(row => row.productId === item.productId ? { ...row, quantity: Math.min(10, row.quantity + 1) } : row);
      return [...current, { ...item, quantity: 1 }];
    });
  }, []);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    setItems(current => current.map(item => item.productId === productId ? { ...item, quantity: Math.max(1, Math.min(10, Math.floor(quantity) || 1)) } : item));
  }, []);

  const removeItem = useCallback((productId: string) => setItems(current => current.filter(item => item.productId !== productId)), []);
  const clear = useCallback(() => setItems([]), []);

  const value = useMemo(() => ({
    items, ready, count: items.reduce((sum, item) => sum + item.quantity, 0),
    total: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    addItem, setQuantity, removeItem, clear,
  }), [items, ready, addItem, setQuantity, removeItem, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used within CartProvider");
  return value;
}
