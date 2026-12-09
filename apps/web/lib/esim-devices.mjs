export const deviceDirectoryCheckedAt = "2026-12-10";
export const deviceSourceSnapshotDate = "2026-10-28";
export const deviceSourceSnapshotUrl = "https://esimari.com/ru/";

export const deviceManufacturers = [
  { id: "apple", name: "Apple", sourceUrl: "https://support.apple.com/en-us/118669" },
  { id: "samsung", name: "Samsung", sourceUrl: "https://www.samsung.com/au/support/mobile-devices/esim-compatibility/" },
  { id: "google", name: "Google Pixel", sourceUrl: "https://support.google.com/pixelphone/answer/7086887?hl=en" },
  { id: "xiaomi", name: "Xiaomi", sourceUrl: "https://www.mi.com/global/support/esim/" },
  { id: "honor", name: "HONOR", sourceUrl: "https://www.honor.com/global/tech/honor-esim/" },
  { id: "huawei", name: "HUAWEI", sourceUrl: "https://consumer.huawei.com/rs/support/content/sr-latn15789961/" },
  { id: "motorola", name: "Motorola", sourceUrl: "https://en-us.support.motorola.com/app/answers/detail/a_id/181568/~/insert-or-remove-the-sim/sd-card---motorola-edge-50" },
  { id: "sony", name: "Sony", sourceUrl: "https://www.sony.co.uk/electronics/support/articles/00300757" },
  { id: "oneplus", name: "OnePlus", sourceUrl: "https://service.oneplus.com/au/search/search-detail?id=2151423#/" },
  { id: "oppo", name: "OPPO", sourceUrl: "https://support.oppo.com/mx/self-service/#/articleDetail/?aid=2282154" },
];

/**
 * @typedef {object} EsimDevice
 * @property {string} id
 * @property {string} manufacturerId
 * @property {string} manufacturer
 * @property {string} groupId
 * @property {string} category
 * @property {string} model
 * @property {string} [modelCode]
 * @property {"confirmed" | "regional_limitation" | "needs_verification"} status
 * @property {string} details
 * @property {string} sourceUrl
 */

const groups = [
  {
    id: "apple-iphone",
    manufacturerId: "apple",
    manufacturer: "Apple",
    category: "iPhone",
    sourceUrl: "https://support.apple.com/en-us/118669",
    status: "regional_limitation",
    details: "Apple подтверждает eSIM для iPhone XS, XS Max, XR и новее. Для материкового Китая eSIM поддерживают только iPhone Air, 17e, 18 Pro, 18 Pro Max и Duo. У моделей для Гонконга и Макао проверьте номер: некоторые версии имеют две физические SIM.",
    models: [
      "iPhone Duo",
      "iPhone 18 Pro Max",
      "iPhone 18 Pro",
      "iPhone 17e",
      "iPhone 17 Pro Max",
      "iPhone 17 Pro",
      "iPhone Air",
      "iPhone 17",
      "iPhone 16 Pro Max",
      "iPhone 16 Pro",
      "iPhone 16 Plus",
      "iPhone 16",
      "iPhone 16e",
      "iPhone 15 Pro Max",
      "iPhone 15 Pro",
      "iPhone 15 Plus",
      "iPhone 15",
      "iPhone 14 Pro Max",
      "iPhone 14 Pro",
      "iPhone 14 Plus",
      "iPhone 14",
      "iPhone 13 Pro Max",
      "iPhone 13 Pro",
      "iPhone 13 mini",
      "iPhone 13",
      "iPhone 12 Pro Max",
      "iPhone 12 Pro",
      "iPhone 12 mini",
      "iPhone 12",
      "iPhone 11 Pro Max",
      "iPhone 11 Pro",
      "iPhone 11",
      "iPhone XS Max",
      "iPhone XS",
      "iPhone XR",
      "iPhone SE (2022)",
      "iPhone SE (2020)",
    ],
  },
  {
    id: "apple-ipad",
    manufacturerId: "apple",
    manufacturer: "Apple",
    category: "iPad Wi-Fi + Cellular",
    sourceUrl: "https://support.apple.com/guide/ipad/set-up-cellular-service-ipad9a74b0b2/ipados",
    status: "needs_verification",
    details: "Только конфигурация Wi-Fi + Cellular. Наличие сотового модема само по себе не подтверждает eSIM для конкретного номера модели и региона; сверьте версию с Apple.",
    models: [
      "iPad Pro 13-inch (M5) Wi-Fi + Cellular",
      "iPad Pro 11-inch (M5) Wi-Fi + Cellular",
      "iPad Pro 13-inch (M4) Wi-Fi + Cellular",
      "iPad Pro 11-inch (M4) Wi-Fi + Cellular",
      "iPad Pro 12.9-inch (6th generation) Wi-Fi + Cellular",
      "iPad Pro 11-inch (4th generation) Wi-Fi + Cellular",
      "iPad Pro 12.9-inch (5th generation) Wi-Fi + Cellular",
      "iPad Pro 11-inch (3rd generation) Wi-Fi + Cellular",
      "iPad Air 13-inch (M4) Wi-Fi + Cellular",
      "iPad Air 11-inch (M4) Wi-Fi + Cellular",
      "iPad Air 13-inch (M3) Wi-Fi + Cellular",
      "iPad Air 11-inch (M3) Wi-Fi + Cellular",
      "iPad Air 13-inch (M2) Wi-Fi + Cellular",
      "iPad Air 11-inch (M2) Wi-Fi + Cellular",
      "iPad Air (5th generation) Wi-Fi + Cellular",
      "iPad mini (A17 Pro) Wi-Fi + Cellular",
      "iPad mini (6th generation) Wi-Fi + Cellular",
      "iPad (A16) Wi-Fi + Cellular",
      "iPad (10th generation) Wi-Fi + Cellular",
      "iPad (9th generation) Wi-Fi + Cellular",
    ],
  },
  {
    id: "samsung",
    manufacturerId: "samsung",
    manufacturer: "Samsung",
    category: "Galaxy",
    sourceUrl: "https://www.samsung.com/au/support/mobile-devices/esim-compatibility/",
    status: "regional_limitation",
    details: "Справка Samsung перечисляет эти устройства для австралийских вариантов; доступность eSIM зависит от региона продажи и операторской версии. Уточните точный код модели и пункт «Добавить eSIM».",
    models: [
      "Galaxy S26 Ultra",
      "Galaxy S26+",
      "Galaxy S26",
      "Galaxy S26 FE",
      "Galaxy S25 Ultra",
      "Galaxy S25+",
      "Galaxy S25 Edge",
      "Galaxy S25",
      "Galaxy S25 FE",
      "Galaxy S24 Ultra",
      "Galaxy S24+",
      "Galaxy S24",
      "Galaxy S24 FE",
      "Galaxy S23 Ultra",
      "Galaxy S23+",
      "Galaxy S23",
      "Galaxy S23 FE",
      "Galaxy S22 Ultra",
      "Galaxy S22+",
      "Galaxy S22",
      "Galaxy S21 Ultra",
      "Galaxy S21+",
      "Galaxy S21",
      "Galaxy S20 Ultra",
      "Galaxy S20+",
      "Galaxy S20",
      "Galaxy Z Fold8 Ultra",
      "Galaxy Z Fold8",
      "Galaxy Z Flip8",
      "Galaxy Z Fold7",
      "Galaxy Z Flip7",
      "Galaxy Z Flip7 FE",
      "Galaxy Z Fold6",
      "Galaxy Z Flip6",
      "Galaxy Z Fold5",
      "Galaxy Z Flip5",
      "Galaxy Z Fold4",
      "Galaxy Z Flip4",
      "Galaxy Z Fold3",
      "Galaxy Z Flip3",
      "Galaxy Z Fold2",
      "Galaxy Z Flip 5G",
      "Galaxy Z Flip",
      "Galaxy Fold",
      { model: "Galaxy Z TriFold", status: "needs_verification", details: "Эта модель не указана в проверенной австралийской справке Samsung; проверьте поддержку именно региональной версии." },
      "Galaxy Note20 Ultra",
      "Galaxy Note20",
      "Galaxy A56 5G",
      "Galaxy A55 5G",
      "Galaxy XCover7 Pro",
      "Galaxy XCover7",
      "Galaxy A36 5G",
      { model: "Galaxy A35 5G", status: "needs_verification", details: "Эта модель не указана в проверенной австралийской справке Samsung; проверьте поддержку именно региональной версии." },
      { model: "Galaxy A54 5G", status: "needs_verification", details: "Эта модель не указана в проверенной австралийской справке Samsung; проверьте поддержку именно региональной версии." },
    ],
  },
  {
    id: "google",
    manufacturerId: "google",
    manufacturer: "Google Pixel",
    category: "Pixel",
    sourceUrl: "https://support.google.com/pixelphone/answer/7086887?hl=en",
    status: "confirmed",
    details: "Google подтверждает eSIM для Pixel 4 и новее; оператор должен поддерживать eSIM. Для моделей Pixel 3 и 3a проверьте регион и вариант оператора.",
    models: [
      "Pixel 11 Pro Fold",
      "Pixel 11 Pro XL",
      "Pixel 11 Pro",
      "Pixel 11",
      "Pixel 10a",
      "Pixel 10 Pro Fold",
      "Pixel 10 Pro XL",
      "Pixel 10 Pro",
      "Pixel 10",
      "Pixel 9a",
      "Pixel 9 Pro Fold",
      "Pixel 9 Pro XL",
      "Pixel 9 Pro",
      "Pixel 9",
      "Pixel 8a",
      "Pixel 8 Pro",
      "Pixel 8",
      "Pixel Fold",
      "Pixel 7a",
      "Pixel 7 Pro",
      "Pixel 7",
      "Pixel 6a",
      "Pixel 6 Pro",
      "Pixel 6",
      "Pixel 5a (5G)",
      "Pixel 5",
      "Pixel 4a (5G)",
      "Pixel 4a",
      "Pixel 4 XL",
      "Pixel 4",
      "Pixel 3a XL",
      {
        model: "Pixel 3a",
        status: "regional_limitation",
        details: "Pixel 3a, купленные с услугой Verizon или в Японии, не поддерживают eSIM.",
      },
      {
        model: "Pixel 3 XL",
        status: "regional_limitation",
        details: "Нет eSIM у моделей из Австралии, Тайваня и Японии, а также у версий операторов США и Канады, кроме Sprint и Google Fi.",
      },
      {
        model: "Pixel 3",
        status: "regional_limitation",
        details: "Нет eSIM у моделей из Австралии, Тайваня и Японии, а также у версий операторов США и Канады, кроме Sprint и Google Fi.",
      },
    ],
  },
  {
    id: "xiaomi",
    manufacturerId: "xiaomi",
    manufacturer: "Xiaomi",
    category: "Xiaomi",
    sourceUrl: "https://www.mi.com/global/support/esim/",
    status: "regional_limitation",
    details: "Поддержка зависит от страны продажи и модификации. Проверьте EID и пункт добавления eSIM; само название Redmi или POCO поддержку не подтверждает.",
    models: [
      { model: "Xiaomi 15 Ultra", sourceUrl: "https://www.mi.com/global/product/xiaomi-15-ultra/specs/" },
      { model: "Xiaomi 15", sourceUrl: "https://www.mi.com/global/product/xiaomi-15/specs/" },
      { model: "Xiaomi 14T Pro", sourceUrl: "https://www.mi.com/global/product/xiaomi-14t-pro/specs/" },
      { model: "Xiaomi 14T", sourceUrl: "https://www.mi.com/global/product/xiaomi-14t/specs/" },
      { model: "Xiaomi 14", sourceUrl: "https://www.mi.com/global/product/xiaomi-14/specs/" },
      { model: "Xiaomi 13T Pro", status: "regional_limitation", details: "Официальная японская спецификация включает eSIM. Для других стран и региональных версий проверьте характеристики отдельно.", sourceUrl: "https://www.mi.com/jp/product/xiaomi-13t-pro/specs/" },
      { model: "Xiaomi 13T", status: "regional_limitation", details: "Официальная японская спецификация включает eSIM. Для других стран и региональных версий проверьте характеристики отдельно.", sourceUrl: "https://www.mi.com/jp/product/xiaomi-13t/specs/" },
      { model: "Xiaomi 13", sourceUrl: "https://www.mi.com/global/product/xiaomi-13/specs/" },
      { model: "Xiaomi 12T Pro", sourceUrl: "https://www.mi.com/global/product/xiaomi-12t-pro/specs/" },
    ],
  },
  {
    id: "honor",
    manufacturerId: "honor",
    manufacturer: "HONOR",
    category: "HONOR",
    sourceUrl: "https://www.honor.com/global/tech/honor-esim/",
    status: "regional_limitation",
    details: "HONOR включает эти модели в свой список, но предупреждает: eSIM может отсутствовать в зависимости от страны происхождения устройства. Проверьте EID и наличие «Добавить eSIM».",
    models: [
      "HONOR Magic8 Pro",
      "HONOR Magic7 Pro",
      "HONOR Magic6 Pro",
      "HONOR Magic5 Pro",
      "HONOR Magic4 Pro",
      "HONOR Magic V5",
      "HONOR Magic V3",
      "HONOR Magic V2",
      "HONOR Magic Vs",
      "HONOR 600 Pro",
      "HONOR 600",
      "HONOR 400 Pro",
      "HONOR 400",
      "HONOR 200 Pro",
      "HONOR 200",
      "HONOR 90",
      "HONOR Magic8 Lite",
      "HONOR Magic7 Lite",
      "HONOR 600 Lite",
      "HONOR 400 Lite",
      "HONOR X9d",
      "HONOR X9c",
      "HONOR X8c",
    ],
  },
  {
    id: "huawei",
    manufacturerId: "huawei",
    manufacturer: "HUAWEI",
    category: "HUAWEI",
    sourceUrl: "https://consumer.huawei.com/rs/support/content/sr-latn15789961/",
    status: "regional_limitation",
    details: "Региональная документация HUAWEI перечисляет эти модели и отдельные варианты SIM/памяти. Функция зависит от страны и версии; проверьте EID в разделе «О телефоне».",
    models: ["HUAWEI Mate 40 Pro", "HUAWEI P40 Pro", "HUAWEI P40"],
  },
  {
    id: "motorola",
    manufacturerId: "motorola",
    manufacturer: "Motorola",
    category: "Motorola",
    sourceUrl: "https://en-us.support.motorola.com/app/answers/detail/a_id/181568/~/insert-or-remove-the-sim/sd-card---motorola-edge-50",
    status: "needs_verification",
    details: "Расположение и доступность eSIM отличаются по рынкам. Указанная справка производителя относится к Edge 50; для другой модели и любой региональной версии проверьте настройки SIM и EID.",
    models: ["Motorola edge 50 Pro", "Motorola edge 50", "Motorola edge 40", "Motorola razr 50"],
  },
  {
    id: "sony",
    manufacturerId: "sony",
    manufacturer: "Sony",
    category: "Xperia",
    sourceUrl: "https://www.sony.co.uk/electronics/support/articles/00300757",
    status: "needs_verification",
    details: "В исходном списке указаны европейские варианты Xperia с модельными кодами. Страница Sony не открылась при последней проверке; сверьте код у производителя. Устройства с тем же названием из другого региона могут не поддерживать eSIM.",
    models: [
      { model: "Sony Xperia 10 VIII", modelCode: "XQ-GH54" },
      { model: "Sony Xperia 1 VIII", modelCode: "XQ-GE54" },
      { model: "Sony Xperia 10 VII", modelCode: "XQ-FE54" },
      { model: "Sony Xperia 1 VII", modelCode: "XQ-FS54" },
      { model: "Sony Xperia 10 VI", modelCode: "XQ-ES54" },
      { model: "Sony Xperia 1 VI", modelCode: "XQ-EC54" },
      { model: "Sony Xperia 10 V", modelCode: "XQ-DC54" },
      { model: "Sony Xperia 5 V", modelCode: "XQ-DE54" },
      { model: "Sony Xperia 1 V", modelCode: "XQ-DQ54" },
      { model: "Sony Xperia 10 IV", modelCode: "XQ-CC54" },
      { model: "Sony Xperia 5 IV", modelCode: "XQ-CQ54" },
    ],
  },
  {
    id: "oneplus",
    manufacturerId: "oneplus",
    manufacturer: "OnePlus",
    category: "OnePlus",
    sourceUrl: "https://service.oneplus.com/au/search/search-detail?id=2151423#/",
    status: "needs_verification",
    details: "Поддержка зависит от региональной версии, ПО и оператора. Для OnePlus 12 отдельно проверьте индийский вариант; характеристики глобальной версии не гарантируют поддержку у устройства из другого региона.",
    models: ["OnePlus 13", "OnePlus 12", "OnePlus 11 5G"],
  },
  {
    id: "oppo",
    manufacturerId: "oppo",
    manufacturer: "OPPO",
    category: "OPPO",
    sourceUrl: "https://support.oppo.com/mx/self-service/#/articleDetail/?aid=2282154",
    status: "needs_verification",
    details: "Список указывает эти модели, но справка OPPO загружается динамически и её список не удалось прочитать при последней проверке. Проверьте страну продажи и пункт управления eSIM в настройках мобильной сети.",
    models: ["OPPO Find X9 Pro", "OPPO Find X9", "OPPO Find X8 Pro", "OPPO Reno14"],
  },
];

/** @type {EsimDevice[]} */
export const esimDevices = groups.flatMap((group) =>
  group.models.map((entry, index) => {
    const model = typeof entry === "string" ? { model: entry } : entry;
    return {
      id: `${group.id}-${index + 1}`,
      manufacturerId: group.manufacturerId,
      manufacturer: group.manufacturer,
      groupId: group.id,
      category: group.category,
      model: model.model,
      ...(model.modelCode ? { modelCode: model.modelCode } : {}),
      status: model.status ?? group.status,
      details: model.details ?? group.details,
      sourceUrl: model.sourceUrl ?? group.sourceUrl,
    };
  }),
);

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
      [device.model, device.modelCode, device.manufacturer]
        .filter((value) => typeof value === "string")
        .some((value) => normalize(value).includes(normalizedQuery));

    return matchesManufacturer && matchesQuery;
  });
}
