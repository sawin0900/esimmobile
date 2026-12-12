"use client";

import Link from "next/link";
import {
  ArrowLeft, ArrowRight, CalendarDays, Globe2, Headphones,
  Minus, Plus, ShieldCheck, ShoppingBag, Smartphone, Trash2, Wifi, Zap
} from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CountryFlag from "@/components/CountryFlag";
import { useCart } from "@/components/CartProvider";
import styles from "./cart.module.css";

const rubles = (value: number) => new Intl.NumberFormat("ru-RU", {
  style: "currency", currency: "RUB", maximumFractionDigits: 0
}).format(value);

const popular = [
  { code: "AE", name: "ОАЭ", detail: "Тарифы для поездки", image: "/images/uae.jpg" },
  { code: "TH", name: "Таиланд", detail: "Тарифы для поездки", image: "/images/thailand.jpg" },
  { code: "TR", name: "Турция", detail: "Тарифы для поездки", image: "/images/turkey.jpg" },
  { code: "JP", name: "Япония", detail: "Тарифы для поездки", image: "/images/tokyo.jpg" },
];

function destinationImage(destination: string) {
  const value = destination.toLowerCase();
  if (value.includes("турц")) return "/images/turkey.jpg";
  if (value.includes("таил")) return "/images/thailand.jpg";
  if (value.includes("оаэ") || value.includes("эмират")) return "/images/uae.jpg";
  if (value.includes("сша") || value.includes("америк")) return "/images/usa.jpg";
  if (value.includes("япон")) return "/images/tokyo.jpg";
  if (value.includes("франц") || value.includes("реюньон")) return "/images/france-home.png";
  return "/images/mountains.jpg";
}

function destinationCode(destination: string) {
  const value = destination.toLowerCase();
  if (value.includes("турц")) return "TR";
  if (value.includes("таил")) return "TH";
  if (value.includes("оаэ") || value.includes("эмират")) return "AE";
  if (value.includes("сша") || value.includes("америк")) return "US";
  if (value.includes("япон")) return "JP";
  if (value.includes("франц") || value.includes("реюньон")) return "FR";
  return "GLOBAL";
}

export default function CartPage() {
  const { items, ready, count, total, setQuantity, removeItem } = useCart();

  return (
    <>
      <Header />
      <main className={styles.page}>
        <Link href="/catalog" className={styles.back}><ArrowLeft size={16} /> Продолжить выбор тарифов</Link>

        <div className={styles.heading}>
          <div>
            <span className={styles.eyebrow}>ВАШ ЗАКАЗ</span>
            <h1>Корзина</h1>
            <p>Соберите несколько тарифов для одной поездки или разных направлений.</p>
          </div>
          <div className={styles.count}>{count} {count === 1 ? "тариф" : count > 1 && count < 5 ? "тарифа" : "тарифов"}</div>
        </div>

        {!ready ? (
          <div className={styles.empty}>Загружаем корзину…</div>
        ) : items.length === 0 ? (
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
                  <div className={styles.destinationPhoto}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={destinationImage(item.destination)} alt={`Пейзаж направления: ${item.destination}`} />
                    <span className={styles.flag}><CountryFlag code={destinationCode(item.destination)} size={27} /></span>
                  </div>
                  <div className={styles.info}>
                    <h2>{item.destination}</h2>
                    <p>{item.productName}</p>
                    <div className={styles.specs}>
                      <span><Wifi size={15} />{item.internet}</span>
                      <span><CalendarDays size={15} />{item.duration}</span>
                    </div>
                    <strong>{rubles(item.price)}</strong>
                  </div>
                  <div className={styles.controls}>
                    <button type="button" aria-label="Уменьшить количество" onClick={() => setQuantity(item.productId, item.quantity - 1)} disabled={item.quantity <= 1}><Minus size={15} /></button>
                    <span>{item.quantity}</span>
                    <button type="button" aria-label="Увеличить количество" onClick={() => setQuantity(item.productId, item.quantity + 1)} disabled={item.quantity >= 10}><Plus size={15} /></button>
                  </div>
                  <button type="button" className={styles.remove} onClick={() => removeItem(item.productId)} aria-label={`Удалить ${item.productName}`}><Trash2 size={18} /></button>
                </article>
              ))}
            </section>

            <aside className={styles.summary}>
              <h2><ShoppingBag size={27} />Ваш заказ</h2>
              <div><span>Тарифов</span><strong>{count}</strong></div>
              <div className={styles.total}><span>Итого</span><strong>{rubles(total)}</strong></div>
              <button type="button" className={styles.disabled} disabled>Оформление скоро станет доступно</button>
              <div className={styles.paymentNote}><ShieldCheck size={17} /> Оплата временно отключена</div>
              <p>Пока доступно добавление и сохранение тарифов. Итоговая цена будет повторно проверяться сервером перед оформлением.</p>
            </aside>
          </div>
        )}

        <section className={styles.benefits} aria-label="Преимущества eSIM Mobile">
          <div><span><Zap size={25} /></span><p><strong>Удобное подключение</strong><small>Цифровая SIM без пластика</small></p></div>
          <div><span><ShieldCheck size={25} /></span><p><strong>Понятные условия</strong><small>Детали тарифа до покупки</small></p></div>
          <div><span><Headphones size={25} /></span><p><strong>Поддержка</strong><small>Поможем с выбором eSIM</small></p></div>
          <div><span><Globe2 size={25} /></span><p><strong>По всему миру</strong><small>Страны и регионы в каталоге</small></p></div>
        </section>

        <section className={styles.popular}>
          <div className={styles.popularHeading}>
            <div><h2>Популярные направления</h2><p>Продолжите подбор eSIM для путешествия.</p></div>
            <Link href="/catalog">Смотреть все <ArrowRight size={17} /></Link>
          </div>
          <div className={styles.popularGrid}>
            {popular.map(place => (
              <Link className={styles.popularCard} href={`/catalog?country=${place.code}`} key={place.code}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={place.image} alt="" />
                <span className={styles.popularFlag}><CountryFlag code={place.code} size={29} /></span>
                <span className={styles.popularText}><strong>{place.name}</strong><small>{place.detail}</small></span>
                <span className={styles.popularAction}>Выбрать <ArrowRight size={15} /></span>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
