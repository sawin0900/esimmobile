"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { countryInfo, daysWord, formatPrice, isUnlimited, trafficLabel } from "@/lib/countries";
import CountryFlag from "@/components/CountryFlag";
import { loadCatalog } from "@/lib/catalog-loader.mjs";
import { isDisplayableCatalogProduct } from "@/lib/catalog-product.mjs";
import {
  countryCountLabel,
  getCountryCodes,
  getRegionalCoverage,
  productIncludesCountry,
} from "@/lib/catalog-country.mjs";
import styles from "@/app/catalog/catalog-ui.module.css";

const PAGE_SIZE = 24;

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

export default function CatalogClient({
  products,
  meta,
  initialQuery = "",
  initialCountry = "",
  initialStatus = "success",
}: {
  products: Product[];
  meta?: { fetched?: number; excluded?: number };
  initialQuery?: string;
  initialCountry?: string;
  initialStatus?: "success" | "error";
}) {
  const [catalogProducts, setCatalogProducts] = useState<Product[]>(products);
  const [catalogMeta, setCatalogMeta] = useState(meta);
  const [loadStatus, setLoadStatus] = useState<"loading" | "success" | "error">(initialStatus);
  const [isRetrying, setIsRetrying] = useState(false);
  const [q, setQ] = useState(initialQuery);
  const [country, setCountry] = useState(initialCountry.toUpperCase());
  const [scope, setScope] = useState<"all" | "country" | "region">("all");
  const [type, setType] = useState<"all" | "normal" | "unlimited">("all");
  const [sort, setSort] = useState<"price-asc" | "price-desc" | "gb-desc" | "days-desc">("price-asc");
  const [minGb, setMinGb] = useState("");
  const [maxGb, setMaxGb] = useState("");
  const [maxDays, setMaxDays] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [page, setPage] = useState(1);

  const retryLoading = async () => {
    setIsRetrying(true);
    setLoadStatus("loading");
    try {
      const data = await loadCatalog<Product>(fetch, "/api/catalog/products");
      setCatalogProducts(data.items);
      setCatalogMeta(data.meta);
      setLoadStatus("success");
    } catch {
      setLoadStatus("error");
    } finally {
      setIsRetrying(false);
    }
  };

  const uniqueProducts = useMemo(() => {
    const seen = new Set<string>();
    return catalogProducts.filter((product) => {
      if (!isDisplayableCatalogProduct(product) || seen.has(product.id)) return false;
      seen.add(product.id);
      return true;
    });
  }, [catalogProducts]);

  const countries = useMemo(() => {
    const set = new Set<string>();
    uniqueProducts.forEach(p => {
      getCountryCodes(p.attributes?.country_code).forEach((code) => set.add(code));
    });
    return Array.from(set).sort();
  }, [uniqueProducts]);

  const popularDestinations = useMemo(() => {
    const preferred = [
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
    return preferred.filter((destination) => uniqueProducts.some((product) => {
      const code = String(product.attributes?.country_code || "").toUpperCase();
      const name = String(product.name || "").toLowerCase();
      return code === destination.code ||
        code.split(",").map((item) => item.trim()).includes(destination.code) ||
        name.includes(destination.name.toLowerCase());
    }));
  }, [uniqueProducts]);

  const filtered = useMemo(() => {
    let list = uniqueProducts.slice();
    if (q.trim()) {
      const s = q.trim().toLowerCase();
      list = list.filter(p => {
        const info = countryInfo(p.attributes?.country_code);
        return (
          p.name.toLowerCase().includes(s) ||
          info.name.toLowerCase().includes(s) ||
          (p.attributes?.country_code || "").toLowerCase().includes(s)
        );
      });
    }
    if (country) list = list.filter(p => productIncludesCountry(p.attributes?.country_code, country));
    if (scope === "country") list = list.filter(p => {
      const code = String(p.attributes?.country_code || "");
      return Boolean(code) && !code.includes(",") && code.length === 2;
    });
    if (scope === "region") list = list.filter(p => {
      const code = String(p.attributes?.country_code || "");
      return code.includes(",") || code.toUpperCase() === "EU";
    });
    if (type === "normal") list = list.filter(p => !isUnlimited(p.attributes));
    if (type === "unlimited") list = list.filter(p => isUnlimited(p.attributes));
    if (minGb) {
      const n = Number(minGb);
      if (n > 0) list = list.filter(p => Number(p.attributes?.internet_gb || 0) >= n);
    }
    if (maxGb) {
      const n = Number(maxGb);
      if (n > 0) list = list.filter(p => Number(p.attributes?.internet_gb || 0) <= n);
    }
    if (maxDays) {
      const n = Number(maxDays);
      if (n > 0) list = list.filter(p => Number(p.attributes?.package_period_days || 999) <= n);
    }
    if (minPrice) {
      const n = Number(minPrice);
      if (n >= 0) list = list.filter(p => Number(p.price) >= n);
    }
    if (maxPrice) {
      const n = Number(maxPrice);
      if (n > 0) list = list.filter(p => Number(p.price) <= n);
    }
    list.sort((a, b) => {
      if (sort === "price-asc") return Number(a.price) - Number(b.price);
      if (sort === "price-desc") return Number(b.price) - Number(a.price);
      if (sort === "gb-desc") return Number(b.attributes?.internet_gb || 0) - Number(a.attributes?.internet_gb || 0);
      if (sort === "days-desc") return Number(b.attributes?.package_period_days || 0) - Number(a.attributes?.package_period_days || 0);
      return 0;
    });
    return list;
  }, [uniqueProducts, q, country, scope, type, sort, minGb, maxGb, maxDays, minPrice, maxPrice]);

  useEffect(() => { setPage(1); }, [q, country, scope, type, sort, minGb, maxGb, maxDays, minPrice, maxPrice]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visibleProducts = useMemo(() => filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), [filtered, page]);

  useEffect(() => { if (page > pageCount) setPage(pageCount); }, [page, pageCount]);

  const reset = () => {
    setQ(""); setCountry(""); setScope("all"); setType("all"); setSort("price-asc");
    setMinGb(""); setMaxGb(""); setMaxDays(""); setMinPrice(""); setMaxPrice("");
  };

  const activeFilterCount = [
    Boolean(q.trim()), Boolean(country), scope !== "all", type !== "all",
    Boolean(minGb), Boolean(maxGb), Boolean(maxDays), Boolean(minPrice), Boolean(maxPrice),
  ].filter(Boolean).length;
  const hasFilters = activeFilterCount > 0 || sort !== "price-asc";

  return (
    <>
      <details open className={`filterPanel ${styles.mobileCatalogEnhancement}`}>
        <summary className="filterPanelTitle">
          <strong>Фильтры</strong>
          <span className="filterPanelHint">{activeFilterCount ? `${activeFilterCount} выбрано` : "Настроить параметры"}</span>
        </summary>
        <div className="filterPanelContent">
        {hasFilters && <button className={styles.filterResetButton} type="button" onClick={reset}>Сбросить все параметры</button>}
        <div className="filterGroup">
          <label>Страна</label>
          <select value={country} onChange={e => setCountry(e.target.value)}>
            <option value="">Все страны</option>
            {countries.map(c => {
              const info = countryInfo(c);
              return <option key={c} value={c}>{info.name}</option>;
            })}
          </select>
        </div>
        <div className="filterGroup">
          <label>География действия</label>
          <select value={scope} onChange={e => setScope(e.target.value as "all" | "country" | "region")}>
            <option value="all">Любая география</option>
            <option value="country">Одна страна</option>
            <option value="region">Регион или несколько стран</option>
          </select>
        </div>
        <div className="filterGroup">
          <label>Тип тарифа</label>
          <select value={type} onChange={e => setType(e.target.value as "all" | "normal" | "unlimited")}>
            <option value="all">Все типы</option>
            <option value="normal">С фиксированным объёмом</option>
            <option value="unlimited">Безлимитные</option>
          </select>
        </div>
        <div className="filterGroup">
          <label>Сортировка</label>
          <select value={sort} onChange={e => setSort(e.target.value as "price-asc" | "price-desc" | "gb-desc" | "days-desc")}>
            <option value="price-asc">Сначала дешёвые</option>
            <option value="price-desc">Сначала дорогие</option>
            <option value="gb-desc">Сначала больше трафика</option>
            <option value="days-desc">Сначала больший срок</option>
          </select>
        </div>
        <div className="filterGroup">
          <label>Объём трафика, ГБ</label>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            <input type="number" placeholder="От" value={minGb} onChange={e => setMinGb(e.target.value)} />
            <input type="number" placeholder="До" value={maxGb} onChange={e => setMaxGb(e.target.value)} />
          </div>
        </div>
        <div className="filterGroup">
          <label>Срок действия, не более (дней)</label>
          <input type="number" placeholder="Например, 30" value={maxDays} onChange={e => setMaxDays(e.target.value)} />
        </div>
        <div className="filterGroup">
          <label>Цена, ₽</label>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            <input type="number" placeholder="От" value={minPrice} onChange={e => setMinPrice(e.target.value)} />
            <input type="number" placeholder="До" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} />
          </div>
        </div>
        </div>
      </details>
      <div>
      <div className={styles.catalogSearch}>
        <span aria-hidden="true">⌕</span>
        <input
          type="search"
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="Куда вы отправляетесь?"
          aria-label="Поиск страны или тарифа"
        />
        {q && <button type="button" onClick={() => setQ("")} aria-label="Очистить поиск">×</button>}
      </div>
        {loadStatus === "loading" && (
          <div className="catalogLoading" role="status" aria-live="polite">
            <span className="catalogSpinner" aria-hidden="true" />
            <strong>Загружаем тарифы</strong>
            <p>Проверяем актуальный каталог.</p>
          </div>
        )}
        {loadStatus === "error" && (
          <div className="catalogError" role="alert">
            <span className="catalogErrorIcon" aria-hidden="true">!</span>
            <h3>Не удалось загрузить тарифы</h3>
            <p>Проверьте подключение к интернету или попробуйте ещё раз.</p>
            <button type="button" onClick={retryLoading} disabled={isRetrying}>
              {isRetrying ? "Повторная загрузка..." : "Повторить загрузку"}
            </button>
          </div>
        )}
        {loadStatus === "success" && (
          <>
        {popularDestinations.length > 0 && (
          <div className="popularCatalogLinks" aria-label="Выберите направление">
            {popularDestinations.map((destination) => (
              <button
                key={destination.code}
                type="button"
                className={country === destination.code ? "isActive" : ""}
                onClick={() => {
                  setCountry(destination.code);
                  setScope("all");
                }}
              >
                <CountryFlag code={destination.code} size={22} />
                {destination.name}
              </button>
            ))}
          </div>
        )}
        <div className={styles.catalogToolbar}>
          <div className="catalogResultsBar">
            <div>
              <strong className="catalogResultsTitle">Тарифы для вашей поездки</strong>
              <p className="catalogCount">Найдено: <strong>{filtered.length}</strong> из {uniqueProducts.length}</p>
            </div>
            <span className="catalogResultsMeta">{catalogMeta ? `${uniqueProducts.length} предложений в каталоге` : "Актуальные предложения"}</span>
          </div>
          <label className={styles.catalogSort}>
            <span>Сортировка</span>
            <select value={sort} onChange={e => setSort(e.target.value as "price-asc" | "price-desc" | "gb-desc" | "days-desc")} aria-label="Сортировка тарифов">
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
        {uniqueProducts.length === 0 ? (
          <div className="catalogEmpty" role="status">
            <h3>По вашему запросу ничего не найдено</h3>
            <p>Попробуйте изменить параметры поиска или фильтры.</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="emptyState">По выбранным условиям тарифы не найдены</div>
        ) : (
          <div className="productGrid">
          {visibleProducts.map(p => {
            const regionalCoverage = getRegionalCoverage(p.attributes?.country_code, p.name);
            const countryName = regionalCoverage?.name || countryInfo(p.attributes?.country_code).name;
            const days = Number(p.attributes.package_period_days);
            const price = formatPrice(p.price);
            const internet = trafficLabel(p.attributes);
            return (
              <article key={p.id} className={`productCard productCardModern ${styles.cardEnhancement}`}>
                <div className="productCardTop">
                  <div className="productCountry">
                    <CountryFlag code={p.attributes?.country_code} size={38} />
                    <div>
                      <strong>{countryName}</strong>
                      <span>{regionalCoverage?.countryCount ? countryCountLabel(regionalCoverage.countryCount) : "Туристическая eSIM"}</span>
                    </div>
                  </div>
                  <span className={isUnlimited(p.attributes) ? "productTypePill isUnlimited" : "productTypePill"}>
                    {isUnlimited(p.attributes) ? "Безлимит" : "Пакет ГБ"}
                  </span>
                </div>
                <p className="productCardName" title={p.name}>{p.name}</p>
                <p className={styles.coverageNote}>{regionalCoverage ? "Региональное покрытие" : "Покрытие одной страны"}</p>
                <div className="productOffer">
                  <span className="productOfferLabel">Интернет</span>
                  <strong>{internet || "По условиям тарифа"}</strong>
                </div>
                <div className="productDuration">
                  <span>Срок действия</span>
                  <strong>{days} {daysWord(days)}</strong>
                </div>
                <div className="productFooter productFooterModern">
                  <div>
                    <span className="productPriceCaption">Стоимость тарифа</span>
                    <div className="productPrice">{price} <small>₽</small></div>
                  </div>
                  <Link href={`/catalog/${encodeURIComponent(p.id)}`}>Подробнее <span aria-hidden="true">→</span></Link>
                </div>
              </article>
            );
          })}
          </div>
        )}
        {filtered.length > PAGE_SIZE && (
          <nav className={styles.catalogPagination} aria-label="Страницы каталога">
            <span>Показано {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} из {filtered.length}</span>
            <div>
              <button type="button" onClick={() => setPage(1)} disabled={page === 1} aria-label="Первая страница">«</button>
              <button type="button" onClick={() => setPage(value => Math.max(1, value - 1))} disabled={page === 1}>Назад</button>
              <strong>Страница {page} из {pageCount}</strong>
              <button type="button" onClick={() => setPage(value => Math.min(pageCount, value + 1))} disabled={page === pageCount}>Далее</button>
              <button type="button" onClick={() => setPage(pageCount)} disabled={page === pageCount} aria-label="Последняя страница">»</button>
            </div>
          </nav>
        )}
          </>
        )}
      </div>
    </>
  );
}
