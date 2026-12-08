"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

function ResetForm() {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [err, setErr] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");

    if (!token) {
      setErr("В ссылке отсутствует токен восстановления. Запросите новую ссылку.");
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setErr("Пароль должен содержать минимум 8 символов, буквы и цифры.");
      return;
    }
    if (password !== password2) {
      setErr("Пароли не совпадают.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setErr(data.error || "Не удалось изменить пароль.");
      } else {
        setSuccess(true);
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
            <span className="sectionKicker">Безопасность аккаунта</span>
            <h1>Новый пароль</h1>
            {success ? (
              <>
                <p className="authSuccess">Пароль успешно изменён. Теперь можно войти с новым паролем.</p>
                <div className="authLinks">
                  <Link href="/login">Перейти ко входу</Link>
                </div>
              </>
            ) : (
              <>
                <p className="authLead">
                  Придумайте новый пароль. Ссылка восстановления действует один час.
                </p>
                <form onSubmit={submit} className="authForm">
                  {err && <p className="authError">{err}</p>}
                  <label>
                    Новый пароль
                    <input
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      placeholder="Минимум 8 символов, буквы и цифры"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </label>
                  <label>
                    Повторите пароль
                    <input
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      placeholder="Повторите новый пароль"
                      value={password2}
                      onChange={(e) => setPassword2(e.target.value)}
                    />
                  </label>
                  <button disabled={loading} className="authSubmit">
                    {loading ? "Сохраняем..." : "Изменить пароль"}
                  </button>
                </form>
                <div className="authLinks">
                  <Link href="/forgot">Запросить новую ссылку</Link>
                  <Link href="/login">Ко входу</Link>
                </div>
              </>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

export default function ResetPage() {
  return (
    <Suspense
      fallback={
        <>
          <Header />
          <main className="authShell">
            <div className="authCardWrap">
              <div className="authCard">Загрузка...</div>
            </div>
          </main>
          <Footer />
        </>
      }
    >
      <ResetForm />
    </Suspense>
  );
}
