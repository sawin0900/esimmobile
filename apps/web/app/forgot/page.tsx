"use client";

import { useState } from "react";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function ForgotPage() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Не удалось выполнить запрос. Попробуйте позже.");
      } else {
        setMsg(data.message || "Если аккаунт существует, запрос принят. Этот ответ не подтверждает доставку письма.");
      }
    } catch {
      setErr("Не удалось связаться с сервером. Попробуйте позже.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Header />
      <main className="authShell">
        <div className="authVisual" aria-hidden="true" />
        <div className="authCardWrap">
          <div className="authCard">
            <span className="sectionKicker">Восстановление доступа</span>
            <h1>Сбросить пароль</h1>
            <p className="authLead">
              Укажите email аккаунта. Если он существует, запрос будет принят; этот ответ не подтверждает доставку письма.
            </p>
            <form onSubmit={submit} className="authForm">
              {msg && <p className="authSuccess">{msg}</p>}
              {err && <p className="authError">{err}</p>}
              <label>
                Email
                <input
                  type="email"
                  required
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <button disabled={loading} className="authSubmit">
                {loading ? "Отправляем..." : "Отправить"}
              </button>
            </form>
            <div className="authLinks">
              <Link href="/login">Назад ко входу</Link>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
