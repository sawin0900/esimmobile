import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("legal pages are visibly drafts and do not invent seller terms", async () => {
  const [privacy, terms] = await Promise.all([
    source("../app/privacy/page.tsx"),
    source("../app/terms/page.tsx"),
  ]);

  assert.match(privacy, /Черновик/);
  assert.match(privacy, /сведения об операторе/);
  assert.match(terms, /Черновик/);
  assert.match(terms, /цены, сроки, гарантии, правила оплаты и возврата .* не включены/);
});

test("product detail exposes no active purchase action", async () => {
  const productPage = await source("../app/catalog/[id]/page.tsx");

  assert.match(productPage, /<button[^>]*disabled[^>]*>[\s\S]*?Оформление недоступно/);
  assert.match(productPage, /Заказ и оплата на сайте отключены/);
  assert.doesNotMatch(productPage, /<Link[^>]*>\s*(?:Купить|Оплатить|Оформить заказ)\s*<\/Link>/);
});

test("all web pages identify the draft and remain out of search indexes", async () => {
  const [layout, robots] = await Promise.all([
    source("../app/layout.tsx"),
    source("../app/robots.ts"),
  ]);

  assert.match(layout, /Черновая версия сайта/);
  assert.match(layout, /robots: \{ index: false, follow: false \}/);
  assert.match(robots, /disallow: "\/"/);
});
