import Fastify from "fastify";
import cookie from "@fastify/cookie";
import * as foxreload from "./services/foxreload";
import { extractCatalogItems, filterCatalogProducts, isValidCatalogProduct } from "./lib/catalog";

export type CatalogServices = {
  isConfigured: () => boolean;
  getCategories: () => Promise<unknown>;
  searchProducts: (query: string, limit?: string, offset?: string) => Promise<unknown>;
  getProduct: (id: string) => Promise<unknown>;
  getAllEsimProducts: () => Promise<unknown>;
};

function statusCode(error: unknown, fallback: number): number {
  if (!error || typeof error !== "object" || !("statusCode" in error)) return fallback;
  const value = error.statusCode;
  return typeof value === "number" && value >= 400 && value <= 599 ? value : fallback;
}

export function createApp(services: CatalogServices = foxreload, options: { logger?: boolean } = {}) {
  const app = Fastify({ logger: options.logger ?? true, trustProxy: "127.0.0.1" });
  app.register(cookie);

  app.get("/health", async () => ({ status: "ok", service: "api", timestamp: new Date().toISOString() }));
  app.get("/api/health", async () => ({ status: "ok", service: "api", timestamp: new Date().toISOString() }));

  app.get("/api/catalog/status", async () => ({
    configured: services.isConfigured(),
    message: services.isConfigured() ? "ready" : "API key not configured",
  }));

  app.get("/api/catalog/categories", async (_req, reply) => {
    try { return await services.getCategories(); }
    catch (error) { return reply.code(statusCode(error, 503)).send({ error: "Каталог временно недоступен" }); }
  });

  app.get("/api/catalog/products", async (_req, reply) => {
    try {
      const all = extractCatalogItems(await services.getAllEsimProducts());
      const { products, excluded, duplicatesRemoved } = filterCatalogProducts(all);
      return {
        items: products,
        total: products.length,
        fetched: all.length,
        uniqueIds: products.length,
        duplicatesRemoved,
        excluded,
      };
    } catch (error) {
      return reply.code(statusCode(error, 503)).send({ error: "Не удалось загрузить товары" });
    }
  });

  app.get("/api/catalog/search", async (req, reply) => {
    try {
      const query = (req.query as { q?: unknown }).q;
      const q = String(query || "").trim();
      if (!q || q.length < 2) return reply.code(400).send({ error: "Укажите запрос" });
      const all: unknown[] = [];
      for (let page = 0; page < 4; page++) {
        const batch = await services.searchProducts(q, "50", String(page * 50));
        const list = extractCatalogItems(batch);
        if (!list.length) break;
        all.push(...list);
        if (list.length < 50) break;
      }
      return filterCatalogProducts(all).products;
    } catch (error) {
      return reply.code(statusCode(error, 503)).send({ error: "Поиск временно недоступен" });
    }
  });

  app.get("/api/catalog/products/:id", async (req, reply) => {
    try {
      const id = (req.params as { id: string }).id;
      const data: unknown = await services.getProduct(id);
      if (!isValidCatalogProduct(data) || data.id !== id) {
        return reply.code(404).send({ error: "Товар недоступен" });
      }
      return data;
    } catch (error) {
      return reply.code(statusCode(error, 503)).send({ error: "Товар не найден" });
    }
  });

  return app;
}
