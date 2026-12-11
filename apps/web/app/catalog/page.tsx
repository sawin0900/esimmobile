import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CatalogClient, { type Product } from "@/components/CatalogClient";
import { Metadata } from "next";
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
            initialScope={initialScope}
            initialStatus={status}
          />
        </div>
      </main>
      <Footer />
    </>
  );
}
