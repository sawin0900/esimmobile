import { countryInfo } from "@/lib/countries";

type CountryFlagProps = {
  code?: string | null;
  size?: number;
};

export default function CountryFlag({ code, size = 28 }: CountryFlagProps) {
  const upper = code?.toUpperCase().trim();
  const accessibleName = countryInfo(code).name;
  const available = [
    "TR", "AE", "TH", "EU", "US", "GE", "AU", "BA", "BH", "HN", "HT",
    "IN", "KW", "OM", "QA", "SA", "TN",
  ];
  const file = upper && available.includes(upper) ? upper : "GLOBE";
  const regionName = upper && /^[A-Z]{2}$/.test(upper)
    ? new Intl.DisplayNames(["ru"], { type: "region" }).of(upper)
    : undefined;
  const emoji = upper && regionName && regionName !== upper
    ? String.fromCodePoint(...[...upper].map((letter) => letter.charCodeAt(0) + 127397))
    : "🌐";

  return (
    <span
      className="countryFlag"
      style={{ width: size, height: size, display: "inline-flex", alignItems: "center", justifyContent: "center" }}
      aria-label={accessibleName}
    >
      {file !== "GLOBE" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/flags/${file}.svg`} alt="" width={size} height={size} />
      ) : (
        <span aria-hidden="true" style={{ fontSize: Math.round(size * 0.72), lineHeight: 1 }}>{emoji}</span>
      )}
    </span>
  );
}
