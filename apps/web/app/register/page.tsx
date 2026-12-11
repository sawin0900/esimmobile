"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, Box, Mail, Percent, UserRound, Zap } from "lucide-react";
import Header from "@/components/Header";

const benefits = [
  { icon: Zap, title: "Быстрая регистрация", detail: "Всего за пару минут" },
  { icon: Box, title: "Удобное управление", detail: "eSIM и заказами" },
  { icon: Percent, title: "Бонусы и промокоды", detail: "Для постоянных клиентов" },
  { icon: Bell, title: "Актуальные предложения", detail: "И выгодные тарифы" },
];

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErr("");
    setNotice("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, agree }),
        credentials: "include",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Не удалось создать аккаунт. Проверьте введённые данные.");
      setNotice(data.message || "Проверьте почту и перейдите по ссылке для подтверждения адреса.");
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Не удалось создать аккаунт. Попробуйте ещё раз.");
    } finally {
      setLoading(false);
    }
  }

  async function resendVerification() {
    setErr("");
    setNotice("");
    setResendLoading(true);
    try {
      const response = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
        credentials: "include",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Не удалось повторно отправить письмо.");
      setNotice(data.message || "Если для адреса доступно подтверждение, инструкция будет отправлена повторно.");
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Не удалось повторно отправить письмо.");
    } finally {
      setResendLoading(false);
    }
  }

  return (
    <div className="registerPage">
      <Header variant="home" />
      <main className="authShell authRegisterShell">
        <aside className="registerBenefits" aria-label="Преимущества аккаунта">
          {benefits.map(({ icon: Icon, title, detail }) => (
            <div className="registerBenefit" key={title}>
              <span className="registerBenefitIcon"><Icon aria-hidden="true" /></span>
              <span><strong>{title}</strong><small>{detail}</small></span>
            </div>
          ))}
        </aside>
        <section className="authCardWrap">
          <div className="authCard registerCard">
            <h1>Регистрация</h1>
            <p className="authLead">Создайте аккаунт в ESIM MOBILE и управляйте своими eSIM, заказами и бонусами.</p>
            <form onSubmit={submit} className="authForm">
              {err && <p className="authError" role="alert">{err}</p>}
              {notice && <p className="registerNotice" role="status">{notice}</p>}
              <label className="registerField">
                <span className="sr-only">Электронная почта</span>
                <Mail aria-hidden="true" />
                <input type="email" name="email" autoComplete="email" required maxLength={254} placeholder="Электронная почта" value={email} onChange={event => setEmail(event.target.value)} />
              </label>
              <label className="registerField">
                <span className="sr-only">Ваше имя</span>
                <UserRound aria-hidden="true" />
                <input type="text" name="name" autoComplete="name" maxLength={80} placeholder="Ваше имя" value={name} onChange={event => setName(event.target.value)} />
              </label>
              <p className="registerPasswordNote">После подтверждения почты вы зададите пароль по защищённой ссылке из письма.</p>
              <label className="authCheck registerCheck">
                <input type="checkbox" required checked={agree} onChange={event => setAgree(event.target.checked)} />
                <span>Я принимаю <Link href="/terms">Условия использования</Link> и <Link href="/privacy">Политику конфиденциальности</Link>. Документы пока находятся в разработке.</span>
              </label>
              <button disabled={loading} className="authSubmit" type="submit">
                {loading ? "Отправляем инструкцию..." : "Зарегистрироваться"}
              </button>
              {notice && email && (
                <button type="button" className="registerResend" disabled={resendLoading} onClick={resendVerification}>
                  {resendLoading ? "Отправляем повторно..." : "Отправить письмо повторно"}
                </button>
              )}
            </form>
            <div className="registerDivider"><span>ПАРОЛЬ ЗАДАДИТЕ ПОСЛЕ ПОДТВЕРЖДЕНИЯ EMAIL</span></div>
            <p className="registerLogin">Уже есть аккаунт? <Link href="/login">Войти</Link></p>
          </div>
        </section>
      </main>
    </div>
  );
}
