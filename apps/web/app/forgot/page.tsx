"use client";
import { useState } from "react";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function ForgotPage() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await fetch("/api/auth/forgot-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
    const data = await res.json();
    setLoading(false);
    setMsg(data.message || "Запрос принят");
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
            <p className="authLead">Укажите email. Если аккаунт существует, инструкции будут отправлены.</p>
            <form onSubmit={submit} className="authForm">
              {msg && <p className="authSuccess">{msg}</p>}
              <label>Email<input type="email" required placeholder="name@example.com" value={email} onChange={e=>setEmail(e.target.value)} /></label>
              <button disabled={loading} className="authSubmit">{loading ? "Отправляем..." : "Отправить"}</button>
            </form>
            <div className="authLinks"><Link href="/login">Назад ко входу</Link></div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
