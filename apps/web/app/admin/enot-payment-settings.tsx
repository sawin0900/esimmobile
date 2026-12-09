"use client";

import { useCallback, useEffect, useState } from "react";

type Method = {
  service: string;
  label: string;
  currency: string;
  status: string;
  percent: number | string | null;
  fix: number | string | null;
  minAmount: number | string | null;
  maxAmount: number | string | null;
  shopPercent: number | string | null;
  userPercent: number | string | null;
  enabled: boolean;
};

function fee(method: Method) {
  const percent = method.percent == null ? Number.NaN : Number(method.percent);
  const fixed = method.fix == null ? Number.NaN : Number(method.fix);
  const parts: string[] = [];
  if (Number.isFinite(percent)) parts.push(percent + "%");
  if (Number.isFinite(fixed) && fixed !== 0) parts.push("+" + fixed + " " + (method.currency === "RUB" ? "₽" : method.currency));
  return parts.length ? parts.join(" ") : "Комиссия уточняется по тарифу";
}

export default function EnotPaymentSettings() {
  const [methods, setMethods] = useState<Method[]>([]);
  const [configured, setConfigured] = useState(false);
  const [webhookConfigured, setWebhookConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/enot/payment-methods", { credentials: "include", cache: "no-store" });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Не удалось загрузить способы оплаты");
      setConfigured(Boolean(body.configured));
      setWebhookConfigured(Boolean(body.webhookConfigured));
      setMethods(Array.isArray(body.methods) ? body.methods : []);
      setMessage("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function toggle(service: string, checked: boolean) {
    setMethods(current => current.map(method => method.service === service ? { ...method, enabled: checked } : method));
    setMessage("");
  }

  async function save() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/enot/payment-methods", {
        method: "PUT",
        credentials: "include",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabledServices: methods.filter(method => method.enabled).map(method => method.service) }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Не удалось сохранить настройки");
      await load();
      setMessage("Настройки способов оплаты сохранены");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Ошибка сохранения");
    } finally {
      setSaving(false);
    }
  }

  return <section className="adminPanel">
    <div className="adminPanelHeading">
      <div><h2>Платёжные системы ENOT</h2><p>Выбери, какие способы оплаты будут разрешены для будущего оформления заказа. Список и комиссии загружаются непосредственно из тарифов твоей кассы ENOT.</p></div>
      <button type="button" onClick={() => void load()} disabled={loading}>Обновить тарифы</button>
    </div>
    {loading && <p>Загружаем настройки ENOT…</p>}
    {!loading && !configured && <div className="adminNotice"><strong>ENOT ещё не настроен</strong><p>Добавь на сервере ENOT_SHOP_ID и ENOT_API_KEY. Секреты не вводятся в браузере и не хранятся в GitHub.</p></div>}
    {!loading && configured && <>
      <div className="adminStates">
        <div className="adminStateLine"><span className={webhookConfigured ? "adminDot isReady" : "adminDot"} /><div><strong>Подпись Webhook</strong><small>Дополнительный ключ кассы для HMAC-SHA256</small></div><b>{webhookConfigured ? "Настроен" : "Не настроен"}</b></div>
      </div>
      <p className="adminFootnote">Включение способов здесь сохраняет только разрешённый список. Создание инвойсов, приём реальных платежей и выдача eSIM остаются отключёнными до отдельного запуска.</p>
      {methods.length === 0 && <p>ENOT не вернул тарифы в RUB. Проверь доступные методы и валюту в личном кабинете ENOT.</p>}
      <div className="adminTableWrap"><table><thead><tr><th>Разрешить</th><th>Способ оплаты</th><th>Комиссия по тарифу</th><th>Лимиты</th><th>Статус ENOT</th></tr></thead><tbody>
        {methods.map(method => <tr key={method.service}>
          <td><input type="checkbox" aria-label={"Разрешить " + method.label} checked={method.enabled} disabled={method.status !== "enabled"} onChange={event => toggle(method.service, event.target.checked)} /></td>
          <td><strong>{method.label}</strong><small>{method.service}</small></td>
          <td>{fee(method)}</td>
          <td>{method.minAmount ?? "—"} – {method.maxAmount ?? "—"} ₽</td>
          <td>{method.status === "enabled" ? "Доступен" : method.status === "disabled" ? "Отключён в ENOT" : method.status}</td>
        </tr>)}
      </tbody></table></div>
      <div className="adminActions"><button type="button" onClick={save} disabled={saving || loading || methods.length === 0}>{saving ? "Сохраняем…" : "Сохранить выбор"}</button></div>
    </>}
    {message && <p role="status">{message}</p>}
    {error && <p className="adminErrorText" role="alert">{error}</p>}
  </section>;
}
