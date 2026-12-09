"use client";
import Link from "next/link";
import { useState } from "react";

export default function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="siteHeader">
      <div className="headerInner">
        <Link href="/" className="brand" aria-label="eSIM Mobile">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="headerLogo" src="/logo-esim-mobile.svg" alt="eSIM Mobile" />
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
          <Link href="/login" className="loginLink">Войти</Link>
          <Link href="/register" className="registerLink">Регистрация</Link>
          <button className="menuButton" type="button" aria-label={open ? "Закрыть меню" : "Открыть меню"} aria-controls="site-navigation" aria-expanded={open} onClick={() => setOpen(!open)}>
            <span /><span />
          </button>
        </div>
      </div>
    </header>
  );
}
