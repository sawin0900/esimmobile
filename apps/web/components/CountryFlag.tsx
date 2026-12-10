import { countryInfo } from "@/lib/countries";
import {
  countryCountLabel,
  getCountryCodes,
  getRegionalCoverage,
  hasCountryFlagImage,
} from "@/lib/catalog-country.mjs";

type CountryFlagProps = {
  code?: string | null;
  size?: number;
};

export default function CountryFlag({ code, size = 28 }: CountryFlagProps) {
  const codes = getCountryCodes(code);
  const regionalCoverage = getRegionalCoverage(code);
  const accessibleName = regionalCoverage ? "" : countryInfo(code).name;
  const hasSingleCountryFlag = codes.length === 1 && codes[0] !== "EU" && hasCountryFlagImage(codes[0]);
  const flagCode = hasSingleCountryFlag ? codes[0] : "GLOBE";
  const width = hasSingleCountryFlag ? Math.round(size * 4 / 3) : size;
  const label = regionalCoverage
    ? `${regionalCoverage.name}${regionalCoverage.countryCount ? `, ${countryCountLabel(regionalCoverage.countryCount)}` : ""}`
    : accessibleName;

  return (
    <span
      className={hasSingleCountryFlag ? "countryFlag" : "countryFlag countryFlagRegion"}
      role="img"
      aria-label={label}
      style={{ width, height: size }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/flags/${flagCode}.svg`} alt="" width={width} height={size} />
    </span>
  );
}
