import crypto from "node:crypto";
import { FastifyInstance } from "fastify";
import { prisma } from "../lib/auth";

type Fields = Record<string, string>;
type EventKind = "payment" | "refund" | "chargeback";

type EventRecord = {
  eventKey: string;
  kind: EventKind;
  orderId?: string;
  providerId: string;
  status: string;
  payload: Fields;
};

type WebhookStore = {
  create: (event: EventRecord) => Promise<void>;
};

const defaultStore: WebhookStore = {
  create: async (event) => {
    await prisma.pallyWebhookEvent.create({ data: event });
  },
};

function signatureFor(kind: EventKind, fields: Fields, token: string): string {
  let source: string;
  if (kind === "payment") {
    source = `${fields.OutSum}:${fields.InvId}:${token}`;
  } else if (kind === "refund") {
    source = `${fields.Amount}:${fields.Currency}:${fields.BillId}:${fields.PaymentId}:${fields.Id}:${token}`;
  } else {
    source = `${fields.BillId}:${fields.PaymentId}:${fields.Id}:${token}`;
  }
  return crypto.createHash("md5").update(source, "utf8").digest("hex").toUpperCase();
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left, "utf8");
  const b = Buffer.from(right, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function required(fields: Fields, names: string[]): boolean {
  return names.every((name) => typeof fields[name] === "string" && fields[name].length > 0);
}

function makeEventKey(kind: EventKind, fields: Fields): string {
  const canonical = Object.entries(fields)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  return crypto.createHash("sha256").update(`${kind}: ${canonical}`, "utf8").digest("hex");
}

function isUniqueConstraint(error: unknown): boolean {
  return !!error && typeof error === "object" && "code" in error && error.code === "P2002";
}

export async function pallyWebhookRoutes(
  app: FastifyInstance,
  options: { store?: WebhookStore } = {},
) {
  const store = options.store ?? defaultStore;

  app.addContentTypeParser(
    "application/x-www-form-urlencoded",
    { parseAs: "string" },
    (_request, body, done) => {
      const params = new URLSearchParams(body as string);
      const fields: Fields = {};
      for (const [key, value] of params.entries()) {
        if (Object.prototype.hasOwnProperty.call(fields, key)) {
          done(new Error("Duplicate form field"));
          return;
        }
        fields[key] = value;
      }
      done(null, fields);
    },
  );

  const register = (kind: EventKind, requiredFields: string[], allowedStatuses: string[]) =>
    async (request: any, reply: any) => {
      const fields = request.body as Fields;
      if (!fields || typeof fields !== "object" || !required(fields, requiredFields)) {
        return reply.code(400).send({ error: "Некорректное уведомление Pally" });
      }

      const token = process.env.PALLY_API_KEY || "";
      if (!token) {
        return reply.code(503).send({ error: "Обработка уведомлений временно недоступна" });
      }

      if (!allowedStatuses.includes(fields.Status)) {
        return reply.code(400).send({ error: "Неизвестный статус уведомления Pally" });
      }

      const expected = signatureFor(kind, fields, token);
      if (!safeEqual(fields.SignatureValue, expected)) {
        return reply.code(401).send({ error: "Недействительная подпись Pally" });
      }

      const event: EventRecord = {
        eventKey: makeEventKey(kind, fields),
        kind,
        orderId: fields.InvId || undefined,
        providerId: kind === "payment" ? fields.TrsId : fields.Id,
        status: fields.Status,
        payload: fields,
      };

      try {
        await store.create(event);
        return reply.code(200).send({ ok: true, accepted: true });
      } catch (error) {
        if (isUniqueConstraint(error)) {
          return reply.code(200).send({ ok: true, duplicate: true });
        }
        request.log.error({ err: error, kind }, "Could not persist Pally webhook");
        return reply.code(503).send({ error: "Не удалось сохранить уведомление" });
      }
    };

  app.post("/api/webhooks/pally/payment", { bodyLimit: 16 * 1024 }, register(
    "payment",
    ["InvId", "OutSum", "Commission", "TrsId", "Status", "CurrencyIn", "SignatureValue"],
    ["SUCCESS", "UNDERPAID", "OVERPAID", "FAIL"],
  ));
  app.post("/api/webhooks/pally/refund", { bodyLimit: 16 * 1024 }, register(
    "refund",
    ["Id", "Amount", "Currency", "Status", "InvId", "BillId", "PaymentId", "SignatureValue"],
    ["SUCCESS", "FAIL"],
  ));
  app.post("/api/webhooks/pally/chargeback", { bodyLimit: 16 * 1024 }, register(
    "chargeback",
    ["Id", "Status", "InvId", "BillId", "PaymentId", "SignatureValue"],
    ["SUCCESS", "FAIL"],
  ));
}
