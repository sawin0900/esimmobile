import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CatalogClient, { type Product } from "@/components/CatalogClient";
import type { Metadata } from "next";
import Image from "next/image";
import styles from "./catalog-ui.module.css";
import { loadCatalog } from "@/lib/catalog-loader.mjs";
import { buildCatalogUrl } from "@/lib/catalog-query.mjs";

export const metadata: Metadata = {
  title: "Каталог eSIM для поездок",
  description: "Сравните туристические eSIM по странам, объёму интернета, сроку и цене. Каталог для ознакомления, оплата пока отключена.",
  alternates: { canonical: "/catalog" },
};

async function load(query: { q?: string; country?: string; scope?: "all" | "country" | "region" }) {
  try {
    const data = await loadCatalog<Product>(
      fetch,
      buildCatalogUrl("http://127.0.0.1:3001/api/catalog/products", { ...query, page: 1, limit: 24 }),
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
  searchParams: Promise<{ q?: string; country?: string; scope?: string }>;
}) {
  const params = await searchParams;
  const initialQuery = typeof params.q === "string" ? params.q : "";
  const initialCountry = typeof params.country === "string" ? params.country.toUpperCase() : "";
  const initialScope = params.scope === "region" || params.scope === "country" ? params.scope : "all";
  const { products, meta, status } = await load({ q: initialQuery, country: initialCountry, scope: initialScope });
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
          initialStatus={status}
        />
        <section className={styles.catalogBenefits} aria-label="Возможности каталога">
          <div><strong>Выберите направление</strong><span>Одна страна, несколько стран или регион</span></div>
          <div><strong>Сравните интернет</strong><span>Фиксированный объём или безлимитный тариф</span></div>
          <div><strong>Проверьте срок</strong><span>Сравнивайте срок действия до оформления</span></div>
          <div><strong>Смотрите цену</strong><span>Стоимость тарифа указана в рублях</span></div>
        </section>
      </main>
      <Footer />
    </>
  );
}
