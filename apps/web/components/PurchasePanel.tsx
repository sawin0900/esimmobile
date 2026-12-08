"use client";

import { useRef, useState } from "react";

type PaymentMethod = "BANK_CARD" | "SBP";

const checkoutEnabled = process.env.NEXT_PUBLIC_CHECKOUT_ENABLED === "true";

export default function PurchasePanel({ productId, price }: { productId: string; price: string }) {
  const [method, setMethod] = useState<PaymentMethod>("BANK_CARD");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const requestKey = useRef<string | null>(null);

  async function checkout() {
    if (!checkoutEnabled || loading) return;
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
      <div className="productBuyPrice">{price} ₽</div>
      {checkoutEnabled ? (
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
            Скоро можно будет купить
          </button>
          <p className="productBuyNote" id="purchase-status">
            Мы готовим безопасную оплату банковской картой и через СБП. Приём платежей пока отключён.
          </p>
        </>
      )}
    </aside>
  );
}
