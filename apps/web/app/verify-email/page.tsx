"use client";

import { useState } from "react";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function VerifyEmailPage() {
  const [message, setMessage] = useState("После подтверждения почты задайте пароль для своего аккаунта.");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  async function verifyEmail(event: React.FormEvent) {
    event.preventDefault();
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token") || "";
    if (!/^[a-f0-9]{64}$/i.test(token)) {
      setMessage("Ссылка недействительна или срок её действия истёк.");
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\\d/.test(password)) {
      setMessage("Пароль должен содержать минимум 8 символов, буквы и цифры.");
      return;
    }
    if (password !== password2) {
      setMessage("Пароли не совпадают.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password, password2 }),
        credentials: "include",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Не удалось подтвердить адрес.");
      setSuccess(true);
      setPassword("");
      setPassword2("");
      setMessage(data.message || "Электронная почта подтверждена. Теперь можно войти.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Не удалось подтвердить адрес.");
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
            <span className="sectionKicker">eSIM Mobile</span>
            <h1>Завершение регистрации</h1>
            <p className="authLead" role="status">{message}</p>
            {!success && (
              <form className="authForm" onSubmit={verifyEmail}>
                <label>Придумайте пароль<input type="password" required minLength={8} maxLength={128} autoComplete="new-password" placeholder="Не менее 8 символов, буквы и цифры" value={password} onChange={event => setPassword(event.target.value)} /></label>
                <label>Повторите пароль<input type="password" required minLength={8} maxLength={128} autoComplete="new-password" placeholder="Введите пароль ещё раз" value={password2} onChange={event => setPassword2(event.target.value)} /></label>
                <button className="authSubmit" type="submit" disabled={loading}>{loading ? "Подтверждаем..." : "Подтвердить почту и создать аккаунт"}</button>
              </form>
            )}
            <div className="authLinks">
              {success ? <Link href="/login">Перейти ко входу</Link> : <Link href="/register">Вернуться к регистрации</Link>}
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
