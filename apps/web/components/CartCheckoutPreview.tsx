"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { Check, ChevronRight, LockKeyhole, Minus, Plus, ShoppingBag, X } from "lucide-react";
import styles from "./cart-checkout-preview.module.css";

type CartCheckoutPreviewProps = {
  productId: string;
  productName: string;
  priceLabel: string;
  amount: number;
  destination: string;
  demo?: boolean;
};

export default function CartCheckoutPreview({ productId, productName, priceLabel, amount, destination, demo = false }: CartCheckoutPreviewProps) {
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [promo, setPromo] = useState("");
  const [promoApplied, setPromoApplied] = useState(false);
  const [promoMessage, setPromoMessage] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"card" | "sbp">("card");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const subtotal = safeAmount * quantity;
  const discount = promoApplied ? Math.round(subtotal * 0.1) : 0;
  const total = subtotal - discount;
  const formatRubles = (value: number) => `${new Intl.NumberFormat("ru-RU").format(value)} ₽`;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function applyPromo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = promo.trim().toUpperCase();
    if (code === "ESIM10") {
      setPromoApplied(true);
      setPromoMessage("Промокод ESIM10 применён — скидка 10% в демо-режиме.");
    } else {
      setPromoApplied(false);
      setPromoMessage("Для интерфейсного примера используйте ESIM10.");
    }
  }

  function closeDialog() {
    setOpen(false);
  }

  return (
    <>
      <button type="button" className={styles.addButton} onClick={() => setOpen(true)}>
        <ShoppingBag aria-hidden="true" size={18} /> {demo ? "Открыть пример корзины" : "Добавить в корзину"}
      </button>

      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby="checkout-title"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDialog();
        }}
      >
        <div className={styles.panel}>
          <header className={styles.header}>
            <div>
              <span className={styles.eyebrow}>ВАШ ЗАКАЗ</span>
              <h2 id="checkout-title">Корзина и оформление</h2>
            </div>
            <button type="button" className={styles.closeButton} onClick={closeDialog} aria-label="Закрыть корзину"><X size={20} /></button>
          </header>

          <div className={styles.previewNotice} role="note">
            <span className={styles.noticeIcon}><LockKeyhole size={16} aria-hidden="true" /></span>
            <p>Это только макет. Промокод и оформление не отправляют данные, платежи отключены.</p>
          </div>

          <section className={styles.productRow} aria-label="Товар в корзине">
            <span className={styles.productMark}><ShoppingBag size={19} aria-hidden="true" /></span>
            <div className={styles.productInfo}>
              <strong>{productName}</strong>
              <span>eSIM · {destination}</span>
              <b>{priceLabel} ₽</b>
            </div>
            <div className={styles.quantity} aria-label="Количество тарифов">
              <button type="button" aria-label="Уменьшить количество" onClick={() => setQuantity((current) => Math.max(1, current - 1))} disabled={quantity <= 1}><Minus size={14} /></button>
              <span aria-live="polite">{quantity}</span>
              <button type="button" aria-label="Увеличить количество" onClick={() => setQuantity((current) => Math.min(5, current + 1))} disabled={quantity >= 5}><Plus size={14} /></button>
            </div>
          </section>

          <form className={styles.promoForm} onSubmit={applyPromo}>
            <label htmlFor={`promo-${productId}`}>Промокод</label>
            <div className={styles.promoInputRow}>
              <input id={`promo-${productId}`} value={promo} onChange={(event) => { setPromo(event.target.value); setPromoApplied(false); setPromoMessage(""); }} placeholder="Введите код" autoComplete="off" />
              <button type="submit" disabled={!promo.trim() || promoApplied}>{promoApplied ? <><Check size={15} aria-hidden="true" /> Применён</> : "Применить"}</button>
            </div>
            {promoMessage && <p className={promoApplied ? styles.promoSuccess : styles.promoError} role="status">{promoMessage}</p>}
          </form>

          <section className={styles.paymentSection} aria-labelledby="payment-method-title">
            <h3 id="payment-method-title">Способ оплаты</h3>
            <div className={styles.paymentChoices} role="group" aria-label="Выберите способ оплаты">
              <button type="button" className={paymentMethod === "card" ? styles.selectedMethod : ""} onClick={() => setPaymentMethod("card")}>Банковская карта</button>
              <button type="button" className={paymentMethod === "sbp" ? styles.selectedMethod : ""} onClick={() => setPaymentMethod("sbp")}>СБП</button>
            </div>
          </section>

          <dl className={styles.totals}>
            <div><dt>Тарифы · {quantity} шт.</dt><dd>{formatRubles(subtotal)}</dd></div>
            {promoApplied && <div className={styles.discountRow}><dt>Скидка ESIM10</dt><dd>−{formatRubles(discount)}</dd></div>}
            <div className={styles.totalRow}><dt>Итого</dt><dd>{formatRubles(total)}</dd></div>
          </dl>

          <button type="button" className={styles.checkoutButton} disabled aria-describedby="checkout-disabled-note">
            Перейти к оплате <ChevronRight size={17} aria-hidden="true" />
          </button>
          <p id="checkout-disabled-note" className={styles.disabledNote}>Оформление станет доступно после проверки и подключения платежей.</p>
          <button type="button" className={styles.continueButton} onClick={closeDialog}>Продолжить выбор тарифов</button>
        </div>
      </dialog>
    </>
  );
}
