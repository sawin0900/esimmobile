"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import styles from "./cart-checkout-preview.module.css";

type CartCheckoutPreviewProps = {
  productId: string;
  productName: string;
  priceLabel: string;
  amount: number;
  destination: string;
  internet: string;
  duration: string;
  demo?: boolean;
};

export default function CartCheckoutPreview({ productId, productName, priceLabel, amount, destination, internet, duration, demo = false }: CartCheckoutPreviewProps) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;

  function addToCart() {
    if (demo || !safeAmount) return;
    addItem({ productId, productName, price: safeAmount, destination, internet, duration });
    setAdded(true);
  }

  return (
    <div>
      <button type="button" className={styles.addButton} onClick={addToCart} disabled={demo || !safeAmount}>
        {added ? <Check aria-hidden="true" size={18} /> : <ShoppingBag aria-hidden="true" size={18} />}
        {demo ? "Демо-тариф недоступен для покупки" : added ? "Добавлено в корзину" : "Добавить в корзину"}
      </button>
      {added && <p role="status" style={{ margin: "8px 0 0", color: "#246c4c", fontSize: 12 }}>
        Тариф добавлен. <Link href="/cart" style={{ fontWeight: 800, color: "#0866f5" }}>Открыть корзину</Link>
      </p>}
    </div>
  );
}
