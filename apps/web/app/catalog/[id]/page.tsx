import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Link from "next/link";
import { notFound } from "next/navigation";
import { countryInfo, daysWord, formatPrice, isUnlimited, trafficLabel } from "@/lib/countries";
import CountryFlag from "@/components/CountryFlag";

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
  if (!p || p.error) notFound();
  const price = formatPrice(p.price);
  if (!price) notFound();

  const attrs = p.attributes || {};
  const info = countryInfo(attrs.country_code);
  const days = attrs.package_period_days;
  const unlim = isUnlimited(attrs);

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
            {p.description && <div className="productDescription" dangerouslySetInnerHTML={{ __html: p.description }} />}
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
