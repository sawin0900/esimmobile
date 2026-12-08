import { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: "https://esimmobile.ru", lastModified: new Date() },
    { url: "https://esimmobile.ru/catalog", lastModified: new Date() },
    { url: "https://esimmobile.ru/compatible-devices-esim", lastModified: new Date() },
    { url: "https://esimmobile.ru/terms", lastModified: new Date() },
    { url: "https://esimmobile.ru/privacy", lastModified: new Date() },
    { url: "https://esimmobile.ru/delete-account", lastModified: new Date() },
  ];
}
