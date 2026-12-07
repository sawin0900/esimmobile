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
      <main className="min-h-[60vh] flex items-center justify-center px-4 py-12">
        <form onSubmit={submit} className="w-full max-w-md bg-white rounded-2xl border p-8 space-y-4">
          <h1 className="text-2xl font-bold">Восстановление пароля</h1>
          <p className="text-sm text-slate-600">Укажите email. Если аккаунт существует, инструкции будут отправлены (SMTP пока не настроен).</p>
          {msg && <p className="text-green-700 text-sm">{msg}</p>}
          <input type="email" required placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} className="w-full px-4 py-3 rounded-xl border" />
          <button disabled={loading} className="w-full py-3 rounded-xl bg-blue-600 text-white">{loading ? "..." : "Отправить"}</button>
          <Link href="/login" className="text-sm text-blue-600 block text-center">Назад ко входу</Link>
        </form>
      </main>
      <Footer />
    </>
  );
}
