"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Item = {
  id: string;
  kind: string;
  severity: string;
  status: string;
  reference: string;
  customerEmail: string | null;
  productName: string | null;
  amount: string | null;
  currency: string | null;
  detail: string;
  createdAt: string;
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

  async function load() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/reconciliation", { credentials: "include", cache: "no-store" });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Не удалось загрузить очередь сверки");
      setQueue(body as Queue);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  return (
    <main className="adminPage">
      <section className="adminMain">
        <header className="adminTopbar">
          <div>
            <span className="adminEyebrow">ESIM MOBILE / ADMIN</span>
            <h1>Очередь финансовой сверки</h1>
            <p>Только случаи, требующие внимания администратора.</p>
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
                <thead><tr><th>Дата</th><th>Тип</th><th>Статус</th><th>Заказ / ID</th><th>Покупатель</th><th>Товар</th><th>Сумма</th><th>Причина / детали</th></tr></thead>
                <tbody>
                  {queue.items.map(item => (
                    <tr key={item.kind + ":" + item.id}>
                      <td>{date(item.createdAt)}</td>
                      <td>{kindLabels[item.kind] || item.kind}</td>
                      <td>{item.status}</td>
                      <td>{item.reference}</td>
                      <td>{item.customerEmail || "—"}</td>
                      <td>{item.productName || "—"}</td>
                      <td>{money(item.amount, item.currency)}</td>
                      <td>{item.detail}</td>
                    </tr>
                  ))}
                  {!queue.items.length && <tr><td colSpan={8}>Случаев для сверки нет.</td></tr>}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
