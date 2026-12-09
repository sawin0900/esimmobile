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

test("product detail delegates purchase UI and checkout remains disabled by default", async () => {
  const [productPage, purchasePanel] = await Promise.all([
    source("../app/catalog/[id]/page.tsx"),
    source("../components/PurchasePanel.tsx"),
  ]);

  assert.match(productPage, /<PurchasePanel productId=/);
  assert.match(purchasePanel, /process\.env\.NEXT_PUBLIC_CHECKOUT_ENABLED === "true"/);
  assert.match(purchasePanel, /<button[^>]*className="disabledBuy" disabled/);
  assert.match(purchasePanel, /Приём платежей пока отключён/);
  assert.doesNotMatch(productPage, /<Link[^>]*>\s*(?:Купить|Оплатить|Оформить заказ)\s*<\/Link>/);
});

test("standalone information pages restore readable headings, paragraphs, and lists", async () => {
  const styles = await source("../app/globals.css");
  assert.match(styles, /\\.draftDocument h2/);
  assert.match(styles, /\\.draftDocument ul/);
  assert.match(styles, /list-style: disc/);
  assert.match(styles, /line-height: 1\\.8/);
  assert.match(styles, /@media \\(max-width: 600px\\)/);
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
