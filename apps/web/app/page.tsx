import type { Metadata } from "next";
import Header from "@/components/Header";
import HomeExperience from "@/components/HomeExperience";
import { loadCatalog } from "@/lib/catalog-loader.mjs";
import { buildCatalogUrl } from "@/lib/catalog-query.mjs";
import { isDisplayableCatalogProduct } from "@/lib/catalog-product.mjs";
import { filterHomeDestinations } from "@/lib/home-destinations.mjs";
import type { Product } from "@/components/CatalogClient";

export const metadata: Metadata = {
  title: "eSIM для путешествий по миру",
  description: "Сравните туристические eSIM по направлениям, объёму интернета и сроку действия. Подберите связь для поездки и узнайте, как установить eSIM.",
  alternates: { canonical: "/" },
};

type HomeCatalog = {
  products: Product[];
  destinations: ReturnType<typeof filterHomeDestinations>;
};

async function getHomeCatalog(): Promise<HomeCatalog> {
  try {
    const data = await loadCatalog<Product>(
      fetch,
      buildCatalogUrl("http://127.0.0.1:3001/api/catalog/products", { page: 1, limit: 100, sort: "price-asc" }),
    );
    const products = data.items.filter(isDisplayableCatalogProduct);
    return {
      products,
      destinations: filterHomeDestinations(data.meta?.popularDestinationCodes),
    };
  } catch {
    return { products: [], destinations: [] };
  }
}

export default async function Home() {
  const { products, destinations } = await getHomeCatalog();

  return (
    <>
      <Header variant="home" />
      <HomeExperience destinations={destinations} products={products} />
    </>
  );
}
