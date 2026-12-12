"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Headset, ShoppingCart, UserRound } from "lucide-react";
import { useCart } from "@/components/CartProvider";
import styles from "./header-ui.module.css";

type HeaderUser = { id: string; email: string; name: string | null };

export default function Header({ variant = "default" }: { variant?: "default" | "home" }) {
  const isHome = variant === "home";
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<HeaderUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const router = useRouter();
  const { count } = useCart();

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
    <header className={isHome ? `siteHeader ${styles.homeHeader}` : "siteHeader"}>
      <div className="headerInner">
        <Link href="/" className="brand" aria-label="eSIM Mobile">
          <Image src="/images/esim-mobile-mark.svg" alt="" width={48} height={48} priority className={styles.brandMark} />
          <span className={styles.brandName}>ESIM MOBILE</span>
        </Link>
        <nav id="site-navigation" className={open ? "mainNav isOpen" : "mainNav"} aria-label="Основная навигация">
          {isHome ? (
            <>
              <Link href="/catalog" onClick={close}>Страны <ChevronDown aria-hidden="true" /></Link>
              <Link href="/catalog?scope=region" onClick={close}>Региональные eSIM <ChevronDown aria-hidden="true" /></Link>
              <Link href="/catalog?q=global" onClick={close}>Глобальная eSIM</Link>
              <Link href="/#how" onClick={close}>Как это работает</Link>
            </>
          ) : (
            <>
              <Link href="/catalog" onClick={close}>Каталог</Link>
              <Link href="/#how" onClick={close}>Как выбрать тариф</Link>
              <Link href="/contacts" onClick={close}>Поддержка</Link>
              <Link href="/terms" onClick={close}>Документы</Link>
              <Link href="/contacts" onClick={close}>Контакты</Link>
              <Link href="/account" className="mobileAccountLink" onClick={close}>Личный кабинет</Link>
            </>
          )}
        </nav>
        <div className="headerActions">
          {isHome && (
            <>
              <Link href="/contacts" className={styles.supportLink} aria-label="Поддержка"><Headset aria-hidden="true" /><span>Поддержка</span></Link>
              <span className={styles.localeControl} aria-label="Язык: русский">
                <span className={styles.ruFlag} aria-hidden="true" /><span>Русский</span><ChevronDown aria-hidden="true" />
              </span>
              <span className={styles.localeControl} aria-label="Валюта: российский рубль">
                <span>RUB (₽)</span><ChevronDown aria-hidden="true" />
              </span>
            </>
          )}
          {authChecked && (user ? (
            <>
              <Link href="/account" className="loginLink">{isHome && <UserRound aria-hidden="true" />} Личный кабинет</Link>
              <button type="button" className="registerLink" onClick={logout}>Выйти</button>
            </>
          ) : (
            <>
              <Link href="/login" className="loginLink">{isHome && <UserRound aria-hidden="true" />} Войти</Link>
              <Link href="/register" className="registerLink">Регистрация</Link>
            </>
          ))}
          <Link href="/cart" className={styles.headerIconLink} aria-label={`Корзина, ${count} товаров`}><ShoppingCart aria-hidden="true" /><span className={styles.cartCount} aria-hidden="true">{count}</span></Link>
          <button className="menuButton" type="button" aria-label={open ? "Закрыть меню" : "Открыть меню"} aria-controls="site-navigation" aria-expanded={open} onClick={() => setOpen(!open)}>
            <span /><span />
          </button>
        </div>
      </div>

      {open && (
        <div className={`${styles.drawer} ${isHome ? styles.homeDrawer : ""}`} onClick={close}>
          <div className={styles.panel} onClick={event => event.stopPropagation()} role="dialog" aria-modal="true" aria-label="Меню">
            <button type="button" className={styles.close} onClick={close} aria-label="Закрыть">×</button>
            <nav className={styles.nav}>
              {isHome ? (
                <>
                  <Link href="/catalog" onClick={close}>Страны</Link>
                  <Link href="/catalog?scope=region" onClick={close}>Региональные eSIM</Link>
                  <Link href="/catalog?q=global" onClick={close}>Глобальная eSIM</Link>
                  <Link href="/#how" onClick={close}>Как это работает</Link>
                  <Link href="/contacts" onClick={close}>Поддержка</Link>
                  <Link href="/faq" onClick={close}>Частые вопросы</Link>
                </>
              ) : (
                <>
                  <Link href="/catalog" onClick={close}>Каталог</Link>
                  <Link href="/compatible-devices-esim" onClick={close}>Совместимость</Link>
                  <Link href="/how-to-install-esim" onClick={close}>Как установить</Link>
                  <Link href="/faq" onClick={close}>Вопросы</Link>
                  <Link href="/contacts" onClick={close}>Контакты</Link>
                  <Link href="/terms" onClick={close}>Документы</Link>
                </>
              )}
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
