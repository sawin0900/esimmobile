"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, Database, Flame, Globe2, Grid2X2, Landmark, MapPin, Moon, Search } from "lucide-react";
import { countryInfo, daysWord, formatPrice, trafficLabel } from "@/lib/countries";
import CountryFlag from "@/components/CountryFlag";
import { loadCatalog } from "@/lib/catalog-loader.mjs";
import { buildCatalogUrl } from "@/lib/catalog-query.mjs";
import { isDisplayableCatalogProduct } from "@/lib/catalog-product.mjs";
import { useCart } from "@/components/CartProvider";
import {
  countryCountLabel,
  getRegionalCoverage,
} from "@/lib/catalog-country.mjs";
import styles from "@/app/catalog/catalog-ui.module.css";

const PAGE_SIZE = 24;
const POPULAR_DESTINATIONS = [
  { code: "TR", name: "Турция" },
  { code: "AE", name: "ОАЭ" },
  { code: "TH", name: "Таиланд" },
  { code: "EU", name: "Европа" },
  { code: "US", name: "США" },
  { code: "GE", name: "Грузия" },
  { code: "JP", name: "Япония" },
  { code: "MV", name: "Мальдивы" },
  { code: "CN", name: "Китай" },
  { code: "VN", name: "Вьетнам" },
  { code: "IN", name: "Индия" },
  { code: "EG", name: "Египет" },
  { code: "GB", name: "Великобритания" },
  { code: "FR", name: "Франция" },
  { code: "DE", name: "Германия" },
  { code: "IT", name: "Италия" },
  { code: "ES", name: "Испания" },
  { code: "CH", name: "Швейцария" },
  { code: "CA", name: "Канада" },
];

const DESTINATION_GROUPS = [
  { id: "all", label: "Все", icon: Grid2X2, codes: [] as string[] },
  { id: "popular", label: "Популярные", icon: Flame, codes: [] as string[] },
  { id: "europe", label: "Европа", icon: Globe2, codes: ["EU", "AL", "AD", "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IS", "IE", "IT", "LV", "LI", "LT", "LU", "MT", "MC", "ME", "NL", "MK", "NO", "PL", "PT", "RO", "SM", "RS", "SK", "SI", "ES", "SE", "CH", "UA", "GB"] },
  { id: "asia", label: "Азия", icon: MapPin, codes: ["AF", "AM", "AZ", "BH", "BD", "BT", "BN", "KH", "CN", "GE", "HK", "IN", "ID", "IR", "IQ", "IL", "JP", "JO", "KZ", "KW", "KG", "LA", "LB", "MO", "MY", "MV", "MN", "MM", "NP", "KP", "OM", "PK", "PS", "PH", "QA", "SA", "SG", "KR", "LK", "TW", "TJ", "TH", "TL", "TR", "TM", "AE", "UZ", "VN", "YE"] },
  { id: "americas", label: "Америка", icon: Globe2, codes: ["AG", "AR", "BS", "BB", "BZ", "BO", "BR", "CA", "CL", "CO", "CR", "CU", "DM", "DO", "EC", "SV", "GD", "GT", "GY", "HT", "HN", "JM", "MX", "NI", "PA", "PY", "PE", "KN", "LC", "VC", "SR", "TT", "US", "UY", "VE"] },
  { id: "middle-east", label: "Ближний Восток", icon: Moon, codes: ["BH", "EG", "IR", "IQ", "IL", "JO", "KW", "LB", "OM", "PS", "QA", "SA", "SY", "TR", "AE", "YE"] },
  { id: "other", label: "Другое", icon: Landmark, codes: [] as string[] },
] as const;

const DESTINATION_COVERS: Record<string, string> = {
  TR: "/images/catalog/TR.png",
  US: "/images/catalog/US.png",
  TH: "/images/catalog/TH.png",
  JP: "/images/catalog/JP.png",
  AE: "/images/catalog/AE.png",
  FR: "/images/catalog/FR.png",
  DE: "/images/catalog/DE.png",
  ES: "/images/catalog/ES.png",
  IT: "/images/catalog/IT.png",
  GB: "/images/catalog/GB.png",
  ID: "/images/catalog/ID.png",
  VN: "/images/catalog/VN.png",
  SG: "/images/catalog/SG.png",
  CN: "/images/catalog/CN.png",
  CA: "/images/catalog/CA.png",
};

function DestinationCover({ code, name }: { code?: string; name: string }) {
  const countryCode = code?.split(",")[0]?.trim().toUpperCase() || "";
  const localCover = DESTINATION_COVERS[countryCode];
  const [imageFailed, setImageFailed] = useState(false);
  const coverSrc = localCover || (!imageFailed && countryCode ? `/api/catalog/country-image?code=${encodeURIComponent(countryCode)}&v=2` : null);

  if (!coverSrc) {
    return <div className={styles.planCoverFallback} aria-hidden="true"><CountryFlag code={countryCode} size={54} /></div>;
  }

  return (
    <Image
      src={coverSrc}
      alt=""
      fill
      unoptimized={!localCover}
      sizes="(max-width: 520px) 50vw, (max-width: 820px) 33vw, (max-width: 1100px) 25vw, 20vw"
      onError={() => setImageFailed(true)}
      aria-label={`${name} — фотография направления`}
    />
  );
}

type CatalogMeta = {
  total?: number;
  catalogTotal?: number;
  page?: number;
  pageSize?: number;
  pageCount?: number;
  countryCodes?: string[];
  popularDestinationCodes?: string[];
  fetched?: number;
  excluded?: number;
};

export type Product = {
  id: string;
  name: string;
  price: string | number;
  currency: string;
  attributes: {
    internet_gb?: string | number;
    package_period_days: string | number;
    country_code?: string;
    data_usage_type?: string;
    internet_unlimited?: boolean;
    internet_description?: string;
  };
  deliveryType?: string;
  description?: string;
};

const DEMO_PRODUCTS: Product[] = [
  ["TR", "Турция", 490, 5, 7], ["US", "США", 690, 10, 30], ["TH", "Таиланд", 450, 5, 7],
  ["JP", "Япония", 590, 10, 15], ["AE", "ОАЭ", 690, 10, 15], ["FR", "Франция", 590, 10, 15],
  ["DE", "Германия", 590, 10, 15], ["ES", "Испания", 550, 10, 15], ["IT", "Италия", 590, 10, 15],
  ["GB", "Великобритания", 690, 10, 15], ["ID", "Индонезия", 490, 5, 7], ["VN", "Вьетнам", 450, 5, 7],
  ["SG", "Сингапур", 690, 10, 15], ["CN", "Китай", 550, 10, 15], ["CA", "Канада", 790, 10, 15],
].map(([country_code, name, price, internet_gb, package_period_days]) => ({
  id: `demo-${country_code}`,
  name: `Туристическая eSIM — ${name}`,
  price: Number(price),
  currency: "RUB",
  attributes: {
    country_code: String(country_code),
    internet_gb: Number(internet_gb),
    package_period_days: Number(package_period_days),
    data_usage_type: "fixed",
  },
}));

function SkeletonCard() {
  return (
    <article className={`productCard productCardModern ${styles.cardEnhancement}`} aria-hidden="true" style={{ pointerEvents: "none" }}>
      <div className="productCardTop">
        <div className="productCountry">
          <div style={{ width: 38, height: 38, borderRadius: 8, background: "#e5e7eb" }} />
          <div>
            <div style={{ height: 16, width: 100, background: "#e5e7eb", borderRadius: 4, marginBottom: 4 }} />
            <div style={{ height: 12, width: 70, background: "#f3f4f6", borderRadius: 4 }} />
          </div>
        </div>
        <div style={{ height: 22, width: 64, background: "#e5e7eb", borderRadius: 12 }} />
      </div>
      <div style={{ height: 14, width: "80%", background: "#f3f4f6", borderRadius: 4, margin: "8px 0" }} />
      <div style={{ height: 12, width: "50%", background: "#f3f4f6", borderRadius: 4, marginBottom: 12 }} />
      <div style={{ height: 40, background: "#f9fafb", borderRadius: 8, marginBottom: 8 }} />
      <div style={{ height: 32, background: "#f9fafb", borderRadius: 8 }} />
      <div className="productFooter productFooterModern" style={{ marginTop: 12 }}>
        <div>
          <div style={{ height: 12, width: 80, background: "#f3f4f6", borderRadius: 4, marginBottom: 4 }} />
          <div style={{ height: 20, width: 50, background: "#e5e7eb", borderRadius: 4 }} />
        </div>
        <div style={{ height: 32, width: 90, background: "#e5e7eb", borderRadius: 8 }} />
      </div>
    </article>
  );
}

export default function CatalogClient({
  products,
  meta,
  initialQuery = "",
  initialCountry = "",
  initialScope = "all",
  initialPage = 1,
  initialStatus = "success",
}: {
  products: Product[];
  meta?: CatalogMeta;
  initialQuery?: string;
  initialCountry?: string;
  initialScope?: "all" | "country" | "region";
  initialPage?: number;
  initialStatus?: "success" | "error";
}) {
  const { addItem } = useCart();
  const [catalogProducts, setCatalogProducts] = useState<Product[]>(products);
  const [catalogMeta, setCatalogMeta] = useState(meta);
  const [loadStatus, setLoadStatus] = useState<"loading" | "success" | "error">(initialStatus);
  const [isRetrying, setIsRetrying] = useState(false);
  const [q, setQ] = useState(initialQuery);
  const [country, setCountry] = useState(initialCountry.toUpperCase());
  const [scope, setScope] = useState<"all" | "country" | "region">(initialScope);
  const [destinationGroup, setDestinationGroup] = useState("all");
  const [type, setType] = useState<"all" | "normal" | "unlimited">("all");
  const [sort, setSort] = useState<"price-asc" | "price-desc" | "gb-desc" | "days-desc">("price-asc");
  const [minGb, setMinGb] = useState("");
  const [maxGb, setMaxGb] = useState("");
  const [minDays, setMinDays] = useState("");
  const [maxDays, setMaxDays] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [page, setPage] = useState(initialPage);
  const [retryCount, setRetryCount] = useState(0);
  const firstRequest = useRef(true);
  const filterPanelRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const panel = filterPanelRef.current;
    if (!panel) return;
    const desktop = window.matchMedia("(min-width: 821px)");
    const syncPanel = () => { panel.open = desktop.matches; };
    syncPanel();
    desktop.addEventListener("change", syncPanel);
    return () => desktop.removeEventListener("change", syncPanel);
  }, []);

  const retryLoading = () => {
    setIsRetrying(true);
    setLoadStatus("loading");
    setRetryCount((count) => count + 1);
  };

  const requestUrl = buildCatalogUrl("/api/catalog/products", {
    page,
    limit: PAGE_SIZE,
    q,
    country,
    scope,
    type,
    minGb,
    maxGb,
    minDays,
    maxDays,
    minPrice,
    maxPrice,
    sort,
  });

  useEffect(() => {
    if (firstRequest.current) {
      firstRequest.current = false;
      return;
    }

    const controller = new AbortController();
    setLoadStatus("loading");
    loadCatalog<Product>(fetch, requestUrl, { signal: controller.signal }).then((data) => {
      setCatalogProducts(data.items);
      setCatalogMeta(data.meta);
      setLoadStatus("success");
      setIsRetrying(false);
    }).catch(() => {
      if (controller.signal.aborted) return;
      setLoadStatus("error");
      setIsRetrying(false);
    });

    return () => controller.abort();
  }, [requestUrl, retryCount]);

  const uniqueProducts = useMemo(() => {
    const seen = new Set<string>();
    return catalogProducts.filter((product) => {
      if (!isDisplayableCatalogProduct(product) || seen.has(product.id)) return false;
      seen.add(product.id);
      return true;
    });
  }, [catalogProducts]);

  const countries = useMemo(() => {
    return catalogMeta?.countryCodes?.length
      ? catalogMeta.countryCodes
      : DEMO_PRODUCTS.map((product) => product.attributes.country_code || "").filter(Boolean);
  }, [catalogMeta]);

  const popularDestinations = useMemo(() => {
    const availableCodes = catalogMeta?.popularDestinationCodes?.length
      ? catalogMeta.popularDestinationCodes
      : DEMO_PRODUCTS.map((product) => product.attributes.country_code || "");
    const available = new Set(availableCodes);
    return POPULAR_DESTINATIONS.filter((destination) => available.has(destination.code));
  }, [catalogMeta]);

  const groupedDestinations = useMemo(() => {
    const group = DESTINATION_GROUPS.find((item) => item.id === destinationGroup);
    if (!group || group.id === "all" || group.id === "popular") return popularDestinations;
    if (group.id === "other") {
      const knownCodes = new Set<string>(DESTINATION_GROUPS.flatMap((item) => [...item.codes]));
      return countries.filter((code) => !knownCodes.has(code)).map((code) => ({ code, name: countryInfo(code).name }));
    }
    const codes = new Set<string>(group.codes);
    return popularDestinations.filter((destination) => codes.has(destination.code));
  }, [countries, destinationGroup, popularDestinations]);

  const total = catalogMeta?.total ?? uniqueProducts.length;
  const catalogTotal = catalogMeta?.catalogTotal ?? uniqueProducts.length;
  const pageCount = Math.max(1, catalogMeta?.pageCount ?? Math.ceil(total / PAGE_SIZE));
  const visibleProducts = uniqueProducts;

  // Keep the current catalog page shareable and restorable after a browser refresh.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (page > 1) url.searchParams.set("page", String(page));
    else url.searchParams.delete("page");
    window.history.replaceState(window.history.state, "", url);
  }, [page]);

  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  const reset = () => {
    setPage(1);
    setQ(""); setCountry(""); setScope("all"); setType("all"); setSort("price-asc");
    setMinGb(""); setMaxGb(""); setMinDays(""); setMaxDays(""); setMinPrice(""); setMaxPrice("");
  };

  const activeFilterCount = [
    Boolean(q.trim()), Boolean(country), scope !== "all", type !== "all",
    Boolean(minGb), Boolean(maxGb), Boolean(minDays), Boolean(maxDays), Boolean(minPrice), Boolean(maxPrice),
  ].filter(Boolean).length;
  const hasFilters = activeFilterCount > 0 || sort !== "price-asc";
  const pageNumbers: Array<number | "ellipsis"> = pageCount <= 6
    ? Array.from({ length: pageCount }, (_, index) => index + 1)
    : page <= 3
      ? [1, 2, 3, 4, 5, "ellipsis", pageCount]
      : page >= pageCount - 2
        ? [1, "ellipsis", pageCount - 4, pageCount - 3, pageCount - 2, pageCount - 1, pageCount]
        : [1, "ellipsis", page - 1, page, page + 1, "ellipsis", pageCount];

  return (
    <div className={styles.catalogDiscovery}>
      <section className={styles.destinationPicker} aria-label="Поиск и выбор направления">
        <div className={styles.destinationPickerTop}>
          <form className={styles.catalogSearch} onSubmit={event => { event.preventDefault(); setPage(1); }}>
            <Search size={20} aria-hidden="true" />
            <input
              type="search"
              value={q}
              onChange={e => { setPage(1); setQ(e.target.value); }}
              placeholder="Найдите страну, регион или тариф..."
              aria-label="Поиск страны, региона или тарифа"
            />
            {q && <button className={styles.clearSearch} type="button" onClick={() => { setPage(1); setQ(""); }} aria-label="Очистить поиск">×</button>}
            <button className={styles.submitSearch} type="submit">Найти <ArrowRight size={15} aria-hidden="true" /></button>
          </form>
          <nav className={styles.destinationGroups} aria-label="Категории направлений">
            {DESTINATION_GROUPS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className={destinationGroup === id ? styles.destinationGroupActive : ""}
                aria-pressed={destinationGroup === id}
                onClick={() => setDestinationGroup(id)}
              >
                <Icon size={16} aria-hidden="true" />
                {label}
              </button>
            ))}
          </nav>
        </div>
        {groupedDestinations.length > 0 && (
          <div className={`popularCatalogLinks ${styles.destinationChips}`} aria-label="Страны и регионы">
            {groupedDestinations.map((destination) => (
              <button
                key={destination.code}
                type="button"
                className={country === destination.code ? "isActive" : ""}
                onClick={() => { setPage(1); setCountry(destination.code); setScope("all"); }}
              >
                <CountryFlag code={destination.code} size={20} />
                {destination.name}
              </button>
            ))}
          </div>
        )}
      </section>
      <div className={`${styles.catalogLayout} catalogLayout`}>
      <details className={`filterPanel ${styles.mobileCatalogEnhancement}`} ref={filterPanelRef}>
        <summary className="filterPanelTitle">
          <strong>Фильтры</strong>
          <span className="filterPanelHint">{activeFilterCount ? `${activeFilterCount} выбрано` : "Все тарифы"}</span>
        </summary>
        <div className="filterPanelContent">
          <div className={styles.filterPanelHeading}>
            <strong>Фильтры</strong>
            <button type="button" onClick={reset}>Сбросить все</button>
          </div>
          <div className={styles.filterSection}>
            <h3>Регион</h3>
            {[
              ["all", "Все регионы"],
              ["country", "Одна страна"],
              ["region", "Регион / несколько стран"],
            ].map(([value, label]) => (
              <label key={value} className={styles.filterOption}>
                <input type="checkbox" checked={scope === value} onChange={() => { setPage(1); setScope(scope === value ? "all" : value as "all" | "country" | "region"); }} />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <div className={styles.filterSection}>
            <h3>Страна</h3>
            <select value={country} onChange={e => { setPage(1); setCountry(e.target.value); }} aria-label="Выберите страну">
              <option value="">Все страны</option>
              {countries.map(c => <option key={c} value={c}>{countryInfo(c).name}</option>)}
            </select>
          </div>
          <div className={styles.filterSection}>
            <h3>Объём интернета</h3>
            {[
              ["", "", "Любой объём"],
              ["1", "3", "до 3 ГБ"],
              ["3", "10", "3 – 10 ГБ"],
              ["10", "20", "10 – 20 ГБ"],
              ["20", "", "от 20 ГБ"],
            ].map(([min, max, label]) => (
              <label key={label} className={styles.filterOption}>
                <input type="checkbox" checked={minGb === min && maxGb === max} onChange={() => { setPage(1); if (minGb === min && maxGb === max) { setMinGb(""); setMaxGb(""); } else { setMinGb(min); setMaxGb(max); } }} />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <div className={styles.filterSection}>
            <h3>Срок действия</h3>
            {[
              ["", "7", "до 7 дней"],
              ["8", "15", "8 – 15 дней"],
              ["16", "30", "16 – 30 дней"],
              ["30", "", "от 30 дней"],
            ].map(([min, max, label]) => (
              <label key={label} className={styles.filterOption}>
                <input type="checkbox" checked={minDays === min && maxDays === max} onChange={() => { setPage(1); if (minDays === min && maxDays === max) { setMinDays(""); setMaxDays(""); } else { setMinDays(min); setMaxDays(max); } }} />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <div className={styles.filterSection}>
            <h3>Тип тарифа</h3>
            {[
              ["all", "Все типы"],
              ["normal", "Обычный"],
              ["unlimited", "Безлимитный"],
            ].map(([value, label]) => (
              <label key={value} className={styles.filterOption}>
                <input type="checkbox" checked={type === value} onChange={() => { setPage(1); setType(type === value && value !== "all" ? "all" : value as "all" | "normal" | "unlimited"); }} />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <div className={styles.filterSection}>
            <h3>Цена, ₽</h3>
            <div className={styles.filterRange}>
              <input aria-label="Цена от" type="number" min="0" placeholder="От" value={minPrice} onChange={e => { setPage(1); setMinPrice(e.target.value); }} />
              <input aria-label="Цена до" type="number" min="0" placeholder="До" value={maxPrice} onChange={e => { setPage(1); setMaxPrice(e.target.value); }} />
            </div>
          </div>
          <div className={styles.filterSection}>
            <h3>Сортировка</h3>
            <select value={sort} onChange={e => { setPage(1); setSort(e.target.value as "price-asc" | "price-desc" | "gb-desc" | "days-desc"); }} aria-label="Сортировка тарифов">
              <option value="price-asc">По популярности</option>
              <option value="price-desc">Сначала дорогие</option>
              <option value="gb-desc">Больше интернета</option>
              <option value="days-desc">Дольше действует</option>
            </select>
          </div>
        </div>
      </details>
      <div className={styles.catalogResults}>
        {loadStatus === "loading" && (
          <>
            <div className="catalogLoading" role="status" aria-live="polite">
              <span className="catalogSpinner" aria-hidden="true" />
              <strong>Загружаем тарифы</strong>
              <p>Проверяем актуальный каталог.</p>
            </div>
            <div className="productGrid" style={{ marginTop: 16 }}>
              {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
            </div>
          </>
        )}
        {loadStatus === "error" && (
          <>
            <div className={styles.demoCatalogNotice} role="status">
              <span>Демонстрационный каталог</span>
              <p>Данные временно недоступны — ниже показан пример карточек. Тарифы и цены не для покупки.</p>
              <button type="button" onClick={retryLoading} disabled={isRetrying}>
                {isRetrying ? "Загружаем..." : "Обновить каталог"}
              </button>
            </div>
            <div className={`productGrid ${styles.planGrid}`}>
              {(uniqueProducts.length ? uniqueProducts : DEMO_PRODUCTS).map((product) => {
                const regionalCoverage = getRegionalCoverage(product.attributes.country_code, product.name);
                const countryName = regionalCoverage?.name || countryInfo(product.attributes.country_code).name;
                const days = Number(product.attributes.package_period_days);
                const price = formatPrice(product.price);
                const internet = trafficLabel(product.attributes);
                const href = product.id === "demo-TR"
                  ? "/catalog/demo-TR-5gb-7d"
                  : product.id.startsWith("demo-")
                    ? `/catalog?country=${encodeURIComponent(product.attributes.country_code || "")}`
                    : `/catalog/${encodeURIComponent(product.id)}`;
                return (
                  <article key={product.id} className={styles.planCard}>
                    <div className={styles.planCover}>
                      <DestinationCover code={product.attributes.country_code} name={countryName} />
                    </div>
                    <div className={styles.planCardBody}>
                      <div className={styles.planTitle}><CountryFlag code={product.attributes.country_code} size={26} /><strong title={countryName}>{countryName}</strong></div>
                      <p className={styles.planName}>{product.name}</p>
                      <div className={styles.planPrice}><span>от</span><strong>{price} <small>₽</small></strong></div>
                      <div className={styles.planFacts}>
                        <div><Database size={15} aria-hidden="true" /><span>{internet || "Трафик по тарифу"}</span></div>
                        <div><CalendarDays size={15} aria-hidden="true" /><span>{days} {daysWord(days)}</span></div>
                        <div><Globe2 size={15} aria-hidden="true" /><span>{regionalCoverage?.countryCount ? countryCountLabel(regionalCoverage.countryCount) : "1 страна"}</span></div>
                      </div>
                      <div className={styles.planCardFooter}><Link href={href} aria-label={`Открыть тариф для направления ${countryName}`}>Посмотреть <ArrowRight size={15} aria-hidden="true" /></Link></div>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
        {loadStatus === "success" && (
          <>
        <div className={styles.catalogToolbar}>
          <div className="catalogResultsBar">
            <div>
              <strong className="catalogResultsTitle">Тарифы для вашей поездки</strong>
              <p className="catalogCount">Найдено: <strong>{total}</strong> из {catalogTotal}</p>
            </div>
              <span className="catalogResultsMeta">{catalogMeta ? `${catalogTotal} предложений в каталоге` : "Актуальные предложения"}</span>
          </div>
          <label className={styles.catalogSort}>
            <span>Сортировка</span>
            <select value={sort} onChange={e => { setPage(1); setSort(e.target.value as "price-asc" | "price-desc" | "gb-desc" | "days-desc"); }} aria-label="Сортировка тарифов">
              <option value="price-asc">Сначала дешевле</option>
              <option value="price-desc">Сначала дороже</option>
              <option value="gb-desc">Больше интернета</option>
              <option value="days-desc">Дольше действует</option>
            </select>
          </label>
        </div>
        {hasFilters && (
          <div className={styles.activeFilters} aria-live="polite">
            <span>Параметры поиска: {activeFilterCount + (sort !== "price-asc" ? 1 : 0)}</span>
            <button type="button" onClick={reset}>Сбросить</button>
          </div>
        )}
        {catalogTotal === 0 ? (
          <div className="catalogEmpty" role="status">
            <h3>По вашему запросу ничего не найдено</h3>
            <p>Попробуйте изменить параметры поиска или фильтры.</p>
            {hasFilters && <button type="button" className={styles.emptyAction} onClick={reset}>Сбросить фильтры</button>}
          </div>
        ) : total === 0 ? (
          <div className="emptyState">
            <p>По выбранным условиям тарифы не найдены</p>
            {hasFilters && <button type="button" className={styles.emptyAction} onClick={reset}>Сбросить фильтры</button>}
          </div>
        ) : (
          <div className={`productGrid ${styles.planGrid}`}>
          {visibleProducts.map(p => {
            const regionalCoverage = getRegionalCoverage(p.attributes?.country_code, p.name);
            const countryName = regionalCoverage?.name || countryInfo(p.attributes?.country_code).name;
            const days = Number(p.attributes.package_period_days);
            const price = formatPrice(p.price);
            const internet = trafficLabel(p.attributes);
            return (
              <article key={p.id} className={styles.planCard}>
                <div className={styles.planCover}>
                  <DestinationCover code={p.attributes?.country_code} name={countryName} />
                </div>
                <div className={styles.planCardBody}>
                  <div className={styles.planTitle}>
                    <CountryFlag code={p.attributes?.country_code} size={26} />
                    <strong title={countryName}>{countryName}</strong>
                  </div>
                  <p className={styles.planName} title={p.name}>{p.name}</p>
                  <div className={styles.planPrice}><span>от</span><strong>{price} <small>₽</small></strong></div>
                  <div className={styles.planFacts}>
                    <div><Database size={15} aria-hidden="true" /><span>{internet || "Трафик по тарифу"}</span></div>
                    <div><CalendarDays size={15} aria-hidden="true" /><span>{days} {daysWord(days)}</span></div>
                    <div><Globe2 size={15} aria-hidden="true" /><span>{regionalCoverage?.countryCount ? countryCountLabel(regionalCoverage.countryCount) : "1 страна"}</span></div>
                  </div>
                  <div className={styles.planCardFooter}>
                    <Link href={`/catalog/${encodeURIComponent(p.id)}`} aria-label={`Подробнее о тарифе для направления ${countryName}`}>
                      Подробнее <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                    <button type="button" disabled={p.id.startsWith("demo-")} onClick={() => addItem({ productId: p.id, productName: p.name, price: Number(p.price), destination: countryName, internet: internet || "По условиям тарифа", duration: `${days} ${daysWord(days)}` })} aria-label={`Добавить тариф ${countryName} в корзину`}>
                      В корзину
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
          </div>
        )}
        {total > PAGE_SIZE && (
          <nav className={styles.catalogPagination} aria-label="Страницы каталога">
            <button
              type="button"
              className={styles.pageArrow}
              onClick={() => setPage(value => Math.max(1, value - 1))}
              disabled={page === 1}
              aria-label="Предыдущая страница"
            >‹</button>
            {pageNumbers.map((pageNumber, index) => pageNumber === "ellipsis" ? (
              <span key={`ellipsis-${index}`} className={styles.pageEllipsis} aria-hidden="true">…</span>
            ) : (
              <button
                key={pageNumber}
                type="button"
                className={pageNumber === page ? styles.currentPage : undefined}
                onClick={() => setPage(pageNumber)}
                aria-label={`Страница ${pageNumber}`}
                aria-current={pageNumber === page ? "page" : undefined}
              >{pageNumber}</button>
            ))}
            <button
              type="button"
              className={styles.pageArrow}
              onClick={() => setPage(value => Math.min(pageCount, value + 1))}
              disabled={page === pageCount}
              aria-label="Следующая страница"
            >›</button>
          </nav>
        )}
          </>
        )}
      </div>
      </div>
    </div>
  );
}
