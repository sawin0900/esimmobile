export const CATALOG_COUNTRY_CODES = `
AD AE AF AG AI AL AM AN AO AR AT AU AW AX AZ BA BB BD BE BF BG BH BJ BL BM BN
BO BQ BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CV CW CY CZ DE DK DM
DO DZ EC EE EG ES ET FI FJ FO FR GA GB GD GE GF GG GH GI GL GM GN GP GR GT GU
GW GY HK HN HR HT HU ID IE IL IM IN IQ IS IT JE JM JO JP KE KG KH KN KR KW KY
KZ LA LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MK ML MN MO MQ MR MS MT MU
MV MW MX MY MZ NC NE NG NI NL NO NP NR NZ OM PA PE PF PG PH PK PL PR PT PY QA
RE RO RS RW SA SC SD SE SG SI SK SL SM SN SR SS SV SZ TC TD TG TH TJ TL TN TO
TR TT TW TZ UA UG US UY UZ VA VC VE VG VN VU WS YE YT ZA ZM ZW
`.trim().split(/\s+/);

const COUNTRY_FLAG_IMAGES = new Set(CATALOG_COUNTRY_CODES);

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

export function isRegionalCoverage(countryCode) {
  const codes = getCountryCodes(countryCode);
  return codes.length > 1 || codes[0] === "EU";
}

export function getRegionalCoverage(countryCode, productName = "") {
  const codes = getCountryCodes(countryCode);
  if (codes.length === 1 && codes[0] === "EU") return { name: "Европа", countryCount: null };
  if (codes.length < 2) return null;

  const name = /европа|europe/i.test(productName) ? "Европа" : "Регион";
  return { name, countryCount: codes.length };
}

export function countryCountLabel(count) {
  const lastTwo = Math.abs(count) % 100;
  const last = lastTwo % 10;
  const word = lastTwo >= 11 && lastTwo <= 14
    ? "стран"
    : last === 1
      ? "страна"
      : last >= 2 && last <= 4
        ? "страны"
        : "стран";
  return `${count} ${word}`;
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
