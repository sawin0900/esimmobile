import Fastify from "fastify";
import crypto from "node:crypto";
import cookie from "@fastify/cookie";
import { prisma, findSession } from "./lib/auth";
import { defaultRateLimitStore, enforceRateLimit, type RateLimitStore } from "./lib/rate-limit";
import { sanitizeFoxReloadCompletedEvent, verifyFoxReloadWebhookSignature } from "./lib/foxreload-webhook";
import * as foxreload from "./services/foxreload";
import { fulfillPaidOrder } from "./lib/foxreload-fulfillment";
import { createPrismaFulfillmentStore } from "./lib/foxreload-fulfillment-store";
import { normalizeFoxReloadCreatedOrder, normalizeFoxReloadOrderResponse, normalizeFoxReloadOrderDetails } from "./lib/foxreload-order-adapter";
import { processFoxReloadEsimCompletion } from "./lib/foxreload-esim-completion";
import { createPrismaEsimCompletionStore } from "./lib/foxreload-esim-completion-store";
import { createPallyBill, getPallyPaymentStatus, getPallyRefundStatus, isPallyConfigured } from "./services/pally";
import { createEnotInvoice, getEnotPaymentTariffs, isEnotConfigured, isEnotWebhookConfigured, verifyEnotWebhook } from "./services/enot";
import { createEnotCheckout, type EnotCheckoutDependencies } from "./lib/enot-checkout";
import { confirmEnotWebhook, type EnotWebhookDependencies } from "./lib/enot-webhook";
import { createEnotMarkPaidHandler, createEnotMarkRefundHandler } from "./lib/enot-payment-state";
import { serializeEnotSignaturePayload } from "./services/enot";
import { createCheckout, type CheckoutDependencies } from "./lib/pally-checkout";
import { applyRetailPricing } from "./lib/retail-pricing";
import { confirmPallyPostback, type PallyWebhookDependencies } from "./lib/pally-webhook";
import { classifyPallyRefundReplay, confirmPallyRefundPostback, type PallyRefundWebhookDependencies } from "./lib/pally-refund-webhook";
import { extractCatalogItems, filterCatalogProducts, isValidCatalogProduct } from "./lib/catalog";
import { createAsyncKeyedTtlCache, createAsyncTtlCache } from "./lib/async-cache";
import { isAllowedRequestOrigin } from "./lib/request-origin";
import { createApiLoggerOptions } from "./lib/logger";

export type CatalogServices = {
  isConfigured: () => boolean;
  getCategories: () => Promise<unknown>;
  searchProducts: (query: string, limit?: string, offset?: string) => Promise<unknown>;
  getProduct: (id: string) => Promise<unknown>;
  getAllEsimProducts: () => Promise<unknown>;
};

async function isPaymentProviderAllowed(provider: "PALLY" | "ENOT"): Promise<boolean> {
  const settings = await prisma.paymentProviderSettings.findUnique({
    where: { id: "default" },
    select: { pallyEnabled: true, enotEnabled: true },
  });
  return provider === "PALLY" ? Boolean(settings?.pallyEnabled) : Boolean(settings?.enotEnabled);
}

function statusCode(error: unknown, fallback: number): number {
  if (!error || typeof error !== "object" || !("statusCode" in error)) return fallback;
  const value = error.statusCode;
  return typeof value === "number" && value >= 400 && value <= 599 ? value : fallback;
}

type PallyWebhookRecord = {
  id: string;
  orderId: string | null;
  transactionId: string | null;
  callbackStatus: string | null;
  verificationStatus: string;
  reason: string;
  processedAt: Date;
  payload: Record<string, string>;
};

type EnotWebhookRecord = {
  id: string;
  invoiceId: string | null;
  orderId: string | null;
  callbackStatus: string | null;
  signatureValid: boolean;
  processingStatus: string;
  reason: string;
  processedAt: Date;
  payload: Record<string, unknown>;
};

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

const CATALOG_PAGE_SIZE = 24;
const MAX_CATALOG_PAGE_SIZE = 100;
const POPULAR_DESTINATIONS = [
  { code: "TR", name: "Турция" },
  { code: "AE", name: "ОАЭ" },
  { code: "TH", name: "Таиланд" },
  { code: "EU", name: "Европа" },
  { code: "US", name: "США" },
  { code: "GE", name: "Грузия" },
  { code: "JP", name: "Япония" },
  { code: "MV", name: "Мальдивы" },
  { code: "CN", name: "Китай" },
  { code: "VN", name: "Вьетнам" },
  { code: "IN", name: "Индия" },
  { code: "EG", name: "Египет" },
  { code: "GB", name: "Великобритания" },
  { code: "FR", name: "Франция" },
  { code: "DE", name: "Германия" },
  { code: "IT", name: "Италия" },
  { code: "ES", name: "Испания" },
  { code: "CH", name: "Швейцария" },
  { code: "CA", name: "Канада" },
];
const COUNTRY_DISPLAY_NAMES = new Intl.DisplayNames(["ru"], { type: "region" });
const COUNTRY_SEARCH_ALIASES: Record<string, string> = {
  AE: "ОАЭ",
  EU: "Европа",
  US: "США",
  KR: "Южная Корея",
  AN: "Нидерландские Антильские острова",
};

function catalogNumber(value: unknown): number | undefined {
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function catalogPageNumber(value: unknown, fallback: number): number {
  const parsed = catalogNumber(value);
  return parsed !== undefined && Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function productCountryCodes(value: unknown): string[] {
  if (typeof value !== "string") return [];
  return value.split(",").map((code) => code.trim().toUpperCase()).filter(Boolean);
}

function matchesCatalogSearch(product: { name: string; attributes: { country_code?: string } }, query: string): boolean {
  const countryCode = product.attributes.country_code || "";
  if (product.name.toLowerCase().includes(query) || countryCode.toLowerCase().includes(query)) return true;
  return productCountryCodes(countryCode).some((code) => {
    const localizedName = COUNTRY_SEARCH_ALIASES[code] || COUNTRY_DISPLAY_NAMES.of(code);
    return localizedName?.toLowerCase().includes(query) ?? false;
  });
}

export function createApp(
  services: CatalogServices = foxreload,
  options: {
    logger?: boolean;
    persistFoxReloadWebhookEvent?: (data: FoxReloadWebhookRecord) => Promise<unknown>;
    persistPallyWebhookEvent?: (data: PallyWebhookRecord) => Promise<unknown>;
    pallyWebhook?: PallyWebhookDependencies;
    pallyRefundWebhook?: PallyRefundWebhookDependencies;
    pallyCheckout?: CheckoutDependencies;
    enotWebhook?: EnotWebhookDependencies;
    enotCheckout?: EnotCheckoutDependencies;
    persistEnotWebhookEvent?: (data: EnotWebhookRecord) => Promise<unknown>;
    rateLimitStore?: RateLimitStore;
  } = {},
) {
  // The API is bound to loopback and receives requests through the local Next.js proxy.
  // Trust only loopback proxies so req.ip resolves the original client address safely.
  const app = Fastify({ logger: createApiLoggerOptions(options.logger ?? true), trustProxy: ["127.0.0.1", "::1"] });
  const rateLimitStore = options.rateLimitStore ?? defaultRateLimitStore;
  app.register(cookie);

  // Reject cross-origin browser mutations before route handlers can use session cookies.
  // Requests without Origin are server-to-server clients (webhooks/workers) and remain supported.
  app.addHook("onRequest", async (request, reply) => {
    if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return;
    const origin = request.headers.origin;
    if (typeof origin !== "string") {
      // Server-to-server callbacks may omit Origin, but cookie-authenticated
      // browser mutations must prove their origin to prevent CSRF.
      if (/(?:^|;)\s*esim_session=/.test(request.headers.cookie || "")) {
        return reply.code(403).send({ error: "Недопустимый источник запроса" });
      }
      return;
    }
    if (!isAllowedRequestOrigin(origin, process.env.APP_URL)) {
      return reply.code(403).send({ error: "Недопустимый источник запроса" });
    }
  });

  // Cache supplier catalog reads briefly and coalesce concurrent misses to protect upstream API limits.
  const getCachedCategories = createAsyncTtlCache(() => services.getCategories(), 60_000);
  const getCachedAllProducts = createAsyncTtlCache(() => services.getAllEsimProducts(), 60_000);
  const getCachedCatalog = createAsyncTtlCache(async () => {
    const all = extractCatalogItems(await getCachedAllProducts());
    const { products, excluded, duplicatesRemoved } = filterCatalogProducts(all);
    const countryCodes = [...new Set(products.flatMap((product) => productCountryCodes(product.attributes.country_code)))].sort();
    const popularDestinationCodes = POPULAR_DESTINATIONS
      .filter((destination) => products.some((product) => {
        const codes = productCountryCodes(product.attributes.country_code);
        return codes.includes(destination.code) || product.name.toLowerCase().includes(destination.name.toLowerCase());
      }))
      .map((destination) => destination.code);
    return {
      products: products.map((product) => applyRetailPricing(product)),
      total: products.length,
      fetched: all.length,
      uniqueIds: products.length,
      duplicatesRemoved,
      excluded,
      countryCodes,
      popularDestinationCodes,
    };
  }, 60_000);
  const getCachedProduct = createAsyncKeyedTtlCache((id: string) => services.getProduct(id), 60_000, 256);
  const getCachedSearch = createAsyncKeyedTtlCache(async (query: string) => {
    const all: unknown[] = [];
    for (let page = 0; page < 4; page++) {
      const batch = await services.searchProducts(query, "50", String(page * 50));
      const list = extractCatalogItems(batch);
      if (!list.length) break;
      all.push(...list);
      if (list.length < 50) break;
    }
    return filterCatalogProducts(all).products.map(product => applyRetailPricing(product));
  }, 30_000, 128);

  // Preserve exact request bytes because FoxReload signs timestamp + "." + raw body.
  app.removeContentTypeParser("application/json");
  app.addContentTypeParser("application/json", { parseAs: "buffer", bodyLimit: 1024 * 1024 }, (req, body, done) => {
    (req as any).rawBody = body;
    try { done(null, JSON.parse((body as Buffer).toString("utf8"))); }
    catch { done(new Error("Invalid JSON body")); }
  });

  app.addContentTypeParser("application/x-www-form-urlencoded", { parseAs: "string", bodyLimit: 64 * 1024 }, (_req, body, done) => {
    try { done(null, Object.fromEntries(new URLSearchParams(body as string))); }
    catch { done(new Error("Invalid form body")); }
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


  const checkoutDependencies: CheckoutDependencies = options.pallyCheckout || {
    isEnabled: () => process.env.PALLY_CHECKOUT_ENABLED === "true",
    isPallyConfigured,
    getProduct: services.getProduct,
    createPendingOrder: async (input) => {
      const existing = await prisma.order.findUnique({
        where: { checkoutRequestId: input.requestKey },
        include: { payment: true },
      });
      if (existing) {
        if (existing.userId !== input.userId || existing.productId !== input.productId || !existing.payment) {
          throw Object.assign(new Error("Idempotency key already used"), { statusCode: 409 });
        }
        return {
          orderId: existing.id,
          paymentId: existing.payment.id,
          amount: existing.payment.amount.toString(),
          existing: true,
          paymentUrl: existing.payment.pallyPaymentUrl,
          paymentStatus: existing.payment.status,
        };
      }
      const order = await prisma.order.create({
        data: {
          userId: input.userId,
          checkoutRequestId: input.requestKey,
          productId: input.productId,
          productName: input.productName,
          quantity: 1,
          status: "awaiting_payment",
          total: input.amount,
          supplierCost: input.supplierCost,
          retailMarkupPercent: input.markupPercent,
          payment: {
            create: {
              amount: input.amount,
              currency: "RUB",
              status: "CREATING",
            },
          },
        },
        include: { payment: true },
      });
      if (!order.payment) throw new Error("Payment record was not created");
      return {
        orderId: order.id,
        paymentId: order.payment.id,
        amount: order.payment.amount.toString(),
        existing: false,
        paymentUrl: null,
        paymentStatus: order.payment.status,
      };
    },
    createBill: createPallyBill,
    saveBill: async (paymentId, billId, paymentUrl) => {
      await prisma.payment.update({
        where: { id: paymentId },
        data: { pallyBillId: billId, pallyPaymentUrl: paymentUrl, status: "PENDING" },
      });
    },
    markBillCreationFailed: async (paymentId) => {
      await prisma.$transaction(async (tx) => {
        const payment = await tx.payment.update({
          where: { id: paymentId },
          data: { status: "BILL_CREATE_UNKNOWN" },
        });
        await tx.order.update({ where: { id: payment.orderId }, data: { status: "payment_review" } });
      });
    },
  };

  app.post("/api/checkout", async (req, reply) => {
    if (!checkoutDependencies.isEnabled() || (!options.pallyCheckout && !(await isPaymentProviderAllowed("PALLY")))) return reply.code(404).send({ error: "Not found" });
    const ip = req.ip || "unknown";
    if (!await enforceRateLimit(req, reply, rateLimitStore, `checkout:${ip}`, 10, 60000)) return;
    const token = (req as any).cookies?.["esim_session"];
    if (!token) return reply.code(401).send({ error: "Не авторизован" });
    const session = await findSession(token);
    if (!session || session.expiresAt < new Date()) {
      return reply.code(401).send({ error: "Не авторизован" });
    }
    const body = req.body as Record<string, unknown>;
    const productId = typeof body?.productId === "string" ? body.productId : "";
    const paymentMethod = body?.paymentMethod;
    const requestKey = req.headers["idempotency-key"];
    if (typeof requestKey !== "string" || !/^[A-Za-z0-9._:-]{8,128}$/.test(requestKey)) {
      return reply.code(400).send({ error: "Некорректный Idempotency-Key" });
    }
    try {
      const result = await createCheckout({
        userId: session.userId,
        productId,
        paymentMethod: paymentMethod as "BANK_CARD" | "SBP",
        requestKey,
      }, checkoutDependencies);
      return reply.code(200).send(result);
    } catch (error) {
      const code = error && typeof error === "object" && "statusCode" in error &&
        typeof error.statusCode === "number" ? error.statusCode : 503;
      if (code >= 500) req.log.error({ err: error }, "Checkout bill creation failed");
      return reply.code(code).send({ error: code === 404 ? "Товар недоступен" : code === 409 ? "Не удалось безопасно повторить оформление" : code === 400 ? "Некорректные данные заказа" : "Оплата временно недоступна" });
    }
  });

  const enotCheckoutDependencies: EnotCheckoutDependencies = options.enotCheckout || {
    isEnabled: () => process.env.ENOT_CHECKOUT_ENABLED === "true",
    isConfigured: isEnotConfigured,
    getProduct: getCachedProduct,
    getEnabledServices: async () => {
      const saved = await prisma.enotPaymentSettings.findUnique({ where: { id: "default" } });
      return Array.isArray(saved?.enabledServices) ? saved.enabledServices.filter((item): item is string => typeof item === "string") : [];
    },
    getPaymentTariffs: getEnotPaymentTariffs,
    createInvoice: createEnotInvoice,
    createPendingOrder: async input => {
      const existing = await prisma.order.findUnique({
        where: { checkoutRequestId: input.requestKey },
        include: { payment: true },
      });
      if (existing) {
        if (existing.userId !== input.userId || existing.productId !== input.productId ||
            !existing.payment || existing.payment.provider !== "ENOT") {
          throw Object.assign(new Error("Idempotency key already used"), { statusCode: 409 });
        }
        return {
          orderId: existing.id,
          paymentId: existing.payment.id,
          amount: existing.payment.amount.toString(),
          existing: true,
          paymentUrl: existing.payment.enotPaymentUrl,
          paymentStatus: existing.payment.status,
        };
      }
      const order = await prisma.order.create({
        data: {
          userId: input.userId,
          checkoutRequestId: input.requestKey,
          productId: input.productId,
          productName: input.productName,
          quantity: 1,
          status: "awaiting_payment",
          total: input.amount,
          supplierCost: input.supplierCost,
          retailMarkupPercent: input.markupPercent,
          payment: {
            create: {
              provider: "ENOT",
              amount: input.amount,
              currency: "RUB",
              status: "CREATING",
            },
          },
        },
        include: { payment: true },
      });
      if (!order.payment) throw new Error("ENOT payment record was not created");
      return {
        orderId: order.id,
        paymentId: order.payment.id,
        amount: order.payment.amount.toString(),
        existing: false,
        paymentUrl: null,
        paymentStatus: order.payment.status,
      };
    },
    saveInvoice: async (paymentId, invoiceId, paymentUrl, service) => {
      await prisma.payment.update({
        where: { id: paymentId },
        data: { enotInvoiceId: invoiceId, enotPaymentUrl: paymentUrl, enotService: service, status: "PENDING" },
      });
    },
    markInvoiceCreationUnknown: async paymentId => {
      await prisma.$transaction(async tx => {
        const payment = await tx.payment.update({ where: { id: paymentId }, data: { status: "BILL_CREATE_UNKNOWN" } });
        await tx.order.update({ where: { id: payment.orderId }, data: { status: "payment_review" } });
      });
    },
  };

  app.post("/api/checkout/enot", async (req, reply) => {
    if (!enotCheckoutDependencies.isEnabled() || (!options.enotCheckout && !(await isPaymentProviderAllowed("ENOT")))) return reply.code(404).send({ error: "Not found" });
    const ip = req.ip || "unknown";
    if (!await enforceRateLimit(req, reply, rateLimitStore, `checkout-enot:${ip}`, 10, 60000)) return;
    const token = (req as any).cookies?.["esim_session"];
    if (!token) return reply.code(401).send({ error: "Не авторизован" });
    const session = await findSession(token);
    if (!session || session.expiresAt < new Date()) return reply.code(401).send({ error: "Не авторизован" });
    const body = req.body as Record<string, unknown>;
    const productId = typeof body?.productId === "string" ? body.productId : "";
    const service = typeof body?.service === "string" ? body.service : "";
    const requestKey = req.headers["idempotency-key"];
    if (typeof requestKey !== "string" || !/^[A-Za-z0-9._:-]{8,128}$/.test(requestKey)) {
      return reply.code(400).send({ error: "Некорректный Idempotency-Key" });
    }
    try {
      const result = await createEnotCheckout({ userId: session.userId, productId, service, requestKey }, enotCheckoutDependencies);
      return reply.code(200).send(result);
    } catch (error) {
      const code = error && typeof error === "object" && "statusCode" in error && typeof error.statusCode === "number" ? error.statusCode : 503;
      if (code >= 500) req.log.error({ err: error }, "ENOT invoice creation failed");
      return reply.code(code).send({
        error: code === 404 ? "Товар недоступен" :
          code === 409 ? "Не удалось безопасно создать или повторить счёт" :
          code === 400 ? "Некорректные данные заказа или способ оплаты" :
          "Оплата временно недоступна",
      });
    }
  });

  app.post("/api/webhooks/enot", async (req, reply) => {
    const deps = options.enotWebhook;
    if (!deps && !isEnotWebhookConfigured()) {
      return reply.code(503).send({ error: "ENOT webhook receiver is not configured" });
    }
    const fields = req.body as Record<string, unknown>;
    if (!fields || typeof fields !== "object" || Array.isArray(fields)) {
      return reply.code(400).send({ error: "Invalid ENOT webhook" });
    }
    const signatureHeader = req.headers["x-api-sha256-signature"];
    const signature = typeof signatureHeader === "string" ? signatureHeader : "";
    const dependencies: EnotWebhookDependencies = deps || {
      verifySignature: (payload, supplied) => verifyEnotWebhook(payload, supplied),
      getPaymentByOrderId: async (orderId) => {
        const payment = await prisma.payment.findUnique({ where: { orderId } });
        if (!payment) return null;
        return {
          id: payment.id,
          orderId: payment.orderId,
          provider: payment.provider,
          amount: payment.amount.toString(),
          currency: payment.currency,
          invoiceId: payment.enotInvoiceId,
          status: payment.status,
        };
      },
      markPaid: createEnotMarkPaidHandler(prisma),
      markFailed: async (paymentId, status) => {
        await prisma.$transaction(async tx => {
          const payment = await tx.payment.findUnique({ where: { id: paymentId } });
          if (!payment) return;
          const updated = await tx.payment.updateMany({
            where: { id: paymentId, provider: "ENOT", status: { in: ["CREATING", "PENDING", "BILL_CREATE_UNKNOWN"] } },
            data: { status },
          });
          if (updated.count > 0) await tx.order.update({ where: { id: payment.orderId }, data: { status: "cancelled" } });
        });
      },
      markRefund: createEnotMarkRefundHandler(prisma),
    };
    const safePayload: Record<string, unknown> = {};
    for (const key of ["invoice_id", "order_id", "status", "amount", "currency", "pay_service", "credited", "pay_time", "type", "code", "refund_amount", "refund_reason", "refund_time", "reject_time"]) {
      const value = fields[key];
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") safePayload[key] = value;
    }
    const eventId = crypto.createHash("sha256")
      .update(serializeEnotSignaturePayload(fields))
      .update(":")
      .update(signature)
      .digest("hex");
    try {
      const result = await confirmEnotWebhook(fields, signature, dependencies);
      const signatureValid = result.reason !== "invalid_signature";
      const record: EnotWebhookRecord = {
        id: eventId,
        invoiceId: typeof fields.invoice_id === "string" ? fields.invoice_id : null,
        orderId: typeof fields.order_id === "string" ? fields.order_id : null,
        callbackStatus: typeof fields.status === "string" ? fields.status : null,
        signatureValid,
        processingStatus: result.accepted ? (result.reason === "paid" ? "VERIFIED_PAID" :
          result.reason === "refund_review" ? "REFUND_REVIEW" : "ACKNOWLEDGED") : "REJECTED",
        reason: result.reason,
        processedAt: new Date(),
        payload: safePayload,
      };
      if (options.persistEnotWebhookEvent) await options.persistEnotWebhookEvent(record);
      else {
        try { await prisma.enotWebhookEvent.create({ data: record as any }); }
        catch (error) {
          if (!(error && typeof error === "object" && "code" in error && error.code === "P2002")) throw error;
        }
      }
      if (result.accepted) return reply.code(200).send({ received: true, result: result.reason });
      return reply.code(result.reason === "invalid_signature" ? 401 : 409).send({ error: result.reason });
    } catch (error) {
      req.log.error({ err: error }, "ENOT webhook processing failed");
      return reply.code(503).send({ error: "Could not process ENOT webhook" });
    }
  });

  app.post("/api/webhooks/pally", async (req, reply) => {
    const deps = options.pallyWebhook;
    if (!deps && !process.env.PALLY_API_TOKEN) {
      return reply.code(503).send({ error: "Pally webhook receiver is not configured" });
    }
    const fields = req.body as Record<string, unknown>;
    if (!fields || typeof fields !== "object" || Array.isArray(fields)) {
      return reply.code(400).send({ error: "Invalid Pally postback" });
    }
    const dependencies: PallyWebhookDependencies = deps || {
      apiToken: process.env.PALLY_API_TOKEN || "",
      getPaymentByOrderId: async (orderId) => {
        const payment = await prisma.payment.findUnique({ where: { orderId } });
        if (!payment) return null;
        return {
          id: payment.id,
          orderId: payment.orderId,
          amount: payment.amount.toString(),
          currency: payment.currency,
          pallyBillId: payment.pallyBillId,
          status: payment.status,
          pallyTransactionId: payment.pallyTransactionId,
        };
      },
      getPaymentStatus: getPallyPaymentStatus,
      markPaid: async (paymentId, transactionId, paidAt) => {
        await prisma.$transaction(async (tx) => {
          const updated = await tx.payment.updateMany({
            where: { id: paymentId, status: { in: ["CREATING", "PENDING", "BILL_CREATE_UNKNOWN"] } },
            data: { status: "PAID", pallyTransactionId: transactionId, paidAt },
          });
          if (updated.count === 0) {
            const current = await tx.payment.findUnique({ where: { id: paymentId } });
            if (current?.status === "PAID" && current.pallyTransactionId === transactionId) return;
            throw new Error("Payment was already processed with a different transaction");
          }
          const current = await tx.payment.findUnique({ where: { id: paymentId } });
          if (current) await tx.order.update({ where: { id: current.orderId }, data: { status: "paid", fulfillmentStatus: "QUEUED", fulfillmentError: null, fulfillmentUpdatedAt: new Date() } });
        });
      },
    };
    try {
      const result = await confirmPallyPostback(fields, dependencies);
      const safePayload: Record<string, string> = {};
      for (const key of ["OutSum", "InvId", "Status", "TrsId", "CurrencyIn", "PaymentMethod"]) {
        const value = fields[key];
        if (typeof value === "string" && value.length <= 256) safePayload[key] = value;
      }
      const signature = typeof fields.SignatureValue === "string" ? fields.SignatureValue : "";
      const eventId = crypto.createHash("sha256").update(JSON.stringify({ safePayload, signature })).digest("hex");
      const record: PallyWebhookRecord = {
        id: eventId,
        orderId: safePayload.InvId || null,
        transactionId: safePayload.TrsId || null,
        callbackStatus: safePayload.Status || null,
        verificationStatus: result.accepted ? (result.reason === "paid" ? "VERIFIED_PAID" : "ACKNOWLEDGED") : "REJECTED",
        reason: result.reason,
        processedAt: new Date(),
        payload: safePayload,
      };
      if (options.persistPallyWebhookEvent) {
        await options.persistPallyWebhookEvent(record);
      } else {
        try {
          await prisma.pallyWebhookEvent.create({ data: record });
        } catch (persistError) {
          if (!(persistError && typeof persistError === "object" && "code" in persistError && persistError.code === "P2002")) throw persistError;
        }
      }
      if (result.accepted) return reply.code(200).send({ received: true, result: result.reason });
      const code = result.reason === "invalid_signature" ? 401 : 409;
      return reply.code(code).send({ error: result.reason });
    } catch (error) {
      const safePayload: Record<string, string> = {};
      for (const key of ["OutSum", "InvId", "Status", "TrsId", "CurrencyIn", "PaymentMethod"]) {
        const value = fields[key];
        if (typeof value === "string" && value.length <= 256) safePayload[key] = value;
      }
      const signature = typeof fields.SignatureValue === "string" ? fields.SignatureValue : "";
      const eventId = crypto.createHash("sha256").update(JSON.stringify({ safePayload, signature })).digest("hex");
      const record: PallyWebhookRecord = {
        id: eventId,
        orderId: safePayload.InvId || null,
        transactionId: safePayload.TrsId || null,
        callbackStatus: safePayload.Status || null,
        verificationStatus: "PROCESSING_ERROR",
        reason: error instanceof Error ? error.name : "UNKNOWN_ERROR",
        processedAt: new Date(),
        payload: safePayload,
      };
      try {
        if (options.persistPallyWebhookEvent) await options.persistPallyWebhookEvent(record);
        else {
          try { await prisma.pallyWebhookEvent.create({ data: record }); }
          catch (persistError) {
            if (!(persistError && typeof persistError === "object" && "code" in persistError && persistError.code === "P2002")) throw persistError;
          }
        }
      } catch (persistError) {
        req.log.error({ err: persistError }, "Failed to persist Pally processing error");
      }
      req.log.error({ err: error }, "Failed to confirm or record Pally postback");
      return reply.code(503).send({ error: "Could not confirm payment" });
    }
  });

  app.post("/api/webhooks/pally/refund", async (req, reply) => {
    const deps = options.pallyRefundWebhook;
    if (!deps && !process.env.PALLY_API_TOKEN) {
      return reply.code(503).send({ error: "Pally refund webhook receiver is not configured" });
    }
    const fields = req.body as Record<string, unknown>;
    if (!fields || typeof fields !== "object" || Array.isArray(fields)) {
      return reply.code(400).send({ error: "Invalid Pally refund postback" });
    }
    const dependencies: PallyRefundWebhookDependencies = deps || {
      apiToken: process.env.PALLY_API_TOKEN || "",
      getPaymentByOrderId: async orderId => {
        const payment = await prisma.payment.findUnique({ where: { orderId } });
        if (!payment) return null;
        return { id: payment.id, orderId: payment.orderId, amount: payment.amount.toString(),
          currency: payment.currency, pallyBillId: payment.pallyBillId, status: payment.status };
      },
      getPaymentByBillId: async billId => {
        const payment = await prisma.payment.findUnique({ where: { pallyBillId: billId } });
        if (!payment) return null;
        return { id: payment.id, orderId: payment.orderId, amount: payment.amount.toString(),
          currency: payment.currency, pallyBillId: payment.pallyBillId, status: payment.status };
      },
      getRefundStatus: getPallyRefundStatus,
      markRefund: async (paymentId, refundAmount, refundId) => prisma.$transaction(async tx => {
        // Use the same row lock as eSIM finalization so refund and delivery cannot cross.
        await tx.$queryRaw`SELECT "id" FROM "Payment" WHERE "id" = ${paymentId} FOR UPDATE`;
        const payment = await tx.payment.findUnique({ where: { id: paymentId }, include: { order: { select: { fulfillmentStatus: true } } } });
        if (!payment) throw new Error("Pally payment not found");
        const currentStatus = payment.status;
        if (currentStatus === "REFUNDED" || currentStatus === "REFUND_REVIEW") {
          const priorRefund = currentStatus === "REFUNDED" ? await tx.pallyWebhookEvent.findFirst({
            where: { transactionId: refundId, verificationStatus: { in: ["VERIFIED_REFUND", "REFUND_REVIEW"] } },
            select: { id: true },
          }) : null;
          return classifyPallyRefundReplay(currentStatus, Boolean(priorRefund))!;
        }
        if (currentStatus !== "PAID") throw new Error("Pally payment is not refundable in its current state");
        const toCents = (value: string) => { const [whole, fraction = ""] = value.split("."); return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0")); };
        const fullRefund = toCents(refundAmount) >= toCents(payment.amount.toString());
        const nextStatus = fullRefund ? "REFUNDED" : "REFUND_REVIEW";
        const updated = await tx.payment.updateMany({
          where: { id: paymentId, provider: "PALLY", status: "PAID" },
          data: { status: nextStatus },
        });
        if (updated.count === 0) {
          const latest = await tx.payment.findUnique({ where: { id: paymentId } });
          if (latest?.status === "REFUNDED") {
            // The first transaction may have committed the payment state before its
            // webhook event is persisted. Without a matching refund ID, fail closed
            // into manual review rather than acknowledging a distinct concurrent refund.
            const priorRefund = await tx.pallyWebhookEvent.findFirst({
              where: { transactionId: refundId, verificationStatus: { in: ["VERIFIED_REFUND", "REFUND_REVIEW"] } },
              select: { id: true },
            });
            return classifyPallyRefundReplay(latest.status, Boolean(priorRefund))!;
          }
          if (latest?.status === "REFUND_REVIEW") return classifyPallyRefundReplay(latest.status, false)!;
          throw new Error("Pally payment changed during refund processing");
        }
        await tx.order.update({ where: { id: payment.orderId }, data: { status: fullRefund ? "refunded" : "payment_review" } });
        // A refunded order with an already-delivered eSIM needs an explicit manual supplier/revocation review.
        if (fullRefund && payment.order.fulfillmentStatus === "DELIVERED") return "REFUND_REVIEW" as const;
        return nextStatus;
      }),
    };
    const safePayload: Record<string, string> = {};
    for (const key of ["Id", "Amount", "Currency", "Status", "InvId", "BillId", "PaymentId"]) {
      const value = fields[key];
      if (typeof value === "string" && value.length <= 256) safePayload[key] = value;
    }
    const signature = typeof fields.SignatureValue === "string" ? fields.SignatureValue : "";
    const eventId = crypto.createHash("sha256").update(JSON.stringify({ type: "refund", safePayload, signature })).digest("hex");
    try {
      const result = await confirmPallyRefundPostback(fields, dependencies);
      const record: PallyWebhookRecord = {
        id: eventId,
        orderId: safePayload.InvId || null,
        transactionId: safePayload.Id || null,
        callbackStatus: safePayload.Status || null,
        verificationStatus: result.accepted ?
          (result.reason === "refunded" || result.reason === "already_processed" ? "VERIFIED_REFUND" :
            result.reason === "refund_review" ? "REFUND_REVIEW" : "ACKNOWLEDGED") : "REJECTED",
        reason: result.reason,
        processedAt: new Date(),
        payload: safePayload,
      };
      if (options.persistPallyWebhookEvent) await options.persistPallyWebhookEvent(record);
      else {
        try { await prisma.pallyWebhookEvent.create({ data: record }); }
        catch (error) { if (!(error && typeof error === "object" && "code" in error && error.code === "P2002")) throw error; }
      }
      if (result.accepted) return reply.code(200).send({ received: true, result: result.reason });
      return reply.code(result.reason === "invalid_signature" ? 401 : 409).send({ error: result.reason });
    } catch (error) {
      const record: PallyWebhookRecord = {
        id: eventId, orderId: safePayload.InvId || null, transactionId: safePayload.Id || null,
        callbackStatus: safePayload.Status || null, verificationStatus: "PROCESSING_ERROR",
        reason: error instanceof Error ? error.name : "UNKNOWN_ERROR", processedAt: new Date(), payload: safePayload,
      };
      try {
        if (options.persistPallyWebhookEvent) await options.persistPallyWebhookEvent(record);
        else {
          try { await prisma.pallyWebhookEvent.create({ data: record }); }
          catch (persistError) { if (!(persistError && typeof persistError === "object" && "code" in persistError && persistError.code === "P2002")) throw persistError; }
        }
      } catch (persistError) { req.log.error({ err: persistError }, "Failed to persist Pally refund processing error"); }
      req.log.error({ err: error }, "Failed to verify or apply Pally refund postback");
      return reply.code(503).send({ error: "Could not confirm refund" });
    }
  });

  app.post("/api/internal/fulfillment/run", async (req, reply) => {
    const secret = process.env.FULFILLMENT_WORKER_TOKEN || "";
    const authorization = req.headers.authorization || "";
    const supplied = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    const suppliedBytes = Buffer.from(supplied);
    const secretBytes = Buffer.from(secret);
    if (!secret || suppliedBytes.length !== secretBytes.length ||
        !crypto.timingSafeEqual(suppliedBytes, secretBytes)) {
      return reply.code(401).send({ error: "Unauthorized" });
    }
    if (!/^[a-f0-9]{64}$/i.test(process.env.ESIM_ENCRYPTION_KEY || "")) {
      return reply.code(503).send({ error: "eSIM encryption is not configured" });
    }
    if (!foxreload.isConfigured()) return reply.code(503).send({ error: "FoxReload is not configured" });

    const queued = await prisma.order.findMany({
      where: { status: "paid", fulfillmentStatus: "QUEUED", payment: { is: { status: "PAID" } } },
      orderBy: { createdAt: "asc" },
      take: 10,
      select: { id: true },
    });
    const store = createPrismaFulfillmentStore(prisma);
    const results = [];
    for (const order of queued) {
      try {
        const result = await fulfillPaidOrder(order.id, {
          ...store,
          findSupplierOrderByIdempotencyKey: async key =>
            normalizeFoxReloadOrderResponse(await foxreload.findOrderByIdempotencyKey(key), key),
          createSupplierOrder: async input =>
            normalizeFoxReloadCreatedOrder(await foxreload.createOrder(input)),
          paySupplierOrder: async id => foxreload.payOrder(id),
        });
        results.push({ orderId: order.id, state: result.state });
      } catch (error) {
        req.log.error({ err: error, orderId: order.id }, "Fulfillment worker failed");
        results.push({ orderId: order.id, state: "REVIEW" });
      }
    }
    const staleLeaseBefore = new Date(Date.now() - 5 * 60 * 1000);
    const pendingEvents = await prisma.foxReloadWebhookEvent.findMany({
      where: {
        OR: [
          { status: "RECEIVED" },
          { status: "PROCESSING", processingStartedAt: { lt: staleLeaseBefore } },
        ],
      },
      orderBy: { receivedAt: "asc" },
      take: 20,
      select: { id: true },
    });
    const completionStore = createPrismaEsimCompletionStore(
      async remoteOrderId => normalizeFoxReloadOrderDetails(await foxreload.getOrder(remoteOrderId)),
      prisma,
    );
    const eventResults = [];
    for (const event of pendingEvents) {
      try {
        const result = await processFoxReloadEsimCompletion(event.id, completionStore);
        eventResults.push({ eventId: event.id, state: result.state });
      } catch (error) {
        req.log.error({ err: error, eventId: event.id }, "eSIM completion processing failed");
        eventResults.push({ eventId: event.id, state: "REVIEW" });
      }
    }
    return {
      processed: results.length,
      results,
      completionEventsProcessed: eventResults.length,
      completionEvents: eventResults,
    };
  });

  app.get("/health", async () => ({ status: "ok", service: "api", timestamp: new Date().toISOString() }));
  app.get("/api/health", async () => ({ status: "ok", service: "api", timestamp: new Date().toISOString() }));

  app.get("/api/catalog/status", async () => ({
    configured: services.isConfigured(),
    message: services.isConfigured() ? "ready" : "API key not configured",
  }));

  app.get("/api/catalog/categories", async (_req, reply) => {
    try { return await getCachedCategories(); }
    catch (error) { return reply.code(statusCode(error, 503)).send({ error: "Каталог временно недоступен" }); }
  });

  app.get("/api/catalog/products", async (req, reply) => {
    try {
      const { products, total: catalogTotal, fetched, uniqueIds, duplicatesRemoved, excluded, countryCodes, popularDestinationCodes } = await getCachedCatalog();
      const query = req.query as Record<string, unknown>;
      const page = catalogPageNumber(query.page, 1);
      const requestedPageSize = catalogPageNumber(query.limit, CATALOG_PAGE_SIZE);
      const pageSize = Math.min(requestedPageSize, MAX_CATALOG_PAGE_SIZE);
      const search = typeof query.q === "string" ? query.q.trim().toLowerCase() : "";
      const country = typeof query.country === "string" ? query.country.trim().toUpperCase() : "";
      const scope = query.scope === "country" || query.scope === "region" ? query.scope : "all";
      const type = query.type === "normal" || query.type === "unlimited" ? query.type : "all";
      const minGb = catalogNumber(query.minGb);
      const maxGb = catalogNumber(query.maxGb);
      const minDays = catalogNumber(query.minDays);
      const maxDays = catalogNumber(query.maxDays);
      const minPrice = catalogNumber(query.minPrice);
      const maxPrice = catalogNumber(query.maxPrice);
      const sort = query.sort === "price-desc" || query.sort === "gb-desc" || query.sort === "days-desc"
        ? query.sort
        : "price-asc";
      let filtered = products;
      if (search) filtered = filtered.filter((product) => matchesCatalogSearch(product, search));
      if (country) filtered = filtered.filter((product) => productCountryCodes(product.attributes.country_code).includes(country));
      if (scope === "country") filtered = filtered.filter((product) => {
        const code = product.attributes.country_code || "";
        return Boolean(code) && !code.includes(",") && code.length === 2;
      });
      if (scope === "region") filtered = filtered.filter((product) => {
        const code = product.attributes.country_code || "";
        return code.includes(",") || code.toUpperCase() === "EU";
      });
      if (type !== "all") filtered = filtered.filter((product) => {
        const unlimited = product.attributes.internet_unlimited === true &&
          product.attributes.data_usage_type !== "daily_limit_reduced";
        return type === "unlimited" ? unlimited : !unlimited;
      });
      if (minGb !== undefined && minGb > 0) filtered = filtered.filter((product) => Number(product.attributes.internet_gb || 0) >= minGb);
      if (maxGb !== undefined && maxGb > 0) filtered = filtered.filter((product) => Number(product.attributes.internet_gb || 0) <= maxGb);
      if (minDays !== undefined && minDays > 0) filtered = filtered.filter((product) => Number(product.attributes.package_period_days || 0) >= minDays);
      if (maxDays !== undefined && maxDays > 0) filtered = filtered.filter((product) => Number(product.attributes.package_period_days || 999) <= maxDays);
      if (minPrice !== undefined && minPrice >= 0) filtered = filtered.filter((product) => Number(product.price) >= minPrice);
      if (maxPrice !== undefined && maxPrice > 0) filtered = filtered.filter((product) => Number(product.price) <= maxPrice);
      filtered.sort((a, b) => {
        if (sort === "price-desc") return Number(b.price) - Number(a.price);
        if (sort === "gb-desc") return Number(b.attributes.internet_gb || 0) - Number(a.attributes.internet_gb || 0);
        if (sort === "days-desc") return Number(b.attributes.package_period_days || 0) - Number(a.attributes.package_period_days || 0);
        return Number(a.price) - Number(b.price);
      });
      const total = filtered.length;
      const pageCount = Math.ceil(total / pageSize);
      const start = (page - 1) * pageSize;
      return {
        items: filtered.slice(start, start + pageSize),
        total,
        catalogTotal,
        page,
        pageSize,
        pageCount,
        countryCodes,
        popularDestinationCodes,
        fetched,
        uniqueIds,
        duplicatesRemoved,
        excluded,
      };
    } catch (error) {
      return reply.code(statusCode(error, 503)).send({ error: "Не удалось загрузить товары" });
    }
  });

  app.get("/api/catalog/search", async (req, reply) => {
    const ip = req.ip || "unknown";
    if (!await enforceRateLimit(req, reply, rateLimitStore, `catalog-search:${ip}`, 20, 60000, { error: "Слишком много поисковых запросов" })) return;
    const query = (req.query as { q?: unknown }).q;
    const q = String(query || "").trim();
    if (!q || q.length < 2 || q.length > 100) return reply.code(400).send({ error: "Запрос должен содержать от 2 до 100 символов" });
    try {
      return await getCachedSearch(q.toLowerCase());
    } catch (error) {
      return reply.code(statusCode(error, 503)).send({ error: "Поиск временно недоступен" });
    }
  });

  app.get("/api/catalog/products/:id", async (req, reply) => {
    const ip = req.ip || "unknown";
    if (!await enforceRateLimit(req, reply, rateLimitStore, `catalog-product:${ip}`, 60, 60000, { error: "Слишком много запросов к товарам" })) return;
    try {
      const id = (req.params as { id: string }).id;
      if (!id || id.length > 128) return reply.code(400).send({ error: "Некорректный ID товара" });
      const data: unknown = await getCachedProduct(id);
      if (!isValidCatalogProduct(data) || data.id !== id) {
        return reply.code(404).send({ error: "Товар недоступен" });
      }
      return applyRetailPricing(data);
    } catch (error) {
      return reply.code(statusCode(error, 503)).send({ error: "Товар не найден" });
    }
  });

  return app;
}
