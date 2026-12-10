"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type HeaderUser = { id: string; email: string; name: string | null };

export default function Header() {
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<HeaderUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const router = useRouter();

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { credentials: "include", cache: "no-store" })
      .then(async response => response.ok ? response.json() : null)
      .then(data => {
        if (active) setUser(data && typeof data.email === "string" ? data : null);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setAuthChecked(true);
      });
    return () => { active = false; };
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    setUser(null);
    setOpen(false);
    router.push("/");
    router.refresh();
  }

  return (
    <header className="siteHeader">
      <div className="headerInner">
        <Link href="/" className="brand" aria-label="eSIM Mobile">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="headerLogo" src="/logo-esim-mobile.webp" alt="eSIM Mobile" width={600} height={338} />
        </Link>
        <nav id="site-navigation" className={open ? "mainNav isOpen" : "mainNav"} aria-label="Основная навигация">
          <Link href="/catalog" onClick={() => setOpen(false)}>Каталог</Link>
          <Link href="/#how" onClick={() => setOpen(false)}>Как выбрать тариф</Link>
          <Link href="/#trust" onClick={() => setOpen(false)}>Поддержка</Link>
          <Link href="/terms" onClick={() => setOpen(false)}>Документы</Link>
          <Link href="/contacts" onClick={() => setOpen(false)}>Контакты</Link>
          <Link href="/account" className="mobileAccountLink" onClick={() => setOpen(false)}>Личный кабинет</Link>
        </nav>
        <div className="headerActions">
          {authChecked && (user ? (
            <>
              <Link href="/account" className="loginLink">Личный кабинет</Link>
              <button type="button" className="registerLink" onClick={logout}>Выйти</button>
            </>
          ) : (
            <>
              <Link href="/login" className="loginLink">Войти</Link>
              <Link href="/register" className="registerLink">Регистрация</Link>
            </>
          ))}
          <button className="menuButton" type="button" aria-label={open ? "Закрыть меню" : "Открыть меню"} aria-controls="site-navigation" aria-expanded={open} onClick={() => setOpen(!open)}>
            <span /><span />
          </button>
        </div>
      </div>
    </header>
  );
}
