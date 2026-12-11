export const HOME_DESTINATIONS = [
  { name: "Турция", code: "TR", image: "/images/turkey.jpg" },
  { name: "США", code: "US", image: "/images/usa.jpg" },
  { name: "Таиланд", code: "TH", image: "/images/thailand.jpg" },
  { name: "Япония", code: "JP", image: "/images/tokyo.jpg" },
  { name: "ОАЭ", code: "AE", image: "/images/uae.jpg" },
  { name: "Франция", code: "FR", image: "/images/france-home.png" },
  { name: "Германия", code: "DE", image: "/images/germany-home.png" },
  { name: "Испания", code: "ES", image: "/images/spain-home.png" },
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
