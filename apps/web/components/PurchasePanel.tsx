"use client";

import { useRef, useState } from "react";
import useSWR from "swr";
import { CalendarDays, Database, Globe2, Heart, ScanLine } from "lucide-react";

type PaymentMethod = "BANK_CARD" | "SBP";

const checkoutEnabled = process.env.NEXT_PUBLIC_CHECKOUT_ENABLED === "true";
type FavoriteItem = { id: string; productId: string; productName: string; createdAt: string };
type FavoritesResponse = { items: FavoriteItem[] };
type FavoritesError = Error & { status?: number };

async function fetchFavorites(url: string): Promise<FavoritesResponse> {
  const response = await fetch(url, { credentials: "include", cache: "no-store" });
  if (!response.ok) throw Object.assign(new Error("Не удалось загрузить избранное"), { status: response.status });
  return response.json();
}

export default function PurchasePanel({ productId, productName, price, demo = false, internet, duration, coverage }: { productId: string; productName: string; price: string; demo?: boolean; internet: string; duration: string; coverage: string }) {
  const canCheckout = checkoutEnabled && !demo;
  const [method, setMethod] = useState<PaymentMethod>("BANK_CARD");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [favoriteSaving, setFavoriteSaving] = useState(false);
  const [favoriteError, setFavoriteError] = useState("");
  const { data: favorites, error: favoritesError, isLoading: favoriteLoading, mutate: refreshFavorites } = useSWR<FavoritesResponse, FavoritesError>("/api/account/favorites", fetchFavorites, { shouldRetryOnError: false });
  const isFavorite = Boolean(favorites?.items.some(item => item.productId === productId));
  const favoriteNeedsLogin = favoritesError?.status === 401;
  const favoriteLoadError = favoritesError && !favoriteNeedsLogin ? "Не удалось проверить избранное. Попробуйте ещё раз." : "";
  const requestKey = useRef<string | null>(null);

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

  async function checkout() {
    if (!canCheckout || loading) return;
    setLoading(true);
    setError("");
    requestKey.current ||= crypto.randomUUID();
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": requestKey.current,
        },
        body: JSON.stringify({ productId, paymentMethod: method }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || typeof result?.paymentUrl !== "string" ||
          !result.paymentUrl.startsWith("https://")) {
        if (response.status === 401) {
          window.location.assign("/login?next=" + encodeURIComponent(window.location.pathname));
          return;
        }
        throw new Error(response.status === 404
          ? "Оплата пока не включена."
          : result?.error || "Не удалось создать счёт. Попробуйте позже.");
      }
      window.location.assign(result.paymentUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка оформления заказа.");
    } finally {
      setLoading(false);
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
      {canCheckout ? (
        <>
          <p className="productBuyNote">Выберите удобный способ оплаты</p>
          <div className="paymentMethods" role="group" aria-label="Способ оплаты">
            <button type="button" className={method === "BANK_CARD" ? "isActive" : ""} onClick={() => setMethod("BANK_CARD")}>
              Банковская карта
            </button>
            <button type="button" className={method === "SBP" ? "isActive" : ""} onClick={() => setMethod("SBP")}>
              СБП
            </button>
          </div>
          <button type="button" className="authSubmit purchaseSubmit" onClick={checkout} disabled={loading}>
            {loading ? "Создаём счёт…" : "Перейти к оплате"}
          </button>
          {error && <p className="checkoutError" role="alert">{error}</p>}
          <p className="productBuyNote">Защищённая оплата через платёжного провайдера. Заказ поставщику оформляется только после подтверждения платежа.</p>
        </>
      ) : (
        <>
          <button type="button" className="disabledBuy" disabled aria-describedby="purchase-status">
            {demo ? "Демо-тариф — купить нельзя" : "Скоро можно будет купить"}
          </button>
          <p className="productBuyNote" id="purchase-status">
            {demo
              ? "Цена и параметры на этой странице приведены только для демонстрации. Заказы и оплата отключены."
              : "Оплата картой и через СБП готовится. Приём платежей пока отключён."}
          </p>
        </>
      )}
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
