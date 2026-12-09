/**
 * Device claims are limited to what the linked manufacturer documentation supports.
 * The public eSIMari homepage and sitemap do not expose a compatible-device widget or model list.
 */
export const deviceDirectoryCheckedAt = "2026-12-10";

export const deviceManufacturers = [
  { id: "apple", name: "Apple" },
  { id: "samsung", name: "Samsung" },
  { id: "google", name: "Google Pixel" },
  { id: "xiaomi", name: "Xiaomi" },
  { id: "honor", name: "HONOR" },
  { id: "huawei", name: "HUAWEI" },
  { id: "motorola", name: "Motorola" },
  { id: "sony", name: "Sony" },
  { id: "oneplus", name: "OnePlus" },
  { id: "oppo", name: "OPPO" },
];

/**
 * @typedef {object} EsimDevice
 * @property {string} id
 * @property {string} manufacturerId
 * @property {string} manufacturer
 * @property {string} model
 * @property {string} [modelCode]
 * @property {"confirmed" | "regional_limitation" | "needs_verification"} status
 * @property {string} details
 * @property {string} sourceUrl
 */

/** @type {EsimDevice[]} */
export const esimDevices = [
  {
    id: "apple-iphone-xs",
    manufacturerId: "apple",
    manufacturer: "Apple",
    model: "iPhone XS",
    status: "regional_limitation",
    details: "Поддержка eSIM подтверждена Apple. Для материкового Китая, Гонконга и Макао действуют отдельные варианты устройств; проверьте регион и точный номер модели.",
    sourceUrl: "https://support.apple.com/en-us/118669",
  },
  {
    id: "apple-iphone-xs-max",
    manufacturerId: "apple",
    manufacturer: "Apple",
    model: "iPhone XS Max",
    status: "regional_limitation",
    details: "Поддержка eSIM подтверждена Apple. Для материкового Китая, Гонконга и Макао действуют отдельные варианты устройств; проверьте регион и точный номер модели.",
    sourceUrl: "https://support.apple.com/en-us/118669",
  },
  {
    id: "apple-iphone-xr",
    manufacturerId: "apple",
    manufacturer: "Apple",
    model: "iPhone XR",
    status: "regional_limitation",
    details: "Поддержка eSIM подтверждена Apple. Для материкового Китая, Гонконга и Макао действуют отдельные варианты устройств; проверьте регион и точный номер модели.",
    sourceUrl: "https://support.apple.com/en-us/118669",
  },
  {
    id: "google-pixel-3a",
    manufacturerId: "google",
    manufacturer: "Google Pixel",
    model: "Pixel 3a",
    status: "regional_limitation",
    details: "Google указывает поддержку eSIM для Pixel 3a и новее, но Pixel 3a, купленный в Японии, не поддерживает работу двух SIM одновременно. Совместимость также зависит от оператора.",
    sourceUrl: "https://support.google.com/pixelphone/answer/9449293?hl=en",
  },
  {
    id: "google-pixel-7",
    manufacturerId: "google",
    manufacturer: "Google Pixel",
    model: "Pixel 7",
    status: "confirmed",
    details: "Google указывает Pixel 7 как поддерживающий два профиля eSIM; доступность функции зависит от оператора.",
    sourceUrl: "https://support.google.com/pixelphone/answer/9449293?hl=en",
  },
  {
    id: "google-pixel-7-pro",
    manufacturerId: "google",
    manufacturer: "Google Pixel",
    model: "Pixel 7 Pro",
    status: "confirmed",
    details: "Google указывает Pixel 7 Pro как поддерживающий два профиля eSIM; доступность функции зависит от оператора.",
    sourceUrl: "https://support.google.com/pixelphone/answer/9449293?hl=en",
  },
  {
    id: "google-pixel-10",
    manufacturerId: "google",
    manufacturer: "Google Pixel",
    model: "Pixel 10",
    status: "regional_limitation",
    details: "В США Pixel 10 поддерживает только eSIM. Это региональное утверждение; проверьте модификацию для страны покупки и условия оператора.",
    sourceUrl: "https://support.google.com/pixelphone/answer/9449293?hl=en",
  },
];

const normalize = (value) => value.trim().toLocaleLowerCase();

/**
 * @param {EsimDevice[]} devices
 * @param {{ id: string }[]} manufacturers
 * @returns {Record<string, number>}
 */
export function getManufacturerCounts(devices = esimDevices, manufacturers = deviceManufacturers) {
  return Object.fromEntries(
    manufacturers.map(({ id }) => [id, devices.filter((device) => device.manufacturerId === id).length]),
  );
}

/**
 * @param {EsimDevice[]} devices
 * @param {{ query?: string, manufacturerId?: string }} filters
 * @returns {EsimDevice[]}
 */
export function filterEsimDevices(devices, { query = "", manufacturerId = "all" } = {}) {
  const normalizedQuery = normalize(query);
  return devices.filter((device) => {
    const matchesManufacturer = manufacturerId === "all" || device.manufacturerId === manufacturerId;
    const matchesQuery =
      !normalizedQuery ||
      [device.model, device.modelCode, device.manufacturer, device.details]
        .filter(Boolean)
        .some((value) => normalize(value).includes(normalizedQuery));

    return matchesManufacturer && matchesQuery;
  });
}
