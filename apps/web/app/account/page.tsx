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

  if (loading || !user) return <><Header /><main className="accountShell">Загрузка...</main><Footer /></>;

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
      <main className="accountShell">
        <span className="sectionKicker">Личный кабинет</span>
        <h1>Здравствуйте{user.name ? `, ${user.name}` : ""}</h1>
        <div className="accountLayout">
          <aside className="accountSidebar">
            {tabs.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)} className={`accountTab ${tab===t.id ? "isActive" : ""}`}>{t.label}</button>
            ))}
            <button onClick={logout} className="accountLogout">Выйти</button>
          </aside>
          <section className="accountPanel">
            {tab === "profile" && (
              <div className="accountProfile">
                <div className="accountAvatar">{(user.name || user.email || "U").slice(0,1).toUpper()}</div>
                <div><p>Имя: <strong>{user.name || "—"}</strong></p><p>Email: <strong>{user.email}</strong></p></div>
              </div>
            )}
            {tab === "orders" && (
              <div className="accountEmpty"><p>Оформление заказов отключено в черновой версии.</p><Link href="/catalog">Посмотреть каталог</Link></div>
            )}
            {tab === "esim" && (
              <div className="accountEmpty"><p>Управление eSIM пока недоступно.</p><Link href="/catalog">Посмотреть каталог</Link></div>
            )}
            {tab === "settings" && <p>Настройки профиля будут расширены позже.</p>}
            {tab === "security" && (
              <div><p>Пароль хранится в защищённом виде.</p><Link href="/forgot" className="text-[#5b43df]">Сменить пароль</Link></div>
            )}
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
