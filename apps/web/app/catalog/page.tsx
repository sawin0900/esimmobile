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
    if (!res.ok) return { products: [], meta: null };
    const data = await res.json();
    return {
      products: data.items || [],
      meta: { fetched: data.fetched, excluded: data.excluded },
    };
  } catch {
    return { products: [], meta: null };
  }
}

export default async function CatalogPage() {
  const { products, meta } = await load();
  return (
    <>
      <Header />
      <main className="catalogShell">
        <div className="catalogHeader">
          <div>
            <span className="sectionKicker">Международная связь</span>
            <h1>Каталог eSIM</h1>
            <p>Выберите тариф для следующей поездки</p>
          </div>
        </div>
        <div className="catalogLayout">
          <CatalogClient products={products} meta={meta || undefined} />
        </div>
      </main>
      <Footer />
    </>
  );
}
