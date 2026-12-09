"use client";
import { useState } from "react";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setNotice(""); setLoading(true);
    const res = await fetch("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email, agree }), credentials: "include" });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) { setErr(data.error || "Не удалось создать аккаунт. Проверьте введённые данные."); return; }
    setNotice(data.message || "Проверьте почту и перейдите по ссылке для подтверждения адреса.");
  }

  async function resendVerification() {
    setErr("");
    setNotice("");
    setResendLoading(true);
    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Не удалось повторно отправить письмо.");
      setNotice(data.message || "Если для адреса доступно подтверждение, инструкция будет отправлена повторно.");
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Не удалось повторно отправить письмо.");
    } finally {
      setResendLoading(false);
    }
  }

  return (
    <>
      <Header />
      <main className="authShell">
        <div className="authVisual" aria-hidden="true" />
        <div className="authCardWrap">
          <div className="authCard">
            <span className="sectionKicker">Новый аккаунт</span>
            <h1>Регистрация</h1>
            <p className="authLead">После перехода по ссылке из письма вы зададите пароль и завершите регистрацию. Документы сайта пока находятся в разработке — не указывайте реальные персональные данные до их публикации.</p>
            <form onSubmit={submit} className="authForm">
              {err && <p className="authError">{err}</p>}
              {notice && <p className="authLead" role="status">{notice}</p>}
              {notice && email && (
                <button type="button" className="authSubmit" disabled={resendLoading} onClick={resendVerification}>
                  {resendLoading ? "Отправляем повторно..." : "Отправить письмо повторно"}
                </button>
              )}
              <label>Имя<input name="name" placeholder="Ваше имя" value={name} onChange={e=>setName(e.target.value)} /></label>
              <label>Электронная почта<input type="email" required placeholder="name@example.com" value={email} onChange={e=>setEmail(e.target.value)} /></label>
              <label className="authCheck"><input type="checkbox" checked={agree} onChange={e=>setAgree(e.target.checked)} /><span>Я ознакомился с <Link href="/terms">проектом пользовательского соглашения</Link> и <Link href="/privacy">проектом политики конфиденциальности</Link></span></label>
              <button disabled={loading} className="authSubmit">{loading ? "Отправляем инструкцию..." : "Зарегистрироваться"}</button>
            </form>
            <div className="authLinks"><Link href="/login">Уже зарегистрированы? Войти</Link></div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
