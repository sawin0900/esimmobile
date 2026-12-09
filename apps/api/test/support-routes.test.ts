import assert from "node:assert/strict";
import { test } from "node:test";
import Fastify from "fastify";
import { supportRoutes } from "../src/routes/support";

function makeTicket(overrides: Record<string, unknown> = {}) {
  const ticket = {
    id: "ticket_test_123",
    email: "traveler@example.com",
    subject: "Вопрос по каталогу",
    message: "Подскажите, пожалуйста, условия тарифа.",
    orderId: null,
    status: "NEW",
    adminNote: null,
    createdAt: new Date("2026-12-10T00:00:00.000Z"),
  };
  return { ...ticket, ...overrides } as typeof ticket;
}

test("public support endpoint validates input and creates a ticket", async () => {
  const created: unknown[] = [];
  const app = Fastify();
  await app.register(supportRoutes, {
    store: {
      create: async input => { created.push(input); return makeTicket(); },
      list: async () => [],
      update: async () => null,
    },
  });
  try {
    const invalid = await app.inject({
      method: "POST",
      url: "/api/support/tickets",
      payload: { email: "bad", subject: "Hi", message: "short" },
    });
    assert.equal(invalid.statusCode, 400);
    assert.equal(created.length, 0);

    const response = await app.inject({
      method: "POST",
      url: "/api/support/tickets",
      payload: {
        email: " Traveler@Example.com ",
        subject: "Вопрос по каталогу",
        message: "Подскажите, пожалуйста, условия тарифа.",
        orderId: "order-123",
      },
    });
    assert.equal(response.statusCode, 201);
    assert.deepEqual(response.json(), { ok: true, ticketNumber: "ticket_test_123" });
    assert.deepEqual(created[0], {
      email: "traveler@example.com",
      subject: "Вопрос по каталогу",
      message: "Подскажите, пожалуйста, условия тарифа.",
      orderId: "order-123",
    });
  } finally {
    await app.close();
  }
});

test("admin support endpoints require an authenticated administrator", async () => {
  const app = Fastify();
  await app.register(supportRoutes, {
    authenticateAdmin: async (_request, reply) => {
      await reply.code(401).send({ error: "Не авторизован" });
      return null;
    },
    store: {
      create: async () => makeTicket(),
      list: async () => [],
      update: async () => null,
    },
  });
  try {
    const response = await app.inject({ method: "GET", url: "/api/admin/support/tickets" });
    assert.equal(response.statusCode, 401);
  } finally {
    await app.close();
  }
});

test("admin support endpoints list and update tickets through the store", async () => {
  let saved: unknown = null;
  const app = Fastify();
  await app.register(supportRoutes, {
    authenticateAdmin: async () => ({ id: "admin_1", email: "admin@example.com" }),
    store: {
      create: async () => makeTicket(),
      list: async status => [makeTicket({ status: status || "NEW" })],
      update: async (id, input) => {
        saved = { id, ...input };
        return makeTicket({ id, ...input });
      },
    },
  });
  try {
    const listed = await app.inject({ method: "GET", url: "/api/admin/support/tickets?status=IN_PROGRESS&limit=10" });
    assert.equal(listed.statusCode, 200);
    assert.equal(listed.json().items[0].status, "IN_PROGRESS");
    assert.equal(listed.headers["cache-control"], "no-store, private");

    const updated = await app.inject({
      method: "PATCH",
      url: "/api/admin/support/tickets/ticket_test_123",
      payload: { status: "RESOLVED", adminNote: "Ответ отправлен по email." },
    });
    assert.equal(updated.statusCode, 200);
    assert.deepEqual(saved, { id: "ticket_test_123", status: "RESOLVED", adminNote: "Ответ отправлен по email." });
  } finally {
    await app.close();
  }
});
