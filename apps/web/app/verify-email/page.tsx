"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function VerifyEmailPage() {
  const [message, setMessage] = useState("Проверяем ссылку подтверждения...");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token") || "";
    if (!/^[a-f0-9]{64}$/i.test(token)) {
      setMessage("Ссылка недействительна или срок её действия истёк.");
      return;
    }

    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
      credentials: "include",
    })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Не удалось подтвердить адрес.");
        setSuccess(true);
        setMessage(data.message || "Электронная почта подтверждена. Теперь можно войти.");
      })
      .catch(error => {
        setMessage(error instanceof Error ? error.message : "Не удалось подтвердить адрес.");
      });
  }, []);

  return (
    <>
      <Header />
      <main className="authShell">
        <div className="authVisual" aria-hidden="true" />
        <div className="authCardWrap">
          <div className="authCard">
            <span className="sectionKicker">eSIM Mobile</span>
            <h1>Подтверждение email</h1>
            <p className="authLead" role="status">{message}</p>
            {success && <div className="authLinks"><Link href="/login">Перейти ко входу</Link></div>}
            {!success && <div className="authLinks"><Link href="/register">Вернуться к регистрации</Link></div>}
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
