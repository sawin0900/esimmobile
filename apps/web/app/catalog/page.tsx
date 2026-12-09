import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CatalogClient, { type Product } from "@/components/CatalogClient";
import { Metadata } from "next";
import { loadCatalog } from "@/lib/catalog-loader.mjs";

export const metadata: Metadata = {
  title: "Каталог eSIM",
  description: "Каталог туристических eSIM: поиск по направлениям и фильтры по параметрам тарифов.",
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
  searchParams: Promise<{ q?: string; country?: string }>;
}) {
  const { products, meta, status } = await load();
  const params = await searchParams;
  const initialQuery = typeof params.q === "string" ? params.q : "";
  const initialCountry = typeof params.country === "string" ? params.country.toUpperCase() : "";
  return (
    <>
      <Header />
      <main className="catalogShell">
        <div className="catalogHeader">
          <div>
            <span className="sectionKicker">Международная связь</span>
            <h1>Каталог eSIM для поездок</h1>
            <p>Сравните представленные тарифы по направлению, объёму трафика, сроку действия и цене.</p>
          </div>
        </div>
        <div className="catalogLayout">
          <CatalogClient
            products={products}
            meta={meta || undefined}
            initialQuery={initialQuery}
            initialCountry={initialCountry}
            initialStatus={status}
          />
        </div>
      </main>
      <Footer />
    </>
  );
}
