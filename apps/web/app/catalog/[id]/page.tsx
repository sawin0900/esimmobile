import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Link from "next/link";
import { notFound } from "next/navigation";
import { countryInfo, daysWord, formatPrice, isUnlimited, trafficLabel } from "@/lib/countries";
import CountryFlag from "@/components/CountryFlag";
import { descriptionToText } from "@/lib/catalog-description.mjs";
import { isDisplayableCatalogProduct } from "@/lib/catalog-product.mjs";
import { isDailyLimitReduced } from "@/lib/product-usage.mjs";

async function getProduct(id: string) {
  try {
    const res = await fetch(`http://127.0.0.1:3001/api/catalog/products/${encodeURIComponent(id)}`, { cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await getProduct(id);
  if (!isDisplayableCatalogProduct(p) || p.id !== id || p.error) notFound();
  const price = formatPrice(p.price);
  if (!price) notFound();

  const attrs = p.attributes;
  const info = countryInfo(attrs.country_code);
  const days = Number(attrs.package_period_days);
  const unlim = isUnlimited(attrs);
  const dailyLimit = isDailyLimitReduced(attrs);
  const internetDescription = typeof attrs.internet_description === "string" ? descriptionToText(attrs.internet_description) : "";
  const description = typeof p.description === "string" ? descriptionToText(p.description) : "";

  return (
    <>
      <Header />
      <main className="productPage">
        <Link href="/catalog" className="backLink">← Вернуться в каталог</Link>
        <div className="productDetail">
          <article className="productDetailMain">
            <div className="productDetailCountry">
              <CountryFlag code={attrs.country_code} size={52} />
              <h1>{info.name}</h1>
            </div>
            <p className="productDetailName">{p.name}</p>
            <div className="productSpecGrid">
              {trafficLabel(attrs) && <div className="productSpec"><span>Интернет</span><strong>{trafficLabel(attrs)}</strong></div>}
              {days != null && <div className="productSpec"><span>Срок действия</span><strong>{days} {daysWord(days)}</strong></div>}
              {(attrs.internet_unlimited === true || attrs.data_usage_type) && <div className="productSpec"><span>Тип тарифа</span><strong>{dailyLimit ? "Ежедневный лимит" : unlim ? "Безлимитный" : "Пакет с фиксированным объёмом"}</strong></div>}
              {attrs.country_code && <div className="productSpec"><span>Код страны или региона</span><strong>{attrs.country_code}</strong></div>}
            </div>
            {internetDescription && <div className="productDescription">{internetDescription}</div>}
            {description && <div className="productDescription">{description}</div>}
          </article>
          <aside className="productBuyCard">
            <div className="productBuyPrice">{price} ₽</div>
            <button type="button" className="disabledBuy" disabled aria-describedby="purchase-status">
              Оформление недоступно
            </button>
            <p className="productBuyNote" id="purchase-status">
              Стоимость указана по данным каталога. Заказ и оплата на сайте отключены.
            </p>
          </aside>
        </div>
      </main>
      <Footer />
    </>
  );
}
