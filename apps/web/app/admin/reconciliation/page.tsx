"use client";

import { Fragment, useEffect, useState } from "react";
import Link from "next/link";
import AdminSidebar from "@/components/AdminSidebar";

type Item = {
  id: string; kind: string; severity: string; status: string; reference: string;
  customerEmail: string | null; productName: string | null; amount: string | null;
  currency: string | null; detail: string; createdAt: string;
};
type Review = {
  id: string; sourceStatus: string; decision: string; notes: string;
  actorEmail: string; createdAt: string;
};
type Queue = {
  checkedAt: string;
  readOnly: boolean;
  counts: { total: number; pallyPayments: number; pallyCallbacks: number; foxreloadWebhooks: number; fulfillment: number };
  items: Item[];
  note: string;
};

const kindLabels: Record<string, string> = {
  PALLY_PAYMENT: "Платёж Pally",
  PALLY_CALLBACK: "Callback Pally",
  FOXRELOAD_WEBHOOK: "Вебхук FoxReload",
  FULFILLMENT: "Выдача eSIM",
};
const decisionLabels: Record<string, string> = {
  CONFIRMED_RESOLVED: "Проверено, вопрос решён",
  NEEDS_PROVIDER_CHECK: "Требуется проверка у провайдера",
  NO_ACTION: "Проверено, действий не требуется",
};

function date(value: string) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleString("ru-RU");
}
function money(value: string | null, currency: string | null) {
  if (value == null || !currency) return "—";
  const amount = Number(value);
  return Number.isFinite(amount) ? new Intl.NumberFormat("ru-RU", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount) : "—";
}

export default function ReconciliationPage() {
  const [queue, setQueue] = useState<Queue | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeKey, setActiveKey] = useState("");
  const [history, setHistory] = useState<Record<string, Review[]>>({});
  const [decision, setDecision] = useState("NEEDS_PROVIDER_CHECK");
  const [notes, setNotes] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [saving, setSaving] = useState(false);

  async function api(url: string, init?: RequestInit) {
    const response = await fetch(url, { credentials: "include", cache: "no-store", ...init });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || "Операция не выполнена");
    return body;
  }
  async function load() {
    setLoading(true);
    setError("");
    try { setQueue(await api("/api/admin/reconciliation") as Queue); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка загрузки"); }
    finally { setLoading(false); }
  }
  async function openReview(item: Item) {
    const key = item.kind + ":" + item.id;
    if (activeKey === key) { setActiveKey(""); return; }
    setActiveKey(key);
    setDecision("NEEDS_PROVIDER_CHECK");
    setNotes("");
    setConfirmation("");
    try {
      const result = await api("/api/admin/reconciliation/reviews?sourceKind=" + encodeURIComponent(item.kind) + "&sourceId=" + encodeURIComponent(item.id));
      setHistory(current => ({ ...current, [key]: result.items as Review[] }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось загрузить историю");
    }
  }
  async function saveReview(item: Item) {
    setSaving(true);
    setError("");
    try {
      await api("/api/admin/reconciliation/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceKind: item.kind, sourceId: item.id, decision, notes, confirmation }),
      });
      const key = item.kind + ":" + item.id;
      const result = await api("/api/admin/reconciliation/reviews?sourceKind=" + encodeURIComponent(item.kind) + "&sourceId=" + encodeURIComponent(item.id));
      setHistory(current => ({ ...current, [key]: result.items as Review[] }));
      setNotes("");
      setConfirmation("");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось сохранить результат");
    } finally { setSaving(false); }
  }

  useEffect(() => { void load(); }, []);

  return (
    <main className="adminPage">
      <AdminSidebar />
      <section className="adminMain">
        <header className="adminTopbar">
          <div>
            <span className="adminEyebrow">ESIM MOBILE / ADMIN</span>
            <h1>Очередь финансовой сверки</h1>
            <p>Ручная фиксация результата проверки. Платежи и выдача не изменяются.</p>
          </div>
          <div className="adminTopActions">
            <Link href="/admin">← В админ-панель</Link>
            <button type="button" onClick={() => void load()} disabled={loading}>Обновить</button>
          </div>
        </header>

        {error && <div className="adminAlert" role="alert">{error}</div>}
        {loading && <div className="adminLoading">Загружаем очередь…</div>}

        {!loading && queue && (
          <>
            <div className="adminMetrics">
              <article className="adminMetric"><span>Всего случаев</span><strong>{queue.counts.total}</strong></article>
              <article className="adminMetric"><span>Неоднозначные платежи</span><strong>{queue.counts.pallyPayments}</strong></article>
              <article className="adminMetric"><span>Проблемные callback</span><strong>{queue.counts.pallyCallbacks}</strong></article>
              <article className="adminMetric"><span>Вебхуки FoxReload</span><strong>{queue.counts.foxreloadWebhooks}</strong></article>
              <article className="adminMetric"><span>Проблемы выдачи</span><strong>{queue.counts.fulfillment}</strong></article>
            </div>
            <p className="adminMuted">Обновлено: {date(queue.checkedAt)}</p>
            <div className="adminAlert">{queue.note}</div>
            <div className="adminTableWrap">
              <table>
                <thead><tr><th>Дата</th><th>Тип</th><th>Статус</th><th>Заказ / ID</th><th>Покупатель</th><th>Товар</th><th>Сумма</th><th>Причина / детали</th><th>Проверка</th></tr></thead>
                <tbody>
                  {queue.items.map(item => {
                    const key = item.kind + ":" + item.id;
                    const isOpen = activeKey === key;
                    return (
                      <Fragment key={key}>
                        <tr>
                          <td>{date(item.createdAt)}</td>
                          <td>{kindLabels[item.kind] || item.kind}</td>
                          <td>{item.status}</td>
                          <td>{item.reference}</td>
                          <td>{item.customerEmail || "—"}</td>
                          <td>{item.productName || "—"}</td>
                          <td>{money(item.amount, item.currency)}</td>
                          <td>{item.detail}</td>
                          <td><button type="button" onClick={() => void openReview(item)}>{isOpen ? "Скрыть" : "Зафиксировать"}</button></td>
                        </tr>
                        {isOpen && (
                          <tr key={key + ":review"}>
                            <td colSpan={9}>
                              <section className="adminPanel" aria-label="Результат ручной сверки">
                                <h2>Результат ручной проверки</h2>
                                <p className="adminPanelIntro">Запись добавляется в историю и журнал аудита. Изменить или удалить её через интерфейс нельзя.</p>
                                <label>Решение
                                  <select value={decision} onChange={event => setDecision(event.target.value)}>
                                    <option value="CONFIRMED_RESOLVED">{decisionLabels.CONFIRMED_RESOLVED}</option>
                                    <option value="NEEDS_PROVIDER_CHECK">{decisionLabels.NEEDS_PROVIDER_CHECK}</option>
                                    <option value="NO_ACTION">{decisionLabels.NO_ACTION}</option>
                                  </select>
                                </label>
                                <label>Комментарий проверки
                                  <textarea value={notes} onChange={event => setNotes(event.target.value)} minLength={5} maxLength={2000} rows={3} placeholder="Укажите, что проверено и на основании каких данных…" />
                                </label>
                                <label>Для подтверждения введите CONFIRM REVIEW
                                  <input value={confirmation} onChange={event => setConfirmation(event.target.value)} autoComplete="off" />
                                </label>
                                <button type="button" disabled={saving || notes.trim().length < 5 || confirmation !== "CONFIRM REVIEW"} onClick={() => void saveReview(item)}>
                                  {saving ? "Сохраняем…" : "Сохранить результат"}
                                </button>
                                <h3>История проверок</h3>
                                {(history[key] || []).map(review => (
                                  <article key={review.id} className="adminCountLine">
                                    <div><strong>{decisionLabels[review.decision] || review.decision}</strong><p>{review.notes}</p><small>{review.actorEmail} · {date(review.createdAt)} · исходный статус: {review.sourceStatus}</small></div>
                                  </article>
                                ))}
                                {history[key]?.length === 0 && <p>Предыдущих проверок нет.</p>}
                              </section>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                  {!queue.items.length && <tr><td colSpan={9}>Случаев для сверки нет.</td></tr>}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
