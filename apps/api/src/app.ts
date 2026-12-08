import Fastify from "fastify";
import cookie from "@fastify/cookie";
import { prisma } from "./lib/auth";
import { sanitizeFoxReloadCompletedEvent, verifyFoxReloadWebhookSignature } from "./lib/foxreload-webhook";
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

type FoxReloadWebhookRecord = {
  id: string;
  type: "order.completed";
  createdAt: Date;
  remoteOrderId: string;
  idempotencyKey: string | null;
  payload: {
    id: string;
    type: "order.completed";
    createdAt: string;
    data: { id: string; status: "completed"; idempotencyKey: string | null };
  };
};

export function createApp(
  services: CatalogServices = foxreload,
  options: {
    logger?: boolean;
    persistFoxReloadWebhookEvent?: (data: FoxReloadWebhookRecord) => Promise<unknown>;
  } = {},
) {
  const app = Fastify({ logger: options.logger ?? true });
  app.register(cookie);

  // Preserve exact request bytes because FoxReload signs timestamp + "." + raw body.
  app.removeContentTypeParser("application/json");
  app.addContentTypeParser("application/json", { parseAs: "buffer", bodyLimit: 1024 * 1024 }, (req, body, done) => {
    (req as any).rawBody = body;
    try { done(null, JSON.parse((body as Buffer).toString("utf8"))); }
    catch { done(new Error("Invalid JSON body")); }
  });

  app.post("/api/webhooks/foxreload", async (req, reply) => {
    const secret = process.env.FOXRELOAD_WEBHOOK_SECRET || "";
    if (!secret) return reply.code(503).send({ error: "Webhook receiver is not configured" });
    const rawBody = (req as any).rawBody as Buffer | undefined;
    if (!rawBody) return reply.code(400).send({ error: "Invalid webhook body" });
    const signature = req.headers["x-webhook-signature"];
    const verification = verifyFoxReloadWebhookSignature(rawBody, typeof signature === "string" ? signature : undefined, secret);
    if (!verification.valid) return reply.code(401).send({ error: "Invalid webhook signature" });
    const event = req.body as { id?: unknown; type?: unknown };
    if (!event || typeof event !== "object" || typeof event.id !== "string" || event.id.length < 1 || event.id.length > 200 || typeof event.type !== "string") {
      return reply.code(400).send({ error: "Invalid webhook event" });
    }
    if (event.type !== "order.completed") return reply.code(204).send();
    const eventHeader = req.headers["x-webhook-event"];
    if (typeof eventHeader === "string" && eventHeader !== event.type) {
      return reply.code(400).send({ error: "Webhook event header does not match body" });
    }
    const sanitized = sanitizeFoxReloadCompletedEvent(req.body);
    if (!sanitized) return reply.code(400).send({ error: "Invalid order.completed payload" });
    try {
      const record: FoxReloadWebhookRecord = sanitized;
      if (options.persistFoxReloadWebhookEvent) {
        await options.persistFoxReloadWebhookEvent(record);
      } else {
        await prisma.foxReloadWebhookEvent.create({ data: record });
      }
      return reply.code(202).send({ received: true });
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "P2002") return reply.code(200).send({ received: true, duplicate: true });
      req.log.error({ err: error }, "Failed to persist FoxReload webhook event");
      return reply.code(503).send({ error: "Could not store webhook event" });
    }
  });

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
