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
      <main className="max-w-6xl mx-auto px-4 py-10">
        <h1 className="text-3xl font-bold mb-2">Каталог eSIM</h1>
        <p className="text-slate-600 mb-6">Выберите тариф по стране, объёму и цене</p>
        <CatalogClient products={products} meta={meta || undefined} />
      </main>
      <Footer />
    </>
  );
}
