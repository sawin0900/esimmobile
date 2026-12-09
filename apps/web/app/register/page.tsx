"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function RegisterPage() {
  const r = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState("");\n  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setNotice(""); setLoading(true);
    const res = await fetch("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email, password, password2, agree }), credentials: "include" });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) { setErr(data.error || "Не удалось создать аккаунт. Проверьте введённые данные."); return; }
    setNotice(data.message || "Проверьте почту и перейдите по ссылке для подтверждения адреса.");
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
            <p className="authLead">Важно: документы сайта пока находятся в разработке. Не указывайте реальные персональные данные до публикации окончательных документов.</p>
            <form onSubmit={submit} className="authForm">
              {err && <p className="authError">{err}</p>}\n              {notice && <p className="authLead" role="status">{notice}</p>}
              <label>Имя<input name="name" placeholder="Ваше имя" value={name} onChange={e=>setName(e.target.value)} /></label>
              <label>Электронная почта<input type="email" required placeholder="name@example.com" value={email} onChange={e=>setEmail(e.target.value)} /></label>
              <label>Пароль<input type="password" required placeholder="Не менее 8 символов" value={password} onChange={e=>setPassword(e.target.value)} /></label>
              <label>Введите пароль ещё раз<input type="password" required placeholder="Введите пароль ещё раз" value={password2} onChange={e=>setPassword2(e.target.value)} /></label>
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
