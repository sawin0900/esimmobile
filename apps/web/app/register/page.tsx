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
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setLoading(true);
    const res = await fetch("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email, password, password2, agree }), credentials: "include" });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) { setErr(data.error || "Ошибка регистрации"); return; }
    r.push("/account"); r.refresh();
  }

  return (
    <>
      <Header />
      <main className="min-h-[70vh] flex items-center justify-center px-4 py-12">
        <form onSubmit={submit} className="w-full max-w-md bg-white rounded-2xl shadow-sm border p-8 space-y-4">
          <h1 className="text-2xl font-bold text-center">Регистрация</h1>
          {err && <p className="text-red-600 text-sm">{err}</p>}
          <input placeholder="Имя" value={name} onChange={e=>setName(e.target.value)} className="w-full px-4 py-3 rounded-xl border" />
          <input type="email" required placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} className="w-full px-4 py-3 rounded-xl border" />
          <input type="password" required placeholder="Пароль (мин. 8, буквы и цифры)" value={password} onChange={e=>setPassword(e.target.value)} className="w-full px-4 py-3 rounded-xl border" />
          <input type="password" required placeholder="Повтор пароля" value={password2} onChange={e=>setPassword2(e.target.value)} className="w-full px-4 py-3 rounded-xl border" />
          <label className="flex items-start gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={agree} onChange={e=>setAgree(e.target.checked)} className="mt-1" />
            <span>Согласен с <Link href="/terms" className="text-blue-600">соглашением</Link> и <Link href="/privacy" className="text-blue-600">политикой</Link></span>
          </label>
          <button disabled={loading} className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-medium">{loading ? "..." : "Создать аккаунт"}</button>
          <p className="text-sm text-center"><Link href="/login" className="text-blue-600">Уже есть аккаунт</Link></p>
        </form>
      </main>
      <Footer />
    </>
  );
}
