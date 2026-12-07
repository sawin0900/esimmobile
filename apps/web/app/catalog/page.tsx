import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CatalogClient, { type Product } from "@/components/CatalogClient";
import { Metadata } from "next";
import { loadCatalog } from "@/lib/catalog-loader.mjs";

export const metadata: Metadata = {
  title: "Каталог eSIM",
  description: "Туристические eSIM с фильтрами по странам, объёму и цене.",
  alternates: { canonical: "/catalog" },
};

async function load() {
  try {
    const data = await loadCatalog<Product>(fetch, "http://127.0.0.1:3001/api/catalog/products");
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
  searchParams: Promise<{ q?: string }>;
}) {
  const { products, meta, status } = await load();
  const params = await searchParams;
  const initialQuery = typeof params.q === "string" ? params.q : "";
  return (
    <>
      <Header />
      <main className="catalogShell">
        <div className="catalogHeader">
          <div>
            <span className="sectionKicker">Международная связь</span>
            <h1>Выберите интернет для путешествия</h1>
            <p>Сравните реальные тарифы и найдите подходящий пакет для поездки</p>
          </div>
        </div>
        <div className="catalogLayout">
          <CatalogClient
            products={products}
            meta={meta || undefined}
            initialQuery={initialQuery}
            initialStatus={status}
          />
        </div>
      </main>
      <Footer />
    </>
  );
}
