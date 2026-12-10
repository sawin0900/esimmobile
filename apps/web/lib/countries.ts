import { isDailyLimitReduced, isUnlimited, trafficLabel } from "./product-usage.mjs";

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
  BE: { name: "Бельгия", flag: "🇧🇪" },
  CH: { name: "Швейцария", flag: "🇨🇭" },
  DE: { name: "Германия", flag: "🇩🇪" },
  ES: { name: "Испания", flag: "🇪🇸" },
  FR: { name: "Франция", flag: "🇫🇷" },
  GB: { name: "Великобритания", flag: "🇬🇧" },
  HU: { name: "Венгрия", flag: "🇭🇺" },
  IT: { name: "Италия", flag: "🇮🇹" },
  JP: { name: "Япония", flag: "🇯🇵" },
  KR: { name: "Южная Корея", flag: "🇰🇷" },
  MV: { name: "Мальдивы", flag: "🇲🇻" },
  CN: { name: "Китай", flag: "🇨🇳" },
  VN: { name: "Вьетнам", flag: "🇻🇳" },
  EG: { name: "Египет", flag: "🇪🇬" },
  PT: { name: "Португалия", flag: "🇵🇹" },
  NL: { name: "Нидерланды", flag: "🇳🇱" },
  GR: { name: "Греция", flag: "🇬🇷" },
  ID: { name: "Индонезия", flag: "🇮🇩" },
  SG: { name: "Сингапур", flag: "🇸🇬" },
  CA: { name: "Канада", flag: "🇨🇦" },
  NZ: { name: "Новая Зеландия", flag: "🇳🇿" },
  RE: { name: "Реюньон", flag: "🇷🇪" },
  AN: { name: "Нидерландские Антильские острова", flag: "" },
};

export function countryInfo(code?: string | null): { name: string; flag: string } {
  if (!code) return { name: "Регион не указан", flag: "🌐" };
  const upper = code.toUpperCase().trim();
  if (COUNTRY_MAP[upper]) return COUNTRY_MAP[upper];
  if (upper.includes(",")) {
    const parts = upper.split(",").map(s => s.trim());
    const names = parts.map(p => countryInfo(p).name).filter(Boolean);
    const flags = parts.map(p => countryInfo(p).flag).filter(Boolean).join("");
    return { name: names.join(", ") || upper, flag: flags || "🌐" };
  }
  const localizedName = /^[A-Z]{2}$/.test(upper)
    ? new Intl.DisplayNames(["ru"], { type: "region" }).of(upper)
    : undefined;
  const validName = localizedName && localizedName !== upper ? localizedName : "Направление не определено";
  const flag = localizedName && localizedName !== upper
    ? String.fromCodePoint(...[...upper].map((letter) => letter.charCodeAt(0) + 127397))
    : "🌐";
  return { name: validName, flag };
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

export { isDailyLimitReduced, isUnlimited, trafficLabel };
