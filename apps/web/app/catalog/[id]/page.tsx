import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Link from "next/link";
import { notFound } from "next/navigation";
import { countryInfo, daysWord, formatPrice, isUnlimited, trafficLabel } from "@/lib/countries";
import CountryFlag from "@/components/CountryFlag";
import { descriptionToText } from "@/lib/catalog-description.mjs";
import { isDisplayableCatalogProduct } from "@/lib/catalog-product.mjs";
import { isDailyLimitReduced } from "@/lib/product-usage.mjs";
import PurchasePanel from "@/components/PurchasePanel";
import { countryCountLabel, getCountryCodes, getRegionalCoverage } from "@/lib/catalog-country.mjs";
import styles from "../catalog-ui.module.css";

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
  const days = Number(attrs.package_period_days);
  const hasDays = Number.isFinite(days) && days > 0;
  const unlim = isUnlimited(attrs);
  const dailyLimit = isDailyLimitReduced(attrs);
  const description = typeof p.description === "string" ? descriptionToText(p.description) : "";
  const coverageCodes = getCountryCodes(attrs.country_code);
  const regionalCoverage = getRegionalCoverage(attrs.country_code, p.name);
  const coverageName = regionalCoverage?.name || countryInfo(attrs.country_code).name;
  const coverageLabel = regionalCoverage?.countryCount
    ? `${coverageName} · ${countryCountLabel(regionalCoverage.countryCount)}`
    : regionalCoverage
      ? coverageName
      : "Одна страна";

  return (
    <>
      <Header />
      <main className={`productPage ${styles.detailEnhancement}`}>
        <div className={styles.detailTopline}>
          <Link href="/catalog" className="backLink">← Назад в каталог</Link>
          <span>Каталог eSIM <span aria-hidden="true">/</span> {coverageName}</span>
        </div>
        <section className={styles.detailIntro}>
          <div className={styles.detailIntroCountry}>
            <CountryFlag code={attrs.country_code} size={62} />
            <div>
              <span className={styles.detailEyebrow}>ТУРИСТИЧЕСКАЯ eSIM</span>
              <h1>{coverageName}</h1>
              <p>{coverageLabel} · цифровая SIM-карта для поездки</p>
            </div>
          </div>
          <div className={styles.detailIntroPill}>Подробности тарифа</div>
        </section>
        <div className="productDetail">
          <article className="productDetailMain">
            <div className={styles.detailSectionHeading}>
              <span>Ваш тариф</span>
              <h2>{p.name}</h2>
              <p>Основные параметры предложения</p>
            </div>
            <div className="productSpecGrid">
              {trafficLabel(attrs) && <div className="productSpec"><span>◉ Интернет</span><strong>{trafficLabel(attrs)}</strong></div>}
              {hasDays && <div className="productSpec"><span>◷ Срок действия</span><strong>{days} {daysWord(days)}</strong></div>}
              {(attrs.internet_unlimited === true || attrs.data_usage_type) && <div className="productSpec"><span>◇ Тип тарифа</span><strong>{dailyLimit ? "Ежедневный лимит" : unlim ? "Безлимитный" : "Фиксированный объём"}</strong></div>}
              {attrs.country_code && <div className="productSpec"><span>⌖ География действия</span><strong>{coverageLabel}</strong></div>}
            </div>
            {coverageCodes.length > 1 && (
              <details className={styles.coverageCountries}>
                <summary>Страны покрытия <span>{countryCountLabel(coverageCodes.length)}</span></summary>
                <ul>
                  {coverageCodes.map((code) => (
                    <li key={code}>
                      <CountryFlag code={code} size={16} />
                      <span>{countryInfo(code).name}</span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
            {attrs.internet_description && <div className="productDescription"><strong>Особенности интернета</strong><p>{attrs.internet_description}</p></div>}
            {description && <div className="productDescription"><strong>Описание тарифа</strong><p>{description}</p></div>}
            <div className={styles.detailBeforeTrip}>
              <strong>Перед поездкой</strong>
              <ul>
                <li>Проверьте, поддерживает ли ваша модель смартфона eSIM.</li>
                <li>Убедитесь, что устройство не заблокировано оператором.</li>
                <li>Перед установкой ознакомьтесь с условиями активации конкретного тарифа.</li>
              </ul>
              <p>Покрытие и параметры тарифа зависят от страны и условий поставщика.</p>
            </div>
          </article>
          <PurchasePanel productId={p.id} price={price} />
        </div>
      </main>
      <Footer />
    </>
  );
}
