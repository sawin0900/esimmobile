import { MetadataRoute } from "next";
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: "https://esimmobile.ru", lastModified: new Date() },
    { url: "https://esimmobile.ru/catalog", lastModified: new Date() },
  ];
}
