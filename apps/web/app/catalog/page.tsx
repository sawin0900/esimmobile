import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CatalogClient from "@/components/CatalogClient";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Каталог eSIM",
  description: "Туристические eSIM с фильтрами по странам, объёму и цене.",
  alternates: { canonical: "/catalog" },
};

async function load() {
  try {
    const res = await fetch("http://127.0.0.1:3001/api/catalog/products", { cache: "no-store" });
    if (!res.ok) return { products: [], meta: null, status: "error" as const };
    const data = await res.json();
    return {
      products: data.items || [],
      meta: { fetched: data.fetched, excluded: data.excluded },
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
