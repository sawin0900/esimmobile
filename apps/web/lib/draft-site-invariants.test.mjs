import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("legal pages are visibly drafts and do not assert unconfirmed seller facts", async () => {
  const [privacy, terms, deleteAccount] = await Promise.all([
    source("../app/privacy/page.tsx"),
    source("../app/terms/page.tsx"),
    source("../app/delete-account/page.tsx"),
  ]);

  assert.match(privacy, /Черновик/);
  assert.match(privacy, /не подтверждены/);
  assert.match(terms, /Черновик/);
  assert.match(terms, /не подтверждены/);
  assert.match(deleteAccount, /Черновик/);
  assert.match(deleteAccount, /Проект процедуры/);
  assert.match(terms, /цены, сроки, гарантии, правила оплаты и возврата .* не включены/i);
});

test("product detail adds tariffs to the persistent cart without enabling checkout", async () => {
  const [productPage, purchasePanel, cartAction, cartProvider] = await Promise.all([
    source("../app/catalog/[id]/page.tsx"),
    source("../components/PurchasePanel.tsx"),
    source("../components/CartCheckoutPreview.tsx"),
    source("../components/CartProvider.tsx"),
  ]);

  assert.match(productPage, /<PurchasePanel productId=/);
  assert.match(purchasePanel, /<CartCheckoutPreview/);
  assert.match(purchasePanel, /Оплата пока отключена/);
  assert.doesNotMatch(purchasePanel, /api\/checkout|paymentUrl|Idempotency-Key/);
  assert.match(cartAction, /Добавить в корзину/);
  assert.match(cartAction, /addItem\(/);
  assert.match(cartAction, /if \(demo \|\| !safeAmount\) return/);
  assert.match(cartAction, /href="\/cart"/);
  assert.match(cartProvider, /localStorage/);
  assert.doesNotMatch(cartAction, /api\/checkout|paymentUrl|Idempotency-Key/);
  assert.doesNotMatch(productPage, /<Link[^>]*>\s*(?:Купить|Оплатить|Оформить заказ)\s*<\/Link>/);
});

test("standalone information pages restore readable headings, paragraphs, and lists", async () => {
  const styles = await source("../app/globals.css");
  assert.match(styles, /\.draftDocument h2/);
  assert.match(styles, /\.draftDocument ul/);
  assert.match(styles, /list-style: disc/);
  assert.match(styles, /line-height: 1\.8/);
  assert.match(styles, /@media \(max-width: 600px\)/);
});

test("global draft banner is removed and pages remain out of search indexes", async () => {
  const [layout, robots] = await Promise.all([
    source("../app/layout.tsx"),
    source("../app/robots.ts"),
  ]);

  assert.doesNotMatch(layout, /Черновая версия сайта|Заказы и оплата недоступны|draftBanner/);
  assert.match(layout, /robots: \{ index: false, follow: false \}/);
  assert.match(robots, /disallow: "\/"/);
});

test("account dashboard loads protected orders and eSIM independently", async () => {
  const account = await source("../app/account/page.tsx");
  assert.match(account, /\/api\/account\/orders/);
  assert.match(account, /\/api\/account\/esims/);
  assert.match(account, /Promise\.allSettled\(\[loadOrders, loadEsims\]\)/);
  assert.match(account, /response\.status === 401/);
  assert.match(account, /setOrdersError\(true\)/);
  assert.match(account, /setEsimsError\(true\)/);
});

test("header reflects the authenticated session instead of always showing login links", async () => {
  const header = await source("../components/Header.tsx");
  assert.match(header, /fetch\("\/api\/auth\/me"/);
  assert.match(header, /authChecked && \(user \?/);
  assert.match(header, /Личный кабинет/);
  assert.match(header, /onClick=\{logout\}/);
});

test("regional navigation preserves region scope and support opens contacts", async () => {
  const [header, catalogPage, catalogClient] = await Promise.all([
    source("../components/Header.tsx"),
    source("../app/catalog/page.tsx"),
    source("../components/CatalogClient.tsx"),
  ]);

  assert.equal((header.match(/href="\/catalog\?scope=region"/g) ?? []).length, 2);
  assert.match(header, /href="\/contacts" className=\{styles\.supportLink\}/);
  assert.doesNotMatch(header, /href="\/#trust"/);
  assert.match(catalogPage, /params\.scope === "region"/);
  assert.match(catalogPage, /scope: initialScope/);
  assert.match(catalogClient, /initialScope\?: "all" \| "country" \| "region"/);
  assert.match(catalogClient, /useState<"all" \| "country" \| "region">\(initialScope\)/);
});

test("mobile home header keeps cart accessible while hiding locale controls", async () => {
  const styles = await source("../components/header-ui.module.css");
  const mobileRules = styles.split("@media (max-width: 520px)")[1] ?? "";
  assert.match(mobileRules, /\.homeHeader \.localeControl \{\s*display: none;/);
  assert.match(mobileRules, /\.homeHeader \.headerIconLink \{\s*display: inline-flex;/);
});

test("persistent cart is wired to layout, navigation, and catalogue actions", async () => {
  const [layout, provider, header, catalog, productPage] = await Promise.all([
    source("../app/layout.tsx"),
    source("../components/CartProvider.tsx"),
    source("../components/Header.tsx"),
    source("../components/CatalogClient.tsx"),
    source("../app/catalog/[id]/page.tsx"),
  ]);

  assert.match(layout, /<CartProvider>\{children\}<\/CartProvider>/);
  assert.match(provider, /localStorage/);
  assert.match(provider, /esimmobile-cart-v1/);
  assert.match(header, /href="\/cart"/);
  assert.match(header, /useCart\(\)/);
  assert.match(catalog, /addItem\(/);
  assert.match(productPage, /<PurchasePanel productId=/);
});

test("homepage links the device compatibility prompt to the existing directory", async () => {
  const homepage = await source("../components/HomeExperience.tsx");
  assert.match(homepage, /Подойдёт ли ваше устройство\?/);
  assert.match(homepage, /Найдите модель в списке и проверьте особенности её версии перед покупкой\./);
  assert.match(homepage, /href="\/compatible-devices-esim"/);
});


test("FoxReload admin catalog is server-filtered and paginated", async () => {
  const adminPage = await source("../app/admin/page.tsx");
  const adminApi = await source("../../api/src/routes/admin.ts");
  assert.match(adminPage, /\/api\/admin\/catalog\?page=/);
  assert.match(adminPage, /catalogCountry/);
  assert.match(adminPage, /catalogOnlyDrafts/);
  assert.match(adminPage, /<Pager page={page} total={data\?\.total/);
  assert.match(adminApi, /matching\.slice\(start, start \+ limit\)/);
  assert.match(adminApi, /countryOptions/);
  assert.match(adminApi, /getAllEsimProducts\(\)/);
});


test("public catalogue filters stay collapsible and start closed on small screens", async () => {
  const catalog = await source("../components/CatalogClient.tsx");
  assert.match(catalog, /<details className=/);
  assert.match(catalog, /filterPanelTitle/);
});
