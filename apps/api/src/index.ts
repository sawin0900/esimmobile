import Fastify from "fastify";
import cookie from "@fastify/cookie";
import { isConfigured, getCategories, searchProducts, getProduct, getAllEsimProducts } from "./services/foxreload";
import { authRoutes } from "./routes/auth";

const app = Fastify({ logger: true });
app.register(cookie);

function isValidPrice(p: any): boolean {
  const n = Number(p?.price);
  return Number.isFinite(n) && n > 0;
}

app.get("/health", async () => ({ status: "ok", service: "api", timestamp: new Date().toISOString() }));
app.get("/api/health", async () => ({ status: "ok", service: "api", timestamp: new Date().toISOString() }));

app.get("/api/catalog/status", async () => ({
  configured: isConfigured(),
  message: isConfigured() ? "ready" : "API key not configured",
}));

app.get("/api/catalog/categories", async (req, reply) => {
  try { return await getCategories(); }
  catch (e: any) { return reply.code(e.statusCode || 503).send({ error: "Каталог временно недоступен" }); }
});

app.get("/api/catalog/products", async (req, reply) => {
  try {
    const result = await getAllEsimProducts();
    const all = result.items || [];
    const valid = all.filter(isValidPrice);
    return {
      items: valid,
      total: valid.length,
      fetched: result.fetched,
      uniqueIds: result.uniqueIds,
      duplicatesRemoved: result.duplicatesRemoved,
      excluded: all.length - valid.length,
    };
  } catch (e: any) { return reply.code(e.statusCode || 503).send({ error: "Не удалось загрузить товары" }); }
});

app.get("/api/catalog/search", async (req, reply) => {
  try {
    const q = String((req.query as any).q || "").trim();
    if (!q || q.length < 2) return reply.code(400).send({ error: "Укажите запрос" });
    const all: any[] = [];
    for (let page = 0; page < 4; page++) {
      const batch = await searchProducts(q, "50", String(page * 50));
      const list = Array.isArray(batch) ? batch : (batch.items || []);
      if (!list.length) break;
      all.push(...list);
      if (list.length < 50) break;
    }
    return all.filter(isValidPrice);
  } catch (e: any) { return reply.code(e.statusCode || 503).send({ error: "Поиск временно недоступен" }); }
});

app.get("/api/catalog/products/:id", async (req, reply) => {
  try {
    const data = await getProduct((req.params as any).id);
    if (!isValidPrice(data)) return reply.code(404).send({ error: "Товар недоступен" });
    return data;
  } catch (e: any) { return reply.code(e.statusCode || 503).send({ error: "Товар не найден" }); }
});

app.register(authRoutes);

const port = Number(process.env.API_PORT) || 3001;
app.listen({ port, host: "0.0.0.0" }).then(() => console.log(`API listening on port ${port}`));
