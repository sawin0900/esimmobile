"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function LoginPage() {
  const r = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }), credentials: "include" });
      const data = await res.json().catch(() => null) as { error?: string } | null;
      if (!data) {
        setErr("Сервис авторизации временно недоступен. Попробуйте позже.");
        return;
      }
      if (!res.ok) {
        setErr(data.error || "Не удалось войти. Проверьте введённые данные.");
        return;
      }
      const requestedNext = new URLSearchParams(window.location.search).get("next");
      let destination = "/account";
      if (requestedNext) {
        try {
          const target = new URL(requestedNext, window.location.origin);
          if (target.origin === window.location.origin) destination = `${target.pathname}${target.search}${target.hash}`;
        } catch {
          destination = "/account";
        }
      }
      r.push(destination);
      r.refresh();
    } catch {
      setErr("Не удалось связаться с сервисом авторизации. Попробуйте позже.");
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
            <span className="sectionKicker">Личный кабинет</span>
            <h1>Вход в личный кабинет</h1>
            <p className="authLead">Войдите, чтобы открыть личный кабинет. После регистрации сначала подтвердите адрес электронной почты. Заказы и управление eSIM пока недоступны.</p>
            <form onSubmit={submit} className="authForm">
              {err && <p className="authError">{err}</p>}
              <label>Электронная почта<input type="email" required placeholder="name@example.com" value={email} onChange={e=>setEmail(e.target.value)} /></label>
              <label>Пароль<input type="password" required placeholder="Введите пароль" value={password} onChange={e=>setPassword(e.target.value)} /></label>
              <button disabled={loading} className="authSubmit">{loading ? "Выполняется вход..." : "Войти"}</button>
            </form>
            <div className="authLinks">
              <Link href="/register">Зарегистрироваться</Link>
              <Link href="/forgot">Забыли пароль?</Link>
              <Link href="/account/demo">Посмотреть демо кабинета</Link>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
