"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { countryInfo, daysWord, formatPrice, isUnlimited, trafficLabel } from "@/lib/countries";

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
    <div>
      <div className="bg-white rounded-2xl border border-slate-100 p-4 mb-6 space-y-3">
        <input
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="Поиск по стране или коду..."
          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-base"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <select value={country} onChange={e => setCountry(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm">
            <option value="">Все страны</option>
            {countries.map(c => {
              const info = countryInfo(c);
              return <option key={c} value={c}>{info.flag} {info.name}</option>;
            })}
          </select>
          <select value={type} onChange={e => setType(e.target.value as any)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm">
            <option value="all">Все типы</option>
            <option value="normal">Обычные</option>
            <option value="unlimited">Безлимитные</option>
          </select>
          <select value={sort} onChange={e => setSort(e.target.value as any)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm">
            <option value="price-asc">Сначала дешёвые</option>
            <option value="price-desc">Сначала дорогие</option>
            <option value="gb-desc">Больше ГБ</option>
            <option value="days-desc">Длиннее срок</option>
          </select>
          <div className="flex gap-2">
            <input type="number" placeholder="Мин. ГБ" value={minGb} onChange={e => setMinGb(e.target.value)} className="w-1/2 px-3 py-2 rounded-xl border border-slate-200 text-sm" />
            <input type="number" placeholder="Макс. ГБ" value={maxGb} onChange={e => setMaxGb(e.target.value)} className="w-1/2 px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          </div>
        </div>
        <div className="flex flex-wrap gap-3 items-center">
          <input type="number" placeholder="Макс. дней" value={maxDays} onChange={e => setMaxDays(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm w-32" />
          {hasFilters && (
            <button type="button" onClick={reset} className="text-sm text-blue-600 hover:underline">Сбросить фильтры</button>
          )}
        </div>
      </div>

      <p className="text-sm text-slate-500 mb-4">
        Показано: {filtered.length} из {products.length}
        {meta && ` (получено ${meta.fetched}, без цены исключено: ${meta.excluded})`}
      </p>

      {filtered.length === 0 ? (
        <div className="text-center py-12 text-slate-500">Ничего не найдено по выбранным фильтрам</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {filtered.map(p => {
            const info = countryInfo(p.attributes?.country_code);
            const days = p.attributes?.package_period_days;
            const unlim = isUnlimited(p.attributes);
            const price = formatPrice(p.price);
            return (
              <div key={p.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 sm:p-5 flex flex-col hover:shadow-lg transition min-w-0">
                <div className="flex items-center gap-2 mb-2 min-w-0">
                  <span className="text-2xl shrink-0">{info.flag}</span>
                  <span className="font-medium text-slate-800 truncate">{info.name}</span>
                </div>
                <h3 className="font-semibold text-sm leading-snug mb-3 text-slate-700 break-words">{p.name}</h3>
                <div className="text-sm text-slate-600 space-y-1 mb-4">
                  <div>📦 {trafficLabel(p.attributes) || "—"}</div>
                  {days != null && <div>📅 {days} {daysWord(days)}</div>}
                  <div className="text-xs">
                    {unlim ? "Тип: безлимитный (с дневным лимитом)" : "Тип: фиксированный объём"}
                  </div>
                </div>
                <div className="mt-auto pt-3 border-t flex items-center justify-between gap-2">
                  <div className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent whitespace-nowrap">{price} ₽</div>
                  <Link href={`/catalog/${p.id}`} className="text-sm px-3 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 shrink-0">
                    Подробнее
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
