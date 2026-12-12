"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarDays, Flame, Globe2, Headphones, Home, Infinity, LockKeyhole, Minus, Plus, ShieldCheck, ShoppingBag, Signal, Trash2, Wifi, Zap } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CountryFlag from "@/components/CountryFlag";
import { useCart } from "@/components/CartProvider";
import type { Product } from "@/components/CatalogClient";
import { countryInfo, daysWord, formatPrice, trafficLabel } from "@/lib/countries";
import { loadCatalog } from "@/lib/catalog-loader.mjs";
import { buildCatalogUrl } from "@/lib/catalog-query.mjs";
import styles from "./cart.module.css";

const rubles = (value: number) => new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", maximumFractionDigits: 0 }).format(value);

const covers: Record<string, string> = {
  TR: "/images/catalog/TR.png", AE: "/images/catalog/AE.png", TH: "/images/catalog/TH.png",
  EG: "/images/catalog/EG.png", VN: "/images/catalog/VN.png", FR: "/images/catalog/FR.png",
  JP: "/images/catalog/JP.png", US: "/images/catalog/US.png", DE: "/images/catalog/DE.png",
};

function coverFor(code: string) { return covers[code] || "/images/mountains.jpg"; }

export default function CartPage() {
  const { items, ready, count, total, setQuantity, removeItem, addItem } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [catalogReady, setCatalogReady] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    loadCatalog<Product>(fetch, buildCatalogUrl("/api/catalog/products", { page: 1, limit: 48, sort: "price-asc" }), { signal: controller.signal })
      .then(data => setProducts(data.items.filter(product => !product.id.startsWith("demo-") && Number(product.price) > 0)))
      .catch(() => setProducts([]))
      .finally(() => setCatalogReady(true));
    return () => controller.abort();
  }, []);

  const suggestions = useMemo(() => {
    const selected = new Set(items.map(item => item.productId));
    const seen = new Set<string>();
    return products.filter(product => {
      const code = String(product.attributes.country_code || "");
      if (!code || selected.has(product.id) || seen.has(code)) return false;
      seen.add(code);
      return true;
    }).slice(0, 4);
  }, [items, products]);

  return (
    <>
      <Header />
      <main className={styles.page}>
        <div className={styles.breadcrumbs}>
          <Link href="/"><Home size={17} /></Link><span>Каталог</span><span className={styles.chevron}>›</span><strong>Корзина</strong>
        </div>
        <div className={styles.heading}>
          <div><h1>Корзина</h1><p>Соберите несколько тарифов для одной поездки или разных направлений.</p></div>
          <span className={styles.count}>{count} {count === 1 ? "тариф" : count > 1 && count < 5 ? "тарифа" : "тарифов"}</span>
        </div>

        {!ready ? <div className={styles.empty}>Загружаем корзину…</div> : items.length === 0 ? (
          <section className={styles.empty}>
            <span className={styles.emptyIcon}><ShoppingBag size={30} /></span>
            <h2>В корзине пока пусто</h2><p>Выберите тарифы в каталоге и они появятся здесь.</p>
            <Link href="/catalog" className={styles.primary}>Перейти в каталог</Link>
          </section>
        ) : (
          <div className={styles.layout}>
            <section className={styles.items} aria-label="Тарифы в корзине">
              {items.map(item => {
                const code = Object.keys(covers).find(key => item.destination.toLowerCase().includes(countryInfo(key).name.toLowerCase())) || "";
                const countryCode = code || (item.destination.toLowerCase().includes("реюньон") ? "FR" : "GLOBAL");
                return (
                  <article className={styles.item} key={item.productId}>
                    <div className={styles.destinationPhoto}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={coverFor(countryCode)} alt="" />
                      <span className={styles.flag}><CountryFlag code={countryCode} size={29} /></span>
                    </div>
                    <div className={styles.info}>
                      <h2>{item.destination}</h2><p>{item.productName}</p>
                      <div className={styles.specs}>
                        <span><Zap size={17} />{item.internet}</span>
                        <span><CalendarDays size={17} />{item.duration}</span>
                        <span><Signal size={17} />4G / 5G</span>
                      </div>
                    </div>
                    <strong className={styles.price}>{rubles(item.price)}</strong>
                    <div className={styles.controls}>
                      <button type="button" aria-label="Уменьшить количество" onClick={() => setQuantity(item.productId, item.quantity - 1)} disabled={item.quantity <= 1}><Minus size={18} /></button>
                      <span>{item.quantity}</span>
                      <button type="button" aria-label="Увеличить количество" onClick={() => setQuantity(item.productId, item.quantity + 1)} disabled={item.quantity >= 10}><Plus size={18} /></button>
                    </div>
                    <button type="button" className={styles.remove} onClick={() => removeItem(item.productId)} aria-label={`Удалить ${item.productName}`}><Trash2 size={20} /></button>
                  </article>
                );
              })}
            </section>
            <aside className={styles.summary}>
              <h2><ShoppingBag size={34} />Ваш заказ</h2>
              <div className={styles.line}><span>Тарифов</span><strong>{count}</strong></div>
              <div className={styles.total}><span>Итого</span><strong>{rubles(total)}</strong></div>
              <button type="button" className={styles.checkout} disabled>Перейти к оформлению <ArrowRight size={20} /></button>
              <div className={styles.payment}><LockKeyhole size={18} />Безопасная оплата <span className={styles.paymentMarks}><b>МИР</b><b>VISA</b><b>●●</b></span></div>
              <p className={styles.disabledNote}><ShieldCheck size={14} /> Оплата и оформление пока отключены. Кнопка станет доступна после запуска приёма заказов.</p>
            </aside>
          </div>
        )}

        <section className={styles.benefits} aria-label="Преимущества eSIM Mobile">
          <div><Zap /><p><strong>Мгновенная активация</strong><small>eSIM на email сразу после оплаты</small></p></div>
          <div><ShieldCheck /><p><strong>Надёжные тарифы</strong><small>От проверенных партнёров</small></p></div>
          <div><Headphones /><p><strong>Поддержка 24/7</strong><small>Поможем на любом этапе</small></p></div>
          <div><Globe2 /><p><strong>Более 200 стран</strong><small>Интернет по всему миру</small></p></div>
        </section>

        <section className={styles.popular}>
          <div className={styles.popularHeading}>
            <div><h2><Flame size={30} />Популярные тарифы</h2><p>Добавьте ещё один тариф к вашей поездке</p></div>
            <Link href="/catalog">Смотреть все <ArrowRight size={18} /></Link>
          </div>
          {!catalogReady ? <div className={styles.loading}>Загружаем актуальные тарифы…</div> : suggestions.length > 0 ? (
            <div className={styles.popularGrid}>
              {suggestions.map(product => {
                const code = String(product.attributes.country_code || "");
                const destination = countryInfo(code).name;
                const days = Number(product.attributes.package_period_days) || 1;
                const internet = trafficLabel(product.attributes) || "По условиям тарифа";
                return (
                  <article className={styles.popularCard} key={product.id}>
                    <Link href={`/catalog/${encodeURIComponent(product.id)}`} className={styles.popularImage}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={coverFor(code)} alt="" />
                      <span><CountryFlag code={code} size={34} /></span>
                    </Link>
                    <div className={styles.popularInfo}>
                      <strong>{destination}</strong><small>{internet} · {days} {daysWord(days)}</small>
                      <b>{formatPrice(product.price)} ₽</b>
                    </div>
                    <button type="button" className={styles.add} aria-label={`Добавить тариф для направления ${destination}`} onClick={() => addItem({ productId: product.id, productName: product.name, price: Number(product.price), destination, internet, duration: `${days} ${daysWord(days)}` })}><Plus size={23} /></button>
                  </article>
                );
              })}
            </div>
          ) : <p className={styles.noSuggestions}>Сейчас нет дополнительных тарифов для рекомендаций. Посмотрите весь каталог.</p>}
        </section>
      </main>
      <Footer />
    </>
  );
}
