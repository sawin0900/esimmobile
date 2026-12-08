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
            <h1>Восстановление пароля</h1>
            <p className="authLead">Отправка писем для восстановления пароля пока не подключена. Чтобы восстановить доступ, напишите нам на <a href="mailto:support@esimmobile.ru">support@esimmobile.ru</a>.</p>
            <div className="authLinks"><Link href="/login">Вернуться ко входу</Link></div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
