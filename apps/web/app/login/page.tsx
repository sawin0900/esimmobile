"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Bell, Box, Eye, EyeOff, LockKeyhole, Mail, Percent, Zap } from "lucide-react";
import Header from "@/components/Header";

const benefits = [
  { icon: Zap, title: "Удобный доступ", detail: "К вашим eSIM и заказам" },
  { icon: Box, title: "Контроль тарифов", detail: "Проверка остатка и срока" },
  { icon: Percent, title: "Бонусы и скидки", detail: "Специальные предложения" },
  { icon: Bell, title: "Поддержка 24/7", detail: "Помощь в любое время" },
];

export default function LoginPage() {
  const r = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
    <div className="registerPage loginPage">
      <Header variant="home" />
      <main className="authShell authRegisterShell authLoginShell">
        <aside className="registerBenefits" aria-label="Преимущества личного кабинета">
          {benefits.map(({ icon: Icon, title, detail }) => (
            <div className="registerBenefit" key={title}>
              <span className="registerBenefitIcon"><Icon aria-hidden="true" /></span>
              <span><strong>{title}</strong><small>{detail}</small></span>
            </div>
          ))}
        </aside>
        <section className="authCardWrap">
          <div className="authCard registerCard loginCard">
            <h1>Вход в аккаунт</h1>
            <p className="authLead">Войдите в ESIM MOBILE, чтобы управлять своими eSIM, заказами и бонусами.</p>
            <form onSubmit={submit} className="authForm">
              {err && <p className="authError" role="alert">{err}</p>}
              <label className="registerField">
                <span className="sr-only">Электронная почта</span>
                <Mail aria-hidden="true" />
                <input type="email" name="email" autoComplete="email" required placeholder="Электронная почта" value={email} onChange={event => setEmail(event.target.value)} />
              </label>
              <label className="registerField">
                <span className="sr-only">Пароль</span>
                <LockKeyhole aria-hidden="true" />
                <input type={showPassword ? "text" : "password"} name="password" autoComplete="current-password" required placeholder="Пароль" value={password} onChange={event => setPassword(event.target.value)} />
                <button className="loginPasswordToggle" type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"} aria-pressed={showPassword}>
                  {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                </button>
              </label>
              <div className="loginOptions"><span aria-hidden="true" /> <Link href="/forgot">Забыли пароль?</Link></div>
              <button disabled={loading} className="authSubmit" type="submit">{loading ? "Выполняется вход..." : "Войти"}</button>
            </form>
            <p className="registerLogin loginRegister">Нет аккаунта? <Link href="/register">Зарегистрироваться</Link></p>
            <p className="loginDemo"><Link href="/account/demo">Посмотреть демо кабинета</Link></p>
          </div>
        </section>
      </main>
    </div>
  );
}
