"use client";

import { useState } from "react";

export default function SupportForm() {
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [orderId, setOrderId] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setResult("");
    try {
      const response = await fetch("/api/support/tickets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, subject, orderId, message }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Не удалось отправить обращение");
      setResult("Обращение принято. Номер: " + body.ticketNumber);
      setSubject(""); setOrderId(""); setMessage("");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка отправки"); }
    finally { setBusy(false); }
  }
  return <section className="supportFormPanel"><h2>Написать в поддержку</h2><p>Укажите email для ответа. Не отправляйте пароли, данные банковских карт или коды активации eSIM.</p><form onSubmit={submit}>
    <label>Email<input type="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} /></label>
    <label>Тема обращения<input required minLength={3} maxLength={120} value={subject} onChange={e=>setSubject(e.target.value)} /></label>
    <label>Номер заказа (необязательно)<input maxLength={100} value={orderId} onChange={e=>setOrderId(e.target.value)} /></label>
    <label>Сообщение<textarea required minLength={10} maxLength={5000} rows={5} value={message} onChange={e=>setMessage(e.target.value)} /></label>
    <button type="submit" disabled={busy}>{busy ? "Отправляем…" : "Отправить обращение"}</button>
    {result && <p role="status">{result}</p>}{error && <p role="alert">{error}</p>}
  </form></section>;
}
