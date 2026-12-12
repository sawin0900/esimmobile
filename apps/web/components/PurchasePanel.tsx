"use client";

import { useState } from "react";
import useSWR from "swr";
import { CalendarDays, Database, Globe2, Heart, ScanLine } from "lucide-react";
import CartCheckoutPreview from "@/components/CartCheckoutPreview";

type FavoriteItem = { id: string; productId: string; productName: string; createdAt: string };
type FavoritesResponse = { items: FavoriteItem[] };
type FavoritesError = Error & { status?: number };

async function fetchFavorites(url: string): Promise<FavoritesResponse> {
  const response = await fetch(url, { credentials: "include", cache: "no-store" });
  if (!response.ok) throw Object.assign(new Error("Не удалось загрузить избранное"), { status: response.status });
  return response.json();
}

export default function PurchasePanel({ productId, productName, price, demo = false, internet, duration, coverage }: { productId: string; productName: string; price: string; demo?: boolean; internet: string; duration: string; coverage: string }) {
  const [favoriteSaving, setFavoriteSaving] = useState(false);
  const [favoriteError, setFavoriteError] = useState("");
  const { data: favorites, error: favoritesError, isLoading: favoriteLoading, mutate: refreshFavorites } = useSWR<FavoritesResponse, FavoritesError>("/api/account/favorites", fetchFavorites, { shouldRetryOnError: false });
  const isFavorite = Boolean(favorites?.items.some(item => item.productId === productId));
  const favoriteNeedsLogin = favoritesError?.status === 401;
  const favoriteLoadError = favoritesError && !favoriteNeedsLogin ? "Не удалось проверить избранное. Попробуйте ещё раз." : "";
  async function toggleFavorite() {
    if (favoriteLoading || favoriteSaving) return;
    if (favoriteNeedsLogin) {
      window.location.assign("/login?next=" + encodeURIComponent(window.location.pathname + window.location.search));
      return;
    }
    setFavoriteSaving(true);
    setFavoriteError("");
    try {
      const response = await fetch("/api/account/favorites", {
        method: isFavorite ? "DELETE" : "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isFavorite ? { productId } : { productId, productName }),
      });
      if (response.status === 401) {
        window.location.assign("/login?next=" + encodeURIComponent(window.location.pathname + window.location.search));
        return;
      }
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || "Не удалось обновить избранное.");
      await refreshFavorites();
    } catch (e) {
      setFavoriteError(e instanceof Error ? e.message : "Не удалось обновить избранное.");
    } finally {
      setFavoriteSaving(false);
    }
  }

  return (
    <aside className="productBuyCard">
      <h2 className="purchaseCardTitle">Тариф eSIM</h2>
      <div className="productBuyPrice">{price} ₽</div>
      <ul className="purchaseFacts" aria-label="Условия тарифа">
        <li><Database aria-hidden="true" /><span>Объём интернета: <strong>{internet}</strong></span></li>
        <li><CalendarDays aria-hidden="true" /><span>Срок действия: <strong>{duration}</strong></span></li>
        <li><Globe2 aria-hidden="true" /><span>Направление: <strong>{coverage}</strong></span></li>
        <li><ScanLine aria-hidden="true" /><span>Установка: <strong>по инструкции</strong></span></li>
      </ul>
      <CartCheckoutPreview
        productId={productId}
        productName={productName}
        priceLabel={price}
        amount={Number(price.replace(/[^0-9,.-]/g, "").replace(",", "."))}
        destination={coverage}
        demo={demo}
        internet={internet}
        duration={duration}
      />
      <p className="productBuyNote" id="purchase-status">
        {demo
          ? "Демонстрационные цены не предназначены для заказа."
          : "Добавляйте несколько тарифов в корзину. Оплата пока отключена."}
      </p>
      <button
        type="button"
        className="productFavorite"
        onClick={toggleFavorite}
        aria-pressed={isFavorite}
        disabled={favoriteLoading || favoriteSaving}
      >
        <Heart aria-hidden="true" fill={isFavorite ? "currentColor" : "none"} />
        <span>{favoriteLoading ? "Проверяем…" : favoriteSaving ? "Сохраняем…" : isFavorite ? "В избранном" : favoriteNeedsLogin ? "Войдите, чтобы сохранить" : "В избранное"}</span>
      </button>
      {(favoriteError || favoriteLoadError) && <p className="checkoutError" role="alert">{favoriteError || favoriteLoadError}</p>}
    </aside>
  );
}
