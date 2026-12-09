export function getCountryCodes(countryCode) {
  if (typeof countryCode !== "string") return [];
  return Array.from(new Set(
    countryCode
      .split(",")
      .map((code) => code.trim().toUpperCase())
      .filter(Boolean),
  ));
}

export function productIncludesCountry(countryCode, selectedCountry) {
  if (typeof selectedCountry !== "string" || !selectedCountry.trim()) return true;
  return getCountryCodes(countryCode).includes(selectedCountry.trim().toUpperCase());
}
