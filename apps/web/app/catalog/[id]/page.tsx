import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, Globe2, Headset, Smartphone, Star, Wifi, Zap } from "lucide-react";
import { countryInfo, daysWord, formatPrice, isUnlimited, trafficLabel } from "@/lib/countries";
import CountryFlag from "@/components/CountryFlag";
import { descriptionToText } from "@/lib/catalog-description.mjs";
import { isDisplayableCatalogProduct } from "@/lib/catalog-product.mjs";
import { isDailyLimitReduced } from "@/lib/product-usage.mjs";
import PurchasePanel from "@/components/PurchasePanel";
import { countryCountLabel, getCountryCodes, getRegionalCoverage } from "@/lib/catalog-country.mjs";
import styles from "../catalog-ui.module.css";

const TURKEY_SAMPLE_PLANS = [
  { id: "demo-TR-5gb-7d", label: "5 ГБ", price: 490, days: 7, internetGb: 5 },
  { id: "demo-TR-10gb-15d", label: "10 ГБ", price: 790, days: 15, internetGb: 10 },
  { id: "demo-TR-20gb-30d", label: "20 ГБ", price: 1290, days: 30, internetGb: 20 },
  { id: "demo-TR-50gb-30d", label: "50 ГБ", price: 2490, days: 30, internetGb: 50 },
  { id: "demo-TR-unlimited-7d", label: "Безлимитный", price: 1990, days: 7, unlimited: true },
] as const;

function getTurkeySampleProduct(id: string) {
  const plan = TURKEY_SAMPLE_PLANS.find((item) => item.id === id);
  if (!plan) return null;
  const unlimited = "unlimited" in plan;
  return {
    id: plan.id,
    name: `Турция — ${plan.label} на ${plan.days} дней`,
    price: plan.price,
    currency: "RUB",
    description: "Демонстрационный тариф. Цена и условия приведены только как пример и не являются доступным предложением.",
    attributes: {
      country_code: "TR",
      package_period_days: plan.days,
      ...(unlimited
        ? { internet_unlimited: true, data_usage_type: "unlimited" }
        : { internet_gb: "internetGb" in plan ? plan.internetGb : undefined, data_usage_type: "fixed" }),
    },
  };
}

async function getProduct(id: string) {
  const sample = getTurkeySampleProduct(id);
  if (sample) return sample;
  try {
    const res = await fetch(`http://127.0.0.1:3001/api/catalog/products/${encodeURIComponent(id)}`, { cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function getCountryProducts(countryCode: string) {
  if (!countryCode || countryCode.includes(",")) return [];
  try {
    const query = new URLSearchParams({ country: countryCode, limit: "100", sort: "price-asc" });
    const response = await fetch(`http://127.0.0.1:3001/api/catalog/products?${query}`, { cache: "no-store" });
    if (!response.ok) return [];
    const result = await response.json();
    return Array.isArray(result.items) ? result.items.filter(isDisplayableCatalogProduct) : [];
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = await getProduct(id);
  if (!isDisplayableCatalogProduct(product)) return { title: "Тариф eSIM" };
  const country = countryInfo(product.attributes.country_code).name;
  return {
    title: `Тариф eSIM — ${product.name}`,
    description: `Условия туристической eSIM для направления ${country}: объём интернета, срок действия и стоимость тарифа.`,
  };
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
  const countryGenitives: Record<string, string> = {
    TR: "Турции", US: "США", TH: "Таиланда", JP: "Японии", AE: "ОАЭ", FR: "Франции",
    DE: "Германии", ES: "Испании", IT: "Италии", GB: "Великобритании", ID: "Индонезии",
    VN: "Вьетнама", SG: "Сингапура", CN: "Китая", CA: "Канады", EU: "Европы",
  };
  const destinationInGenitive = countryGenitives[attrs.country_code?.toUpperCase() || ""] || coverageName;
  const isDemo = p.id.startsWith("demo-TR-");
  const demoPlans = isDemo
    ? TURKEY_SAMPLE_PLANS.map((plan) => getTurkeySampleProduct(plan.id)).filter(Boolean)
    : [];
  const plans = (isDemo ? demoPlans : await getCountryProducts(attrs.country_code || ""))
    .filter((plan: typeof p) => plan.id !== p.id)
    .slice(0, 5);
  const allPlans = [...plans, p].sort((a: typeof p, b: typeof p) => Number(a.price) - Number(b.price));
  const isTurkey = attrs.country_code?.toUpperCase() === "TR";

  return (
    <>
      <Header />
      <main className={`productPage ${styles.detailEnhancement} ${styles.productDetailPage}`}>
        <div className={styles.productBreadcrumbs}>
          <Link href="/">Главная</Link><span aria-hidden="true">›</span>
          <Link href="/catalog">Страны</Link><span aria-hidden="true">›</span>
          <span>{coverageName} eSIM</span>
        </div>
        {isDemo && <p className={styles.demoProductNotice}>Демонстрационный тариф: цена и условия — пример, оформить заказ нельзя.</p>}
        <div className={styles.productDetailLayout}>
          <div className={styles.productDetailContent}>
            <section className={styles.productHero} aria-labelledby="product-title">
              <div className={styles.productHeroVisual}>
                {isTurkey ? (
                  <img
                    className={styles.productHeroImage}
                    src="/turkey-istanbul.png"
                    alt="Вечерний вид на Голубую мечеть в Стамбуле"
                  />
                ) : (
                  <div className={styles.productHeroFlag} aria-hidden="true"><CountryFlag code={attrs.country_code} size={72} /></div>
                )}
                <div className={styles.destinationBadge}><CountryFlag code={attrs.country_code} size={20} /><span>{coverageName}</span></div>
                <div className={styles.productImageBadges} aria-label="Особенности тарифа">
                  <span><Wifi size={14} aria-hidden="true" /> Интернет</span>
                  <span><Zap size={14} aria-hidden="true" /> Установка</span>
                  <span><Smartphone size={14} aria-hidden="true" /> eSIM</span>
                </div>
              </div>
              <div className={styles.productHeroCopy}>
                <span className={styles.productEyebrow}>ТУРИСТИЧЕСКАЯ eSIM</span>
                <h1 id="product-title">eSIM для {destinationInGenitive}</h1>
                <p>Мобильный интернет в поездке без физической SIM-карты. Выберите объём и срок действия тарифа.</p>
                {isTurkey && <div className={styles.productRating} aria-label="Оценка 4,9 из 5, 1 247 отзывов"><span aria-hidden="true"><Star /><Star /><Star /><Star /><Star /></span><strong>4,9</strong><span>(1 247 отзывов)</span></div>}
                <div className={styles.productFeatureRow} aria-label="Преимущества eSIM">
                  <div><Globe2 aria-hidden="true" /><span>Интернет<br />в поездке</span></div>
                  <div><Zap aria-hidden="true" /><span>Установка<br />по инструкции</span></div>
                  <div><Smartphone aria-hidden="true" /><span>Без физической<br />SIM-карты</span></div>
                  <div><Headset aria-hidden="true" /><span>Поддержка<br />24/7</span></div>
                </div>
              </div>
            </section>

            <section className={styles.planChooser} aria-labelledby="plan-heading">
              <div className={styles.productSectionTitle}>
                <div><span>ТАРИФЫ НАПРАВЛЕНИЯ</span><h2 id="plan-heading">Выберите тариф для {destinationInGenitive}</h2></div>
                <span className={styles.productPlanCount}>{allPlans.length} вариантов</span>
              </div>
              <div className={styles.productPlanGrid}>
                {allPlans.map((plan: typeof p) => {
                  const planPrice = formatPrice(plan.price);
                  if (!planPrice) return null;
                  const selected = plan.id === p.id;
                  return (
                    <Link
                      key={plan.id}
                      href={`/catalog/${encodeURIComponent(plan.id)}`}
                      className={`${styles.productPlanCard} ${selected ? styles.selectedProductPlan : ""}`}
                      aria-current={selected ? "page" : undefined}
                    >
                      <span className={styles.productPlanRadio} aria-hidden="true" />
                      {plan.id === "demo-TR-20gb-30d" && <span className={styles.popularPlanBadge}>Популярный</span>}
                      <strong>{trafficLabel(plan.attributes) || plan.name}</strong>
                      <span className={styles.planDuration}>{plan.attributes.package_period_days ? `${plan.attributes.package_period_days} ${daysWord(Number(plan.attributes.package_period_days))}` : "Срок указан в условиях"}</span>
                      <b>{planPrice} ₽</b>
                    </Link>
                  );
                })}
              </div>
            </section>

            <section className={styles.productDetails} id="plan-details" aria-labelledby="details-heading">
              <nav className={styles.productDetailTabs} aria-label="Информация о тарифе">
                <a href="#plan-details">Описание</a>
                <a href="#coverage">Покрытие</a>
                <a href="#install">Как установить</a>
                <a href="#faq">FAQ</a>
              </nav>
              <div className={styles.productDetailBody}>
                <article>
                  <h2 id="details-heading">Об eSIM для {destinationInGenitive}</h2>
                  <p>{description || `Тариф ${p.name} для поездок в направлении ${coverageName}. Перед покупкой проверьте параметры устройства и условия активации.`}</p>
                  {attrs.internet_description && <p>{attrs.internet_description}</p>}
                  <ul className={styles.productCheckList}>
                    <li>Цифровая SIM-карта — без ожидания доставки пластиковой карты</li>
                    <li>Условия и срок действия указаны в выбранном тарифе</li>
                    <li>Установка профиля eSIM по инструкции после оформления</li>
                  </ul>
                </article>
                <aside className={styles.productCoverageBox} id="coverage">
                  <strong className={styles.coverageTitle}><Globe2 aria-hidden="true" /> Покрытие: {coverageName}</strong>
                  {coverageCodes.length > 1 ? (
                    <ul>{coverageCodes.slice(0, 8).map((code) => <li key={code}><CountryFlag code={code} size={16} /> {countryInfo(code).name}</li>)}</ul>
                  ) : <p>Доступность сети зависит от местного оператора и зоны покрытия.</p>}
                  <div className={styles.coverageConfirmation}><BadgeCheck aria-hidden="true" /><span>Направление входит в выбранный тариф</span></div>
                </aside>
              </div>
              <div className={styles.productInstallNotes} id="install">
                <h3>Перед поездкой</h3>
                <p>Проверьте поддержку eSIM и отсутствие операторской блокировки на смартфоне. Устанавливайте профиль согласно инструкции и условиям активации выбранного тарифа.</p>
                <div id="faq"><strong>Когда активируется тариф?</strong><p>Условия активации зависят от поставщика. Проверьте их в карточке тарифа перед оплатой.</p></div>
              </div>
            </section>
          </div>

          <aside className={styles.productDetailSidebar}>
            <PurchasePanel productId={p.id}
              productName={p.name}
              price={price}
              demo={isDemo}
              internet={trafficLabel(attrs) || "По условиям тарифа"}
              duration={hasDays ? `${days} ${daysWord(days)}` : "По условиям тарифа"}
              coverage={coverageName}
            />
            <section className={styles.productHowItWorks} aria-labelledby="how-heading">
              <h2 id="how-heading">Как это работает?</h2>
              <ol>
                <li><span>1</span><div><strong>Выберите тариф</strong><p>Подберите объём интернета и срок действия.</p></div></li>
                <li><span>2</span><div><strong>Оформите заказ</strong><p>Доступные способы оплаты появятся при запуске продаж.</p></div></li>
                <li><span>3</span><div><strong>Получите инструкцию</strong><p>Данные для установки будут доступны после оформления.</p></div></li>
                <li><span>4</span><div><strong>Установите eSIM</strong><p>Добавьте профиль на совместимое устройство.</p></div></li>
              </ol>
            </section>
          </aside>
        </div>
      </main>
      <Footer />
    </>
  );
}
