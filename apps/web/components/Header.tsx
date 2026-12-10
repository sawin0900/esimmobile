"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./header-ui.module.css";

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

  useEffect(() => {
    const unlock = () => {
      document.body.style.overflow = "";
    };
    if (!open) {
      unlock();
      return;
    }
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", unlock);
    return () => {
      unlock();
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", unlock);
    };
  }, [open]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    setUser(null);
    setOpen(false);
    router.push("/");
    router.refresh();
  }

  const close = () => setOpen(false);

  return (
    <header className="siteHeader">
      <div className="headerInner">
        <Link href="/" className="brand" aria-label="eSIM Mobile">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="headerLogo" src="/logo-esim-mobile.webp" alt="eSIM Mobile" width={600} height={338} />
        </Link>
        <nav id="site-navigation" className={open ? "mainNav isOpen" : "mainNav"} aria-label="Основная навигация">
          <Link href="/catalog" onClick={close}>Каталог</Link>
          <Link href="/#how" onClick={close}>Как выбрать тариф</Link>
          <Link href="/#trust" onClick={close}>Поддержка</Link>
          <Link href="/terms" onClick={close}>Документы</Link>
          <Link href="/contacts" onClick={close}>Контакты</Link>
          <Link href="/account" className="mobileAccountLink" onClick={close}>Личный кабинет</Link>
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

      {open && (
        <div className={styles.drawer} onClick={close}>
          <div className={styles.panel} onClick={event => event.stopPropagation()} role="dialog" aria-modal="true" aria-label="Меню">
            <button type="button" className={styles.close} onClick={close} aria-label="Закрыть">×</button>
            <nav className={styles.nav}>
              <Link href="/catalog" onClick={close}>Каталог</Link>
              <Link href="/compatible-devices-esim" onClick={close}>Совместимость</Link>
              <Link href="/how-to-install-esim" onClick={close}>Как установить</Link>
              <Link href="/faq" onClick={close}>Вопросы</Link>
              <Link href="/contacts" onClick={close}>Контакты</Link>
              <Link href="/terms" onClick={close}>Документы</Link>
            </nav>
            <div className={styles.actions}>
              {user ? (
                <>
                  <Link href="/account" className={styles.primary} onClick={close}>Личный кабинет</Link>
                  <button type="button" className={styles.logout} onClick={logout}>Выйти</button>
                </>
              ) : (
                <>
                  <Link href="/login" className={styles.primary} onClick={close}>Войти</Link>
                  <Link href="/register" className={styles.ghost} onClick={close}>Регистрация</Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
