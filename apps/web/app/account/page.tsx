"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function AccountPage() {
  const r = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("profile");

  useEffect(() => {
    fetch("/api/auth/me", { credentials: "include" }).then(async res => {
      if (!res.ok) { r.push("/login"); return; }
      setUser(await res.json());
      setLoading(false);
    });
  }, [r]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    r.push("/"); r.refresh();
  }

  if (loading || !user) return <><Header /><main className="py-20 text-center">Загрузка...</main><Footer /></>;

  const tabs = [
    { id: "profile", label: "Профиль" },
    { id: "orders", label: "Заказы" },
    { id: "esim", label: "Мои eSIM" },
    { id: "settings", label: "Настройки" },
    { id: "security", label: "Безопасность" },
  ];

  return (
    <>
      <Header />
      <main className="max-w-4xl mx-auto px-4 py-10">
        <h1 className="text-2xl font-bold mb-6">Личный кабинет</h1>
        <div className="flex flex-wrap gap-2 mb-6">
          {tabs.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)} className={`px-4 py-2 rounded-xl text-sm ${tab===t.id ? "bg-blue-600 text-white" : "bg-slate-100"}`}>{t.label}</button>
          ))}
          <button onClick={logout} className="px-4 py-2 rounded-xl text-sm text-red-600">Выход</button>
        </div>
        <div className="bg-white rounded-2xl border p-6">
          {tab === "profile" && (
            <div>
              <p className="text-slate-600">Email: <strong>{user.email}</strong></p>
              <p className="text-slate-600 mt-1">Имя: <strong>{user.name || "—"}</strong></p>
            </div>
          )}
          {tab === "orders" && (
            <div className="text-center py-8 text-slate-500">
              <p>У вас пока нет заказов</p>
              <Link href="/catalog" className="inline-block mt-3 text-blue-600">Перейти в каталог</Link>
            </div>
          )}
          {tab === "esim" && (
            <div className="text-center py-8 text-slate-500">
              <p>У вас пока нет eSIM</p>
              <Link href="/catalog" className="inline-block mt-3 text-blue-600">Выбрать тариф</Link>
            </div>
          )}
          {tab === "settings" && <p className="text-slate-600">Настройки профиля будут расширены позже.</p>}
          {tab === "security" && (
            <div className="text-slate-600">
              <p>Пароль хранится в виде хеша Argon2id.</p>
              <Link href="/forgot" className="text-blue-600 text-sm">Сменить пароль</Link>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
