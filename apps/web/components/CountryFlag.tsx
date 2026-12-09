import { countryInfo } from "@/lib/countries";
import { countryFlagEmoji, getCountryCodes } from "@/lib/catalog-country.mjs";

type CountryFlagProps = {
  code?: string | null;
  size?: number;
};

export default function CountryFlag({ code, size = 28 }: CountryFlagProps) {
  const accessibleName = countryInfo(code).name;
  const codes = getCountryCodes(code);
  const availableImages = [
    "TR", "AE", "TH", "EU", "US", "GE", "JP", "MV", "AU", "BA", "BH", "HN", "HT",
    "IN", "KW", "OM", "QA", "SA", "TN",
  ];

  return (
    <span
      className="countryFlag"
      role="img"
      aria-label={accessibleName}
      style={{ width: size, height: size, display: "inline-flex", alignItems: "center", justifyContent: "center" }}
    >
      {codes.length > 0 ? codes.map((countryCode) => {
        const itemSize = Math.max(10, Math.floor(size / codes.length));
        return availableImages.includes(countryCode) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={countryCode} src={`/flags/${countryCode}.svg`} alt="" width={itemSize} height={itemSize} />
        ) : (
          <span key={countryCode} aria-hidden="true" style={{ fontSize: itemSize * 0.72, lineHeight: 1 }}>
            {countryFlagEmoji(countryCode)}
          </span>
        );
      }) : (
        <span aria-hidden="true" style={{ fontSize: Math.round(size * 0.72), lineHeight: 1 }}>🌐</span>
      )}
    </span>
  );
}
