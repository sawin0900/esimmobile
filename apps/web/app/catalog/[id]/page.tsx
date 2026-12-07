import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Link from "next/link";
import { notFound } from "next/navigation";
import { countryInfo, daysWord, formatPrice, isUnlimited, trafficLabel } from "@/lib/countries";
import CountryFlag from "@/components/CountryFlag";
import { descriptionToText } from "@/lib/catalog-description.mjs";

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
  if (!p || typeof p !== "object" || Array.isArray(p) || p.error || p.id !== id ||
    typeof p.name !== "string" || p.name.trim() === "" ||
    typeof p.currency !== "string" || p.currency.toUpperCase() !== "RUB") notFound();
  const price = formatPrice(p.price);
  if (!price) notFound();

  const attrs = p.attributes || {};
  if (typeof attrs !== "object" || Array.isArray(attrs)) notFound();
  const info = countryInfo(attrs.country_code);
  const days = attrs.package_period_days;
  const hasDuration = Number.isInteger(Number(days)) && Number(days) > 0;
  const hasTraffic = (Number.isFinite(Number(attrs.internet_gb)) && Number(attrs.internet_gb) > 0) ||
    attrs.internet_unlimited === true;
  if (!hasDuration || !hasTraffic) notFound();
  const unlim = isUnlimited(attrs);
  const description = typeof p.description === "string" ? descriptionToText(p.description) : "";

  return (
    <>
      <Header />
      <main className="productPage">
        <Link href="/catalog" className="backLink">← Назад в каталог</Link>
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
              {(attrs.internet_unlimited === true || attrs.data_usage_type) && <div className="productSpec"><span>Тип тарифа</span><strong>{unlim ? "Безлимитный" : "Фиксированный объём"}</strong></div>}
              {attrs.country_code && <div className="productSpec"><span>Код покрытия</span><strong>{attrs.country_code}</strong></div>}
            </div>
            {attrs.internet_description && <div className="productDescription">{attrs.internet_description}</div>}
            {description && <div className="productDescription">{description}</div>}
          </article>
          <aside className="productBuyCard">
            <div className="productBuyPrice">{price} ₽</div>
            <Link href="/login" className="buyLink">Купить</Link>
            <p className="productBuyNote">Покупка пока не оформляется на сайте. Войдите в аккаунт, чтобы продолжить позже.</p>
          </aside>
        </div>
      </main>
      <Footer />
    </>
  );
}
