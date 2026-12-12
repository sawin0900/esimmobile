"use client";

import Link from "next/link";
import { ArrowLeft, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { useCart } from "@/components/CartProvider";
import styles from "./cart.module.css";

const rubles = (value: number) => new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", maximumFractionDigits: 0 }).format(value);

export default function CartPage() {
  const { items, ready, count, total, setQuantity, removeItem } = useCart();

  return (
    <>
      <Header />
      <main className={styles.page}>
        <Link href="/catalog" className={styles.back}><ArrowLeft size={16} /> Продолжить выбор тарифов</Link>
        <div className={styles.heading}>
          <div><span>ВАШ ЗАКАЗ</span><h1>Корзина</h1><p>Соберите несколько тарифов для одной поездки или разных направлений.</p></div>
          <div className={styles.count}>{count} {count === 1 ? "тариф" : "тарифов"}</div>
        </div>

        {!ready ? <div className={styles.empty}>Загружаем корзину…</div> : items.length === 0 ? (
          <section className={styles.empty}>
            <span className={styles.emptyIcon}><ShoppingBag size={30} /></span>
            <h2>В корзине пока пусто</h2>
            <p>Откройте каталог и добавьте нужные тарифы eSIM.</p>
            <Link href="/catalog" className={styles.primary}>Перейти в каталог</Link>
          </section>
        ) : (
          <div className={styles.layout}>
            <section className={styles.items} aria-label="Тарифы в корзине">
              {items.map(item => (
                <article className={styles.item} key={item.productId}>
                  <div className={styles.mark}><ShoppingBag size={22} /></div>
                  <div className={styles.info}>
                    <h2>{item.destination}</h2><p>{item.productName}</p>
                    <small>{item.internet} · {item.duration}</small>
                    <strong>{rubles(item.price)}</strong>
                  </div>
                  <div className={styles.controls}>
                    <button type="button" aria-label="Уменьшить количество" onClick={() => setQuantity(item.productId, item.quantity - 1)} disabled={item.quantity <= 1}><Minus size={15}/></button>
                    <span>{item.quantity}</span>
                    <button type="button" aria-label="Увеличить количество" onClick={() => setQuantity(item.productId, item.quantity + 1)} disabled={item.quantity >= 10}><Plus size={15}/></button>
                  </div>
                  <button type="button" className={styles.remove} onClick={() => removeItem(item.productId)} aria-label={`Удалить ${item.productName}`}><Trash2 size={17}/></button>
                </article>
              ))}
            </section>
            <aside className={styles.summary}>
              <h2>Ваш заказ</h2>
              <div><span>Тарифов</span><strong>{count}</strong></div>
              <div className={styles.total}><span>Итого</span><strong>{rubles(total)}</strong></div>
              <button type="button" className={styles.disabled} disabled>Оформление скоро станет доступно</button>
              <p>Пока доступно добавление и сохранение тарифов. Оплата отключена; итоговая цена будет повторно проверяться сервером перед оформлением.</p>
            </aside>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
