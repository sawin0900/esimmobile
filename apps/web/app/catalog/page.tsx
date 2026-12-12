import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CatalogClient, { type Product } from "@/components/CatalogClient";
import type { Metadata } from "next";
import Image from "next/image";
import { Globe2, Headset, ShieldCheck, Zap } from "lucide-react";
import styles from "./catalog-ui.module.css";
import { loadCatalog } from "@/lib/catalog-loader.mjs";
import { buildCatalogUrl } from "@/lib/catalog-query.mjs";

export const metadata: Metadata = {
  title: "Каталог eSIM для поездок",
  description: "Сравните туристические eSIM по странам, объёму интернета, сроку и цене. Каталог для ознакомления, оплата пока отключена.",
  alternates: { canonical: "/catalog" },
};

async function load(query: { q?: string; country?: string; scope?: "all" | "country" | "region"; page?: number }) {
  try {
    const data = await loadCatalog<Product>(
      fetch,
      buildCatalogUrl("http://127.0.0.1:3001/api/catalog/products", { ...query, page: query.page ?? 1, limit: 24 }),
    );
    return {
      products: data.items,
      meta: data.meta,
      status: "success" as const,
    };
  } catch {
    return { products: [], meta: null, status: "error" as const };
  }
}

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; country?: string; scope?: string; page?: string }>;
}) {
  const params = await searchParams;
  const initialQuery = typeof params.q === "string" ? params.q : "";
  const initialCountry = typeof params.country === "string" ? params.country.toUpperCase() : "";
  const initialScope = params.scope === "region" || params.scope === "country" ? params.scope : "all";
  const parsedPage = typeof params.page === "string" && /^[1-9]\\d*$/.test(params.page) ? Number(params.page) : 1;
  const initialPage = Number.isSafeInteger(parsedPage) ? parsedPage : 1;
  const { products, meta, status } = await load({ q: initialQuery, country: initialCountry, scope: initialScope, page: initialPage });
  return (
    <>
      <Header />
      <main className={`${styles.catalogPage} catalogShell`}>
        <section className={styles.catalogHero} aria-labelledby="catalog-title">
          <div className={styles.catalogHeroImage} aria-hidden="true">
            <Image src="/images/catalog-hero.png" alt="" fill priority sizes="(max-width: 900px) 100vw, 1400px" />
          </div>
          <div className={styles.catalogHeroContent}>
            <span className={styles.catalogEyebrow}>Международная связь</span>
            <h1 id="catalog-title">Каталог eSIM</h1>
            <p>Выберите страну, регион или глобальный тариф и сравните реальные предложения для поездки.</p>
            <div className={styles.catalogHeroTags} aria-label="Варианты покрытия">
              <span>Страна</span><span>Регион</span><span>Весь мир</span>
            </div>
          </div>
        </section>
        <CatalogClient
          products={products}
          meta={meta || undefined}
          initialQuery={initialQuery}
          initialCountry={initialCountry}
          initialScope={initialScope}
          initialPage={initialPage}
          initialStatus={status}
        />
        <section className={styles.catalogBenefits} aria-label="Преимущества eSIM Mobile">
          <div className={styles.catalogBenefit}>
            <Globe2 aria-hidden="true" />
            <p><strong>200+ стран и регионов</strong><span>Интернет по всему миру</span></p>
          </div>
          <div className={styles.catalogBenefit}>
            <Zap aria-hidden="true" />
            <p><strong>Мгновенная доставка</strong><span>eSIM на email за минуты</span></p>
          </div>
          <div className={styles.catalogBenefit}>
            <ShieldCheck aria-hidden="true" />
            <p><strong>Безопасная оплата</strong><span>Надёжные платёжные методы</span></p>
          </div>
          <div className={styles.catalogBenefit}>
            <Headset aria-hidden="true" />
            <p><strong>Поддержка 24/7</strong><span>Помощь в любое время</span></p>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
