"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import EnotPaymentSettings from "./enot-payment-settings";
import PaymentProviders from "./payment-providers";

type Tab = "overview" | "orders" | "payments" | "users" | "esims" | "catalog" | "finance" | "audit" | "webhooks" | "integrations" | "enot" | "paymentProviders";
type Row = Record<string, any>;

const tabs: { id: Tab; label: string }[] = [
  { id: "overview", label: "Обзор" },
  { id: "orders", label: "Заказы" },
  { id: "payments", label: "Платежи" },
  { id: "users", label: "Пользователи" },
  { id: "esims", label: "Профили eSIM" },
  { id: "catalog", label: "Каталог FoxReload" },
  { id: "finance", label: "Финансы" },
  { id: "audit", label: "Журнал действий" },
  { id: "webhooks", label: "Вебхуки" },
  { id: "integrations", label: "Интеграции" },
  { id: "paymentProviders", label: "Платёжные системы" },
  { id: "enot", label: "Оплата ENOT" },
];

const labels: Record<string, string> = {
  awaiting_payment: "Ожидает оплаты", payment_review: "Проверка оплаты", paid: "Оплачен",
  processing: "В обработке", completed: "Завершён", failed: "Ошибка", cancelled: "Отменён",
  CREATING: "Создаётся", PENDING: "Ожидает", PAID: "Оплачен", FAIL: "Ошибка",
  BILL_CREATE_UNKNOWN: "Нужна сверка", NOT_STARTED: "Не начато", QUEUED: "В очереди",
  IN_PROGRESS: "В работе", COMPLETED: "Завершено", REVIEW: "Ручная проверка",
  RECEIVED: "Получено", PROCESSING: "Обработка", FAILED: "Ошибка", PROCESSING_ERROR: "Ошибка проверки", REJECTED: "Отклонено", VERIFIED_PAID: "Оплата подтверждена", ACKNOWLEDGED: "Принято",
};

function statusLabel(value: unknown) {
  const key = String(value ?? "—");
  return labels[key] || key;
}

function money(value: unknown, currency = "RUB") {
  const amount = Number(value);
  return Number.isFinite(amount) ? new Intl.NumberFormat("ru-RU", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount) : "—";
}

function date(value: unknown) {
  if (!value) return "—";
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleString("ru-RU");
}

function Metric({ label, value, detail }: { label: string; value: string | number; detail?: string }) {
  return <article className="adminMetric"><span>{label}</span><strong>{value}</strong>{detail && <small>{detail}</small>}</article>;
}

function Pager({ page, total, limit, onChange }: { page: number; total: number; limit: number; onChange: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  return <div className="adminPager"><span>Всего: {total} · Страница {page} из {pages}</span><div><button disabled={page <= 1} onClick={() => onChange(page - 1)}>Назад</button><button disabled={page >= pages} onClick={() => onChange(page + 1)}>Далее</button></div></div>;
}

function StateLine({ label, configured, detail }: { label: string; configured: boolean; detail: string }) {
  return <div className="adminStateLine"><span className={configured ? "adminDot isReady" : "adminDot"} /><div><strong>{label}</strong><small>{detail}</small></div><b>{configured ? "Настроено" : "Не настроено"}</b></div>;
}

function RemoteStatusButton({ url, label }: { url: string; label: string }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Row | null>(null);
  const [error, setError] = useState("");
  async function check() {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch(url, { credentials: "include", cache: "no-store" });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Проверка не удалась");
      setResult(body);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Ошибка проверки");
    } finally {
      setLoading(false);
    }
  }
  return <div className="adminRemoteCheck"><button type="button" onClick={check} disabled={loading}>{loading ? "Проверяем…" : label}</button>{result && <small>{result.remoteStatus || "Ответ получен"} · {date(result.checkedAt)}</small>}{error && <small className="adminErrorText">{error}</small>}</div>;
}

function CatalogPricingEditor({ row, onSaved }: { row: Row; onSaved: () => void }) {
  const supplierPrice = Number(row.supplierPrice);
  const initialMarkup = row.pricingDraft?.markupPercent ?? String(row.recommendedMarkupPercent ?? 85);
  const [markup, setMarkup] = useState(String(initialMarkup));
  const [paymentMethod, setPaymentMethod] = useState("sbp");
  const [usdtRubRate, setUsdtRubRate] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const rate = Number(usdtRubRate);
  const validRate = paymentMethod === "sbp" || (Number.isFinite(rate) && rate > 0);
  const targetProfit = supplierPrice * Number(markup) / 100;
  const feePreview = (() => {
    if (!Number.isFinite(supplierPrice) || !Number.isFinite(Number(markup)) || Number(markup) < 0 || Number(markup) > 200 || !validRate) return null;
    const min = paymentMethod === "sbp" ? 10 : paymentMethod === "usdt_trc20" ? 400 : 10000;
    const max = paymentMethod === "sbp" ? 50000 : 1000000;
    let price = Math.ceil(supplierPrice + targetProfit);
    let receive = 0, payout = 0, net = 0;
    for (let i = 0; i < 10000; i++) {
      receive = Math.ceil(((paymentMethod === "sbp" ? price * 0.065 + 2 : price * 0.03 + (paymentMethod === "usdt_trc20" ? 1 : 4) * rate) - 1e-9) * 100) / 100;
      payout = paymentMethod === "sbp"
        ? Math.max(30, Math.ceil((price * 0.025 + 50 - 1e-9) * 100) / 100)
        : Math.ceil((price * 0.02 + 3.5 * rate - 1e-9) * 100) / 100;
      net = Math.ceil((price - supplierPrice - receive - payout - 1e-9) * 100) / 100;
      if (net + 1e-7 >= targetProfit) break;
      price++;
    }
    return { price, receive, payout, net, min, max, valid: price >= min && price <= max };
  })();
  async function save() {
    setSaving(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/admin/catalog/" + encodeURIComponent(row.id) + "/pricing-draft", {
        method: "PUT", credentials: "include", cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productName: row.name, supplierPrice, markupPercent: Number(markup), paymentMethod, usdtRubRate: paymentMethod === "sbp" ? undefined : rate }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Не удалось сохранить черновик");
      setMessage("Черновик сохранён");
      onSaved();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка сохранения"); }
    finally { setSaving(false); }
  }
  return <div className="adminPriceEditor">
    <div><input aria-label={"Наценка для " + row.name} inputMode="decimal" value={markup} onChange={event => setMarkup(event.target.value)} /><small>Целевая наценка, % · {row.markupTierLabel || "Рекомендация"}</small></div>
    <label>Способ оплаты<select value={paymentMethod} onChange={event => setPaymentMethod(event.target.value)}><option value="sbp">СБП · 6,5% + 2 ₽</option><option value="usdt_trc20">USDT TRC20 · 3% + 1 USDT</option><option value="usdt_erc20">USDT ERC20 · 3% + 4 USDT</option></select></label>
    {paymentMethod !== "sbp" && <label>Курс USDT/RUB<input type="number" min="0.01" step="0.01" value={usdtRubRate} onChange={event => setUsdtRubRate(event.target.value)} placeholder="Укажите актуальный курс" /></label>}
    <strong>{feePreview ? money(feePreview.price) : "—"}</strong>
    {feePreview && <><small>Комиссия приёма: {money(feePreview.receive)}</small><small>Резерв на вывод: {money(feePreview.payout)}</small><small>Всего комиссии: {money(feePreview.receive + feePreview.payout)}</small><small>Прибыль после комиссий: {money(feePreview.net)} · целевая: {money(targetProfit)}</small><small>{feePreview.valid ? "В пределах лимитов платёжной системы" : "Цена вне лимитов выбранного способа оплаты"}</small></>}
    <button type="button" onClick={save} disabled={saving || !feePreview || !feePreview.valid}>{saving ? "Сохраняем…" : "Сохранить черновик"}</button>
    {message && <small>{message}</small>}{error && <small className="adminErrorText">{error}</small>}
  </div>;
}

function PallyWebhookList() {
  const [items, setItems] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  useEffect(() => {
    let active = true;
    fetch("/api/admin/webhooks/pally?page=" + page + "&limit=50", { credentials: "include", cache: "no-store" })
      .then(async response => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.error || "Не удалось загрузить события Pally");
        if (active) {
          setItems(Array.isArray(body.items) ? body.items : []);
          setTotal(Number(body.total) || 0);
          setError("");
        }
      })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : "Ошибка загрузки"); });
    return () => { active = false; };
  }, [page]);
  return <>{error && <p className="adminErrorText">{error}</p>}<div className="adminTableWrap"><table><thead><tr><th>Получено</th><th>Заказ</th><th>Транзакция</th><th>Статус callback</th><th>Проверка</th><th>Результат</th></tr></thead><tbody>{items.map(row => <tr key={row.id}><td>{date(row.receivedAt)}</td><td>{row.orderId || "—"}</td><td>{row.transactionId || "—"}</td><td>{row.callbackStatus || "—"}</td><td>{statusLabel(row.verificationStatus)}</td><td>{row.reason}</td></tr>)}</tbody></table></div><Pager page={page} total={total} limit={50} onChange={setPage} /></>;
}

function EnotWebhookList() {
  const [items, setItems] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  useEffect(() => {
    let active = true;
    fetch("/api/admin/webhooks/enot?page=" + page + "&limit=50", { credentials: "include", cache: "no-store" })
      .then(async response => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.error || "Не удалось загрузить события ENOT");
        if (active) {
          setItems(Array.isArray(body.items) ? body.items : []);
          setTotal(Number(body.total) || 0);
          setError("");
        }
      })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : "Ошибка загрузки"); });
    return () => { active = false; };
  }, [page]);
  return <>{error && <p className="adminErrorText">{error}</p>}<div className="adminTableWrap"><table><thead><tr><th>Получено</th><th>Инвойс</th><th>Заказ</th><th>Статус ENOT</th><th>Подпись</th><th>Результат</th></tr></thead><tbody>{items.map(row => <tr key={row.id}><td>{date(row.receivedAt)}</td><td>{row.invoiceId || "—"}</td><td>{row.orderId || "—"}</td><td>{row.callbackStatus || "—"}</td><td>{row.signatureValid ? "Подтверждена" : "Отклонена"}</td><td>{statusLabel(row.processingStatus)} · {row.reason || "—"}</td></tr>)}</tbody></table></div><Pager page={page} total={total} limit={50} onChange={setPage} /></>;
}

export default function AdminPage() {
  const [tab, setTab] = useState<Tab>("overview");
  const [admin, setAdmin] = useState<Row | null>(null);
  const [data, setData] = useState<Row | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [catalogSearch, setCatalogSearch] = useState("");
  const [catalogCountry, setCatalogCountry] = useState("");
  const [catalogMinGb, setCatalogMinGb] = useState("");
  const [catalogMinPrice, setCatalogMinPrice] = useState("");
  const [catalogMaxPrice, setCatalogMaxPrice] = useState("");
  const [catalogValidity, setCatalogValidity] = useState("");
  const [catalogOnlyDrafts, setCatalogOnlyDrafts] = useState(false);

  const request = useCallback(async (url: string) => {
    const response = await fetch(url, { credentials: "include", cache: "no-store" });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401) throw new Error("Сначала войдите в аккаунт администратора.");
      if (response.status === 403) throw new Error("Доступ запрещён. Email аккаунта отсутствует в серверном ADMIN_EMAILS.");
      throw new Error(body.error || "Не удалось загрузить данные.");
    }
    return body;
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    request("/api/admin/me")
      .then(result => { if (active) setAdmin(result); })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : "Нет доступа."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [request]);

  useEffect(() => {
    if (!admin) return;
    let active = true;
    setLoading(true);
    setError("");
    const url: Record<Tab, string> = {
      overview: "/api/admin/overview",
      orders: "/api/admin/orders?page=" + page + "&limit=50",
      payments: "/api/admin/payments?page=" + page + "&limit=50",
      users: "/api/admin/users?page=" + page + "&limit=50" + (search ? "&q=" + encodeURIComponent(search) : ""),
      esims: "/api/admin/esims?page=" + page + "&limit=50",
      catalog: "/api/admin/catalog?page=" + page + "&limit=50" +
        "&q=" + encodeURIComponent(catalogSearch) +
        "&country=" + encodeURIComponent(catalogCountry) +
        "&minGb=" + encodeURIComponent(catalogMinGb) +
        "&minPrice=" + encodeURIComponent(catalogMinPrice) +
        "&maxPrice=" + encodeURIComponent(catalogMaxPrice) +
        "&validity=" + encodeURIComponent(catalogValidity) +
        "&onlyDrafts=" + String(catalogOnlyDrafts),
      finance: "/api/admin/finance",
      audit: "/api/admin/audit-log?page=" + page + "&limit=50",
      webhooks: "/api/admin/webhooks/foxreload?page=" + page + "&limit=50",
      integrations: "/api/admin/overview",
      enot: "/api/admin/overview",
      paymentProviders: "/api/admin/overview",
    };
    request(url[tab])
      .then(result => { if (active) setData(result); })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : "Ошибка загрузки."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [admin, tab, request, refreshKey, search, page, catalogSearch, catalogCountry, catalogMinGb, catalogMinPrice, catalogMaxPrice, catalogValidity, catalogOnlyDrafts]);

  const refresh = () => setRefreshKey(value => value + 1);
  useEffect(() => { setPage(1); }, [tab]);

  return (
    <main className="adminPage">
      <aside className="adminSidebar">
        <Link href="/" className="adminBrand"><span>eSIM</span> MOBILE <small>CONTROL CENTER</small></Link>
        <div className="adminSideCaption">УПРАВЛЕНИЕ</div>
        <nav className="adminNav" aria-label="Разделы админ-панели">
          {tabs.map(item => <button key={item.id} className={tab === item.id ? "isActive" : ""} onClick={() => setTab(item.id)}>{item.label}</button>)}
        </nav>
        <nav className="adminNav" aria-label="Поддержка и продажи"><Link href="/admin/support">Обращения покупателей</Link><Link href="/admin/promos">Промокоды</Link><Link href="/admin/reconciliation">Очередь сверки</Link></nav>
        <div className="adminSideBottom"><span>Безопасное управление</span><small>Цены сохраняются только как черновики. Платежи и закупки не запускаются</small><Link href="/">← На сайт</Link></div>
      </aside>

      <section className="adminMain">
        <header className="adminTopbar">
          <div><span className="adminEyebrow">ESIM MOBILE / ADMIN</span><h1>{tabs.find(item => item.id === tab)?.label}</h1></div>
          <div className="adminTopActions">{admin && <span>{admin.email}</span>}<button onClick={refresh} disabled={loading}>Обновить данные</button></div>
        </header>

        {error && <div className="adminAlert" role="alert">{error}{error.includes("войдите") && <Link href="/login">Войти</Link>}</div>}
        {loading && <div className="adminLoading">Загружаем данные…</div>}

        {!loading && !error && tab === "overview" && data && (
          <>
            <div className="adminMetrics">
              <Metric label="Пользователи" value={data.totals?.users ?? 0} />
              <Metric label="Всего заказов" value={data.totals?.orders ?? 0} />
              <Metric label="Платежи" value={data.totals?.payments ?? 0} />
              <Metric label="Выручка (оплачено)" value={money(data.totals?.paidAmount)} />
              <Metric label="Себестоимость по снимкам" value={money(data.totals?.supplierCostEstimate)} />
              <Metric label="Валовая прибыль до комиссий" value={money(data.totals?.grossProfitEstimate)} />
              <Metric label="Заказы без себестоимости" value={data.totals?.paidOrdersWithoutCostSnapshot ?? 0} />
              <Metric label="Профили eSIM" value={data.totals?.esims ?? 0} />
              <Metric label="Вебхуки требуют внимания" value={(data.webhookEvents?.foxreload?.failed ?? 0) + (data.webhookEvents?.foxreload?.pending ?? 0) + (data.webhookEvents?.pally?.rejected ?? 0)} />
            </div>
            <div className="adminGridTwo">
              <section className="adminPanel"><h2>Последние заказы</h2><div className="adminTableWrap"><table><thead><tr><th>Заказ</th><th>Покупатель</th><th>Товар</th><th>Сумма</th><th>Статус</th></tr></thead><tbody>{(data.recentOrders || []).map((row: Row) => <tr key={row.id}><td>{row.id.slice(0, 10)}</td><td>{row.user?.email}</td><td>{row.productName || "eSIM"}</td><td>{money(row.total)}</td><td>{statusLabel(row.status)}</td></tr>)}</tbody></table></div></section>
              <section className="adminPanel"><h2>Последние платежи</h2><div className="adminTableWrap"><table><thead><tr><th>Платёж</th><th>Покупатель</th><th>Сумма</th><th>Статус</th></tr></thead><tbody>{(data.recentPayments || []).map((row: Row) => <tr key={row.id}><td>{row.id.slice(0, 10)}</td><td>{row.order?.user?.email}</td><td>{money(row.amount, row.currency)}</td><td>{statusLabel(row.status)}</td></tr>)}</tbody></table></div></section>
            </div>
            <div className="adminGridTwo">
              <section className="adminPanel"><h2>Статусы заказов</h2>{(data.orderStatuses || []).map((row: Row) => <div className="adminCountLine" key={row.status}><span>{statusLabel(row.status)}</span><strong>{row.count}</strong></div>)}</section>
              <section className="adminPanel"><h2>Выдача eSIM</h2>{(data.fulfillmentStatuses || []).map((row: Row) => <div className="adminCountLine" key={row.status}><span>{statusLabel(row.status)}</span><strong>{row.count}</strong></div>)}</section>
            </div>
          </>
        )}

        {!loading && !error && tab === "orders" && <section className="adminPanel"><h2>Заказы покупателей</h2><div className="adminTableWrap"><table><thead><tr><th>ID / дата</th><th>Покупатель</th><th>Товар</th><th>Сумма</th><th>Себестоимость</th><th>Маржа</th><th>Оплата</th><th>Выдача</th><th>FoxReload ID</th><th>Проверка</th></tr></thead><tbody>{(data?.items || []).map((row: Row) => <tr key={row.id}><td>{row.id}<small>{date(row.createdAt)}</small></td><td>{row.user?.email}</td><td>{row.productName || row.productId} × {row.quantity}</td><td>{money(row.total)}</td><td>{row.supplierCost ? money(row.supplierCost) : "Нет снимка"}</td><td>{row.supplierCost && row.total ? money(Number(row.total) - Number(row.supplierCost)) : "—"}</td><td>{statusLabel(row.payment?.status || "—")}</td><td>{statusLabel(row.fulfillmentStatus)}{row.fulfillmentError && <small className="adminErrorText">{row.fulfillmentError}</small>}</td><td>{row.foxReloadOrderId || "—"}</td><td>{row.foxReloadOrderId ? <RemoteStatusButton url={"/api/admin/orders/" + encodeURIComponent(row.id) + "/foxreload-status"} label="Проверить" /> : "—"}</td></tr>)}</tbody></table></div></section>}

        {!loading && !error && tab === "payments" && <section className="adminPanel"><h2>Платежи</h2><div className="adminTableWrap"><table><thead><tr><th>Дата</th><th>Покупатель</th><th>Заказ</th><th>Провайдер</th><th>Способ</th><th>Сумма</th><th>Статус</th><th>Инвойс / Bill ID</th><th>Проверка</th></tr></thead><tbody>{(data?.items || []).map((row: Row) => <tr key={row.id}><td>{date(row.createdAt)}</td><td>{row.order?.user?.email}</td><td>{row.orderId}</td><td>{row.provider}</td><td>{row.enotService || "—"}</td><td>{money(row.amount, row.currency)}</td><td>{statusLabel(row.status)}</td><td>{row.provider === "ENOT" ? row.enotInvoiceId || "—" : row.pallyBillId || "—"}</td><td>{row.pallyBillId ? <RemoteStatusButton url={"/api/admin/payments/" + encodeURIComponent(row.id) + "/pally-status"} label="Проверить Pally" /> : "—"}</td></tr>)}</tbody></table></div></section>}

        {!loading && !error && tab === "users" && <section className="adminPanel"><div className="adminPanelHeading"><h2>Пользователи</h2><input value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} placeholder="Поиск по email или имени" /></div><div className="adminTableWrap"><table><thead><tr><th>Email</th><th>Имя</th><th>Регистрация</th><th>Статус</th><th>Согласие</th><th>Заказов</th></tr></thead><tbody>{(data?.items || []).map((row: Row) => <tr key={row.id}><td><Link href={"/admin/users/" + encodeURIComponent(row.id)}>{row.email}</Link></td><td>{row.name || "—"}</td><td>{date(row.createdAt)}</td><td>{row.blockedAt ? "Заблокирован" : "Активен"}</td><td>{date(row.agreedAt)}</td><td>{row._count?.orders ?? 0}</td></tr>)}</tbody></table></div></section>}

        {!loading && !error && tab === "esims" && <section className="adminPanel"><h2>Выданные профили eSIM</h2><p className="adminPanelIntro">Показываем только метаданные профиля. Ключи активации и зашифрованные данные не раскрываются в админ-таблице.</p><div className="adminTableWrap"><table><thead><tr><th>Дата</th><th>Профиль ID</th><th>Покупатель</th><th>Заказ</th><th>Товар</th><th>FoxReload Item</th><th>Статус</th></tr></thead><tbody>{(data?.items || []).map((row: Row) => <tr key={row.id}><td>{date(row.createdAt)}</td><td>{row.id}</td><td>{row.order?.user?.email || "—"}</td><td>{row.orderId || "—"}</td><td>{row.order?.productName || "—"}</td><td>{row.remoteItemId || "—"}</td><td>{statusLabel(row.status)}</td></tr>)}</tbody></table></div></section>}

        {!loading && !error && tab === "catalog" && <div className="adminCatalogWorkspace">
          <div className="adminMetrics">
            <Metric label="Товаров в каталоге" value={data?.catalogTotal ?? 0} detail="После проверки и удаления дублей" />
            <Metric label="Найдено по фильтрам" value={data?.total ?? 0} detail="Показываем по 50 товаров на странице" />
            <Metric label="Черновики цен" value={data?.draftsCount ?? 0} detail="Не опубликованы на сайте" />
            <Metric label="Получено от FoxReload" value={data?.fetched ?? 0} />
            <Metric label="Исключено" value={data?.excluded ?? 0} />
            <Metric label="Удалено дублей" value={data?.duplicatesRemoved ?? 0} />
          </div>
          <section className="adminPanel adminCatalogControl">
            <div className="adminPanelHeading"><div><h2>Поиск и фильтры</h2><p>Фильтрация выполняется на сервере по общему кешированному снимку FoxReload.</p></div><button type="button" onClick={() => { setCatalogSearch(""); setCatalogCountry(""); setCatalogMinGb(""); setCatalogMinPrice(""); setCatalogMaxPrice(""); setCatalogValidity(""); setCatalogOnlyDrafts(false); setPage(1); }}>Сбросить</button></div>
            <div className="adminCatalogFilters">
              <label>Поиск по названию или ID<input value={catalogSearch} onChange={event => { setCatalogSearch(event.target.value); setPage(1); }} placeholder="Например, Turkey или product_…" /></label>
              <label>Страна<select value={catalogCountry} onChange={event => { setCatalogCountry(event.target.value); setPage(1); }}><option value="">Все страны</option>{(data?.countryOptions || []).map((item: Row) => <option key={item.value} value={item.value}>{item.label} ({item.value})</option>)}</select></label>
              <label>Интернет от, ГБ<input type="number" min="0" value={catalogMinGb} onChange={event => { setCatalogMinGb(event.target.value); setPage(1); }} placeholder="Любой" /></label>
              <label>Цена от, ₽<input type="number" min="0" value={catalogMinPrice} onChange={event => { setCatalogMinPrice(event.target.value); setPage(1); }} placeholder="Любая" /></label>
              <label>Цена до, ₽<input type="number" min="0" value={catalogMaxPrice} onChange={event => { setCatalogMaxPrice(event.target.value); setPage(1); }} placeholder="Любая" /></label>
              <label>Срок действия, дней<input type="number" min="1" value={catalogValidity} onChange={event => { setCatalogValidity(event.target.value); setPage(1); }} placeholder="Любой" /></label>
              <label className="adminCatalogCheckbox"><input type="checkbox" checked={catalogOnlyDrafts} onChange={event => { setCatalogOnlyDrafts(event.target.checked); setPage(1); }} />Только товары с черновиками цен</label>
            </div>
          </section>
          <section className="adminPanel">
            <div className="adminPanelHeading"><div><h2>Каталог FoxReload</h2><p>Рекомендация учитывает тип тарифа: обычные пакеты — по объёму данных; тарифы с дневным лимитом — по сроку действия. Показываем прогноз цены и прибыли; сохранение создаёт только черновик.</p></div><div className="adminCatalogTotals"><b>{data?.total ?? 0}</b> найдено</div></div>
            <div className="adminTableWrap"><table><thead><tr><th>Товар</th><th>Страна</th><th>ID FoxReload</th><th>Интернет / срок</th><th>Закупка</th><th>Текущая розница</th><th>Рекомендуемая розница / черновик</th></tr></thead><tbody>{(data?.items || []).map((row: Row) => <tr key={row.id}><td>{row.name || row.title || "eSIM"}</td><td>{row.attributes?.country_name || row.attributes?.countryName || row.attributes?.country || row.attributes?.country_code || "—"}</td><td>{row.id}</td><td>{[row.attributes?.internet_gb ? row.attributes.internet_gb + " ГБ" : "", row.attributes?.package_period_days ? row.attributes.package_period_days + " дней" : row.attributes?.validity_days ? row.attributes.validity_days + " дней" : ""].filter(Boolean).join(" / ") || "—"}</td><td>{money(row.supplierPrice)}</td><td>{money(row.price)}</td><td><CatalogPricingEditor row={row} onSaved={refresh} /></td></tr>)}</tbody></table></div>
            <Pager page={page} total={data?.total ?? 0} limit={50} onChange={setPage} />
            <p className="adminFootnote">{data?.note} Приём платежей, закупки и автоматическая выдача eSIM остаются отключёнными.</p>
          </section>
        </div>}

        {!loading && !error && tab === "finance" && data && <><div className="adminMetrics"><Metric label="Оплачено транзакций" value={data.paidCount ?? 0} /><Metric label="Выручка" value={money(data.revenue)} /><Metric label="Выручка с подтверждённой себестоимостью" value={money(data.revenueWithCostSnapshot)} /><Metric label="Себестоимость по снимкам" value={money(data.supplierCost)} /><Metric label="Валовая прибыль (оценка)" value={money(data.grossProfitEstimate)} /><Metric label="Без снимка себестоимости" value={data.missingCostCount ?? 0} /><Metric label="Комиссии Pally" value="Нет данных" detail="Нужно сверять с отчётом провайдера" /></div><section className="adminPanel"><h2>Динамика оплаченных платежей</h2><p className="adminPanelIntro">Период: {date(data.from)} — {date(data.to)}. Максимум 90 дней.</p><div className="adminTableWrap"><table><thead><tr><th>Дата</th><th>Платежей</th><th>Выручка</th><th>Себестоимость</th><th>Валовая прибыль</th><th>Без себестоимости</th></tr></thead><tbody>{(data.days || []).map((row: Row) => <tr key={row.date}><td>{row.date}</td><td>{row.paidCount}</td><td>{money(row.revenue)}</td><td>{money(row.supplierCost)}</td><td>{money(row.grossProfitEstimate)}</td><td>{row.missingCostCount}</td></tr>)}</tbody></table></div><p className="adminFootnote">{data.note}</p></section></>}
        {!loading && !error && tab === "audit" && data && <section className="adminPanel"><h2>Неизменяемый журнал действий администраторов</h2><div className="adminTableWrap"><table><thead><tr><th>Дата</th><th>Администратор</th><th>Действие</th><th>Объект</th><th>Детали</th></tr></thead><tbody>{(data.items || []).map((row: Row) => <tr key={row.id}><td>{date(row.createdAt)}</td><td>{row.actorEmail}</td><td>{statusLabel(row.action)}</td><td>{row.entityType} · {row.entityId || "—"}</td><td><code>{JSON.stringify(row.details)}</code></td></tr>)}</tbody></table></div></section>}
        {!loading && !error && tab === "webhooks" && <><section className="adminPanel"><h2>События FoxReload</h2><div className="adminTableWrap"><table><thead><tr><th>Получено</th><th>Event ID</th><th>Тип</th><th>Заказ поставщика</th><th>Статус</th><th>Ошибка</th></tr></thead><tbody>{(data?.items || []).map((row: Row) => <tr key={row.id}><td>{date(row.receivedAt)}</td><td>{row.id}</td><td>{row.type}</td><td>{row.remoteOrderId || "—"}</td><td>{statusLabel(row.status)}</td><td>{row.lastError || "—"}</td></tr>)}</tbody></table></div></section><section className="adminPanel"><h2>События Pally</h2><PallyWebhookList /></section><section className="adminPanel"><h2>События ENOT</h2><EnotWebhookList /></section></>}

        {!loading && !error && tab === "paymentProviders" && <PaymentProviders />}
        {!loading && !error && tab === "enot" && <EnotPaymentSettings />}
        {!loading && !error && tab === "integrations" && data && <section className="adminPanel"><h2>Состояние конфигурации</h2><p className="adminPanelIntro">Показываем только наличие настроек. Секреты и API-ключи не раскрываются. Это не сетевой тест сервисов.</p><div className="adminStates">
          <StateLine label="FoxReload API" configured={!!data.integrations?.foxreload?.configured} detail="API-ключ присутствует" />
          <StateLine label="FoxReload webhook" configured={!!data.integrations?.foxreload?.webhookSecretConfigured} detail="HMAC secret задан в окружении" />
          <StateLine label="Pally API" configured={!!data.integrations?.pally?.configured} detail="Токен и Shop ID присутствуют" />
          <StateLine label="Pally checkout" configured={!!data.integrations?.pally?.checkoutEnabled} detail="Переключатель оплаты выключен до отдельного допуска" />
          <StateLine label="ENOT API" configured={!!data.integrations?.enot?.configured} detail="Shop ID и API-ключ заданы на сервере" />
          <StateLine label="ENOT webhook" configured={!!data.integrations?.enot?.webhookSecretConfigured} detail="Дополнительный ключ кассы задан на сервере" />
          <StateLine label="ENOT checkout" configured={!!data.integrations?.enot?.checkoutEnabled} detail="Отключён до отдельного допуска реальных платежей" />
          <StateLine label="SMTP" configured={!!data.integrations?.email?.smtpConfigured} detail="Почтовые параметры заданы" />
          <StateLine label="Шифрование eSIM" configured={!!data.integrations?.esimEncryption?.configured} detail="32-байтовый ключ AES-256-GCM задан" />
          <StateLine label="Fulfillment worker" configured={!!data.integrations?.fulfillmentWorker?.tokenConfigured} detail="Токен внутреннего worker задан; запуск не выполняется" />
        </div><div className="adminDiagnosticChecks"><strong>Проверки доступности (только чтение)</strong><RemoteStatusButton url="/api/admin/integrations/database-check" label="Проверить PostgreSQL" /><RemoteStatusButton url="/api/admin/integrations/foxreload-check" label="Проверить FoxReload API" /><small>Pally проверяется безопасным запросом статуса конкретного счёта в разделе «Платежи». Счета и заказы не создаются.</small></div></section>}
        {!loading && !error && ["orders", "payments", "users", "esims", "webhooks", "audit"].includes(tab) && data && <Pager page={page} total={data.total ?? 0} limit={50} onChange={setPage} />}
        <footer className="adminFooter">eSIM Mobile Admin · черновики цен и аудит · без реальных платежей и закупок</footer>
      </section>
    </main>
  );
}
