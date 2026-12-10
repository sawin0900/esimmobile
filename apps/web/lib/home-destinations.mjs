export const HOME_DESTINATIONS = [
  { name: "Турция", code: "TR", image: "/images/turkey.jpg" },
  { name: "ОАЭ", code: "AE", image: "/images/uae.jpg" },
  { name: "Таиланд", code: "TH", image: "/images/thailand.jpg" },
  { name: "Европа", code: "EU", image: "/images/europe.jpg" },
  { name: "США", code: "US", image: "/images/usa.jpg" },
  { name: "Грузия", code: "GE", image: "/images/georgia.jpg" },
  { name: "Япония", code: "JP", image: "/images/tokyo.jpg" },
  { name: "Мальдивы", code: "MV", image: "/images/maldives.jpg" },
];

export function filterHomeDestinations(popularDestinationCodes) {
  if (!Array.isArray(popularDestinationCodes)) return [];
  const available = new Set(
    popularDestinationCodes
      .filter((code) => typeof code === "string")
      .map((code) => code.toUpperCase()),
  );
  return HOME_DESTINATIONS.filter((destination) => available.has(destination.code));
}
