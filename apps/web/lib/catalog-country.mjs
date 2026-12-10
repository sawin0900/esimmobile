const COUNTRY_FLAG_IMAGES = new Set([
  "TR", "AE", "TH", "EU", "US", "GE", "JP", "MV", "AU", "BA", "BH", "HN", "HT",
  "IN", "KW", "OM", "QA", "SA", "TN", "GB",
]);

export function getCountryCodes(countryCode) {
  if (typeof countryCode !== "string") return [];
  return Array.from(new Set(
    countryCode
      .split(",")
      .map((code) => code.trim().toUpperCase())
      .filter(Boolean),
  ));
}

export function hasCountryFlagImage(countryCode) {
  return COUNTRY_FLAG_IMAGES.has(typeof countryCode === "string" ? countryCode.trim().toUpperCase() : "");
}

export function countryFlagEmoji(countryCode) {
  const code = typeof countryCode === "string" ? countryCode.trim().toUpperCase() : "";
  if (code === "EU") return "🇪🇺";
  if (!/^[A-Z]{2}$/.test(code)) return "🌐";

  const name = new Intl.DisplayNames(["ru"], { type: "region" }).of(code);
  if (!name || name === code) return "🌐";
  return String.fromCodePoint(...[...code].map((letter) => letter.charCodeAt(0) + 127397));
}

export function countryFlagEmojis(countryCode) {
  const codes = getCountryCodes(countryCode);
  return codes.length ? codes.map(countryFlagEmoji).join("") : "🌐";
}

export function productIncludesCountry(countryCode, selectedCountry) {
  if (typeof selectedCountry !== "string" || !selectedCountry.trim()) return true;
  return getCountryCodes(countryCode).includes(selectedCountry.trim().toUpperCase());
}
