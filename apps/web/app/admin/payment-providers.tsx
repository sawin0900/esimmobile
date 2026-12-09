"use client";

import { useCallback, useEffect, useState } from "react";

type Provider = {
  id: "PALLY" | "ENOT";
  name: string;
  configured: boolean;
  webhookConfigured: boolean;
  enabled: boolean;
  checkoutEnabled: boolean;
  effective: boolean;
  canEnable: boolean;
  blockedReason: string | null;
};

type ProviderResponse = {
  providers: Provider[];
  updatedAt: string | null;
  updatedByEmail: string | null;
  note: string;
};

function formatDate(value: string | null) {
  if (!value) return "Ещё не изменялось";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Ещё не изменялось" : date.toLocaleString("ru-RU");
}

export default function PaymentProviders() {
  const [data, setData] = useState<ProviderResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<Provider["id"] | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/payment-providers", { credentials: "include", cache: "no-store" });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Не удалось загрузить платёжные системы.");
      setData(body as ProviderResponse);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Ошибка загрузки.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function setEnabled(provider: Provider, enabled: boolean) {
    setBusy(provider.id);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/payment-providers", {
        method: "PUT",
        credentials: "include",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: provider.id, enabled }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Не удалось сохранить настройку.");
      setMessage(provider.name + (enabled ? " разрешён для будущего checkout." : " отключён."));
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Ошибка сохранения.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="adminPaymentProviders">
      <section className="adminPanel">
        <div className="adminPanelHeading">
          <div>
            <h2>Управление платёжными провайдерами</h2>
            <p>ENOT и Pally настраиваются независимо. Секреты хранятся только в серверном окружении и не отображаются в админке.</p>
          </div>
          <button type="button" onClick={() => void load()} disabled={loading || busy !== null}>Обновить</button>
        </div>
        {loading && <p className="adminMuted">Загружаем состояние провайдеров…</p>}
        {error && <p className="adminErrorText" role="alert">{error}</p>}
        {message && <p className="adminMuted" role="status">{message}</p>}
        {!loading && data && (
          <>
            <div className="adminProviderGrid">
              {data.providers.map(provider => {
                const blocked = !provider.canEnable && !provider.enabled;
                const blockedMessageId = "provider-blocked-" + provider.id;
                return (
                  <article className="adminProviderCard" key={provider.id}>
                    <div className="adminProviderHeading">
                      <div><span className="adminEyebrow">ПЛАТЁЖНЫЙ ПРОВАЙДЕР</span><h3>{provider.name}</h3></div>
                      <span className={"adminProviderStatus " + (provider.configured ? "isReady" : "isMissing")}>{provider.configured ? "Настроен" : "Не настроен"}</span>
                    </div>
                    <div className="adminStates">
                      <div className="adminStateLine"><span className={"adminDot " + (provider.configured ? "isReady" : "")} /><div><strong>Конфигурация API</strong><small>Проверено наличие обязательных параметров, без раскрытия секретов</small></div><b>{provider.configured ? "Есть" : "Нет"}</b></div>
                      <div className="adminStateLine"><span className={"adminDot " + (provider.webhookConfigured ? "isReady" : "")} /><div><strong>Webhook</strong><small>Наличие серверного ключа проверки уведомлений</small></div><b>{provider.webhookConfigured ? "Настроен" : "Не настроен"}</b></div>
                      <div className="adminStateLine"><span className={"adminDot " + (provider.checkoutEnabled ? "isReady" : "")} /><div><strong>Глобальный checkout</strong><small>Отдельный серверный защитный флаг</small></div><b>{provider.checkoutEnabled ? "Разрешён" : "Заблокирован"}</b></div>
                    </div>
                    <label className="adminProviderToggle">
                      <input
                        type="checkbox"
                        checked={provider.enabled}
                        disabled={blocked || busy !== null}
                        aria-describedby={provider.blockedReason ? blockedMessageId : undefined}
                        title={blocked ? provider.blockedReason ?? "Сначала настройте провайдера." : undefined}
                        onChange={event => void setEnabled(provider, event.target.checked)}
                      />
                      <span>
                        <strong>Разрешить провайдер для будущего checkout</strong>
                        <small>{provider.enabled
                          ? "Провайдер разрешён в настройках"
                          : blocked
                            ? "Недоступно до настройки обязательных параметров"
                            : "Провайдер отключён"}</small>
                      </span>
                    </label>
                    {provider.blockedReason && (
                      <p id={blockedMessageId} className="adminProviderWarning" role="note">
                        {provider.blockedReason}{blocked ? " Переключатель станет доступен после настройки." : ""}
                      </p>
                    )}
                    <p className="adminProviderEffective">{provider.effective
                      ? "Провайдер разрешён и глобальный checkout открыт."
                      : "Новые платежи заблокированы. Переключатель провайдера не включает реальные платежи."}</p>
                    <p className="adminMuted">Текущий режим: {provider.effective ? "Активен" : "Безопасная блокировка"}</p>
                  </article>
                );
              })}
            </div>
            <p className="adminFootnote">{data.note} Последнее изменение: {formatDate(data.updatedAt)}{data.updatedByEmail ? " · " + data.updatedByEmail : ""}</p>
          </>
        )}
      </section>
      <section className="adminPanel">
        <h2>Глобальная защита</h2>
        <p className="adminPanelIntro">Разрешение провайдера и разрешение реального checkout — независимые уровни защиты. Включение переключателя выше само по себе не создаёт платёжный счёт, не списывает деньги, не запускает закупку FoxReload и не выдаёт eSIM.</p>
        <p className="adminFootnote">Для запуска реальных платежей требуется отдельное решение владельца проекта и изменение серверных флагов после завершения проверки и модерации.</p>
      </section>
    </div>
  );
}
