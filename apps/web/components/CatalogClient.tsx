"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { countryInfo, daysWord, formatPrice, isUnlimited, trafficLabel } from "@/lib/countries";
import CountryFlag from "@/components/CountryFlag";

export type Product = {
  id: string;
  name: string;
  price: string | number | null;
  attributes?: {
    internet_gb?: number;
    package_period_days?: number;
    country_code?: string;
    data_usage_type?: string;
    internet_unlimited?: boolean;
    internet_description?: string;
  };
  deliveryType?: string;
};

export default function CatalogClient({ products, meta }: { products: Product[]; meta?: { fetched?: number; excluded?: number } }) {
  const [q, setQ] = useState("");
  const [country, setCountry] = useState("");
  const [type, setType] = useState<"all" | "normal" | "unlimited">("all");
  const [sort, setSort] = useState<"price-asc" | "price-desc" | "gb-desc" | "days-desc">("price-asc");
  const [minGb, setMinGb] = useState("");
  const [maxGb, setMaxGb] = useState("");
  const [maxDays, setMaxDays] = useState("");

  const countries = useMemo(() => {
    const set = new Set<string>();
    products.forEach(p => {
      const c = p.attributes?.country_code;
      if (c) set.add(c);
    });
    return Array.from(set).sort();
  }, [products]);

  const filtered = useMemo(() => {
    let list = products.slice();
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
    if (country) list = list.filter(p => p.attributes?.country_code === country);
    if (type === "normal") list = list.filter(p => !isUnlimited(p.attributes));
    if (type === "unlimited") list = list.filter(p => isUnlimited(p.attributes));
    if (minGb) {
      const n = Number(minGb);
      if (n > 0) list = list.filter(p => (p.attributes?.internet_gb || 0) >= n);
    }
    if (maxGb) {
      const n = Number(maxGb);
      if (n > 0) list = list.filter(p => (p.attributes?.internet_gb || 0) <= n);
    }
    if (maxDays) {
      const n = Number(maxDays);
      if (n > 0) list = list.filter(p => (p.attributes?.package_period_days || 999) <= n);
    }
    list.sort((a, b) => {
      if (sort === "price-asc") return Number(a.price) - Number(b.price);
      if (sort === "price-desc") return Number(b.price) - Number(a.price);
      if (sort === "gb-desc") return (b.attributes?.internet_gb || 0) - (a.attributes?.internet_gb || 0);
      if (sort === "days-desc") return (b.attributes?.package_period_days || 0) - (a.attributes?.package_period_days || 0);
      return 0;
    });
    return list;
  }, [products, q, country, type, sort, minGb, maxGb, maxDays]);

  const reset = () => {
    setQ(""); setCountry(""); setType("all"); setSort("price-asc");
    setMinGb(""); setMaxGb(""); setMaxDays("");
  };

  const hasFilters = q || country || type !== "all" || minGb || maxGb || maxDays || sort !== "price-asc";

  return (
    <>
      <div className="filterPanel">
        <div className="filterPanelTitle"><strong>Фильтры</strong>{hasFilters && <button type="button" onClick={reset}>Сбросить</button>}</div>
        <input
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="Поиск по стране"
          className="filterSearch"
        />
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
          <label>Тип тарифа</label>
          <select value={type} onChange={e => setType(e.target.value as "all" | "normal" | "unlimited")}>
            <option value="all">Все типы</option>
            <option value="normal">Обычные</option>
            <option value="unlimited">Безлимитные</option>
          </select>
        </div>
        <div className="filterGroup">
          <label>Сортировка</label>
          <select value={sort} onChange={e => setSort(e.target.value as "price-asc" | "price-desc" | "gb-desc" | "days-desc")}>
            <option value="price-asc">Сначала дешёвые</option>
            <option value="price-desc">Сначала дорогие</option>
            <option value="gb-desc">Больше ГБ</option>
            <option value="days-desc">Длиннее срок</option>
          </select>
        </div>
        <div className="filterGroup">
          <label>Диапазон ГБ</label>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            <input type="number" placeholder="От" value={minGb} onChange={e => setMinGb(e.target.value)} />
            <input type="number" placeholder="До" value={maxGb} onChange={e => setMaxGb(e.target.value)} />
          </div>
        </div>
        <div className="filterGroup">
          <label>Макс. дней</label>
          <input type="number" placeholder="Например, 30" value={maxDays} onChange={e => setMaxDays(e.target.value)} />
        </div>
      </div>
      <div>
        <p className="catalogCount">
          Показано: {filtered.length} из {products.length}
          {meta && ` · получено ${meta.fetched}, исключено без цены: ${meta.excluded}`}
        </p>
        {filtered.length === 0 ? (
          <div className="emptyState">Ничего не найдено по выбранным фильтрам</div>
        ) : (
          <div className="productGrid">
          {filtered.map(p => {
            const info = countryInfo(p.attributes?.country_code);
            const days = p.attributes?.package_period_days;
            const unlim = isUnlimited(p.attributes);
            const price = formatPrice(p.price);
            return (
              <article key={p.id} className="productCard">
                <div className="productCardTop">
                  <CountryFlag code={p.attributes?.country_code} size={34} />
                  <strong>{info.name}</strong>
                </div>
                <h3 className="productName">{p.name}</h3>
                <div className="productStats">
                  <div><span>Интернет</span><strong>{trafficLabel(p.attributes) || "Безлимит"}</strong></div>
                  <div><span>Срок</span><strong>{days != null ? `${days} ${daysWord(days)}` : "—"}</strong></div>
                </div>
                <div className="productFooter">
                  <div className="productPrice">{price} ₽</div>
                  <Link href={`/catalog/${p.id}`}>Подробнее</Link>
                </div>
              </article>
            );
          })}
          </div>
        )}
      </div>
    </>
  );
}
