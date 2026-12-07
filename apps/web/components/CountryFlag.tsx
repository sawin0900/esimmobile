type CountryFlagProps = {
  code?: string | null;
  size?: number;
};

export default function CountryFlag({ code, size = 28 }: CountryFlagProps) {
  const upper = code?.toUpperCase().trim();
  const available = [
    "TR", "AE", "TH", "EU", "US", "GE", "AU", "BA", "BH", "HN", "HT",
    "IN", "KW", "OM", "QA", "SA", "TN",
  ];
  const file = upper && available.includes(upper) ? upper : "GLOBE";

  return (
    <span
      className="countryFlag"
      style={{ width: size, height: size }}
      aria-label={upper || "Международный тариф"}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/flags/${file}.svg`} alt="" width={size} height={size} />
    </span>
  );
}
