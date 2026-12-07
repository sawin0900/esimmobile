"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function LoginPage() {
  const r = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setLoading(true);
    const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }), credentials: "include" });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) { setErr(data.error || "Ошибка входа"); return; }
    r.push("/account"); r.refresh();
  }

  return (
    <>
      <Header />
      <main className="min-h-[70vh] flex items-center justify-center px-4 py-12">
        <form onSubmit={submit} className="w-full max-w-md bg-white rounded-2xl shadow-sm border p-8 space-y-4">
          <h1 className="text-2xl font-bold text-center">Вход</h1>
          {err && <p className="text-red-600 text-sm">{err}</p>}
          <input type="email" required placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} className="w-full px-4 py-3 rounded-xl border" />
          <input type="password" required placeholder="Пароль" value={password} onChange={e=>setPassword(e.target.value)} className="w-full px-4 py-3 rounded-xl border" />
          <button disabled={loading} className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-medium">{loading ? "..." : "Войти"}</button>
          <div className="text-sm text-center space-x-3">
            <Link href="/register" className="text-blue-600">Регистрация</Link>
            <Link href="/forgot" className="text-slate-500">Забыли пароль?</Link>
          </div>
        </form>
      </main>
      <Footer />
    </>
  );
}
