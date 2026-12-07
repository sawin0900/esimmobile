export const COUNTRY_MAP: Record<string, { name: string; flag: string }> = {
  TR: { name: "Турция", flag: "🇹🇷" },
  AE: { name: "ОАЭ", flag: "🇦🇪" },
  EU: { name: "Европа", flag: "🇪🇺" },
  US: { name: "США", flag: "🇺🇸" },
  GE: { name: "Грузия", flag: "🇬🇪" },
  AU: { name: "Австралия", flag: "🇦🇺" },
  BA: { name: "Босния и Герцеговина", flag: "🇧🇦" },
  BH: { name: "Бахрейн", flag: "🇧🇭" },
  HN: { name: "Гондурас", flag: "🇭🇳" },
  HT: { name: "Гаити", flag: "🇭🇹" },
  IN: { name: "Индия", flag: "🇮🇳" },
  KW: { name: "Кувейт", flag: "🇰🇼" },
  OM: { name: "Оман", flag: "🇴🇲" },
  QA: { name: "Катар", flag: "🇶🇦" },
  SA: { name: "Саудовская Аравия", flag: "🇸🇦" },
  TH: { name: "Таиланд", flag: "🇹🇭" },
  TN: { name: "Тунис", flag: "🇹🇳" },
};

export function countryInfo(code?: string | null): { name: string; flag: string } {
  if (!code) return { name: "Регион не указан", flag: "🌐" };
  const upper = code.toUpperCase().trim();
  if (COUNTRY_MAP[upper]) return COUNTRY_MAP[upper];
  if (upper.includes(",")) {
    const parts = upper.split(",").map(s => s.trim());
    const names = parts.map(p => COUNTRY_MAP[p]?.name || p).filter(Boolean);
    const flags = parts.map(p => COUNTRY_MAP[p]?.flag || "").filter(Boolean).join("");
    return { name: names.join(", ") || upper, flag: flags || "🌐" };
  }
  return { name: upper, flag: "🌐" };
}

export function daysWord(n: number): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return "дней";
  if (last === 1) return "день";
  if (last >= 2 && last <= 4) return "дня";
  return "дней";
}

export function formatPrice(p: string | number | null | undefined): string | null {
  const n = Number(p);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n.toLocaleString("ru-RU");
}

export function isUnlimited(attrs?: any): boolean {
  return attrs?.internet_unlimited === true || attrs?.data_usage_type === "daily_limit_reduced";
}

export function trafficLabel(attrs?: any): string {
  if (!attrs) return "";
  const gb = attrs.internet_gb;
  if (isUnlimited(attrs)) {
    if (gb) return `${gb} ГБ/день на высокой скорости`;
    return "Безлимитный интернет";
  }
  return gb != null ? `${gb} ГБ` : "";
}
