"use client";
import Link from "next/link";
import { useState } from "react";

export default function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="siteHeader">
      <div className="headerInner">
        <Link href="/" className="brand" aria-label="eSIM Mobile">
          <span className="brandMark"><span /></span>
          <span className="brandName">eSIM<br />Mobile</span>
        </Link>
        <nav className={open ? "mainNav isOpen" : "mainNav"} aria-label="Основная навигация">
          <Link href="/catalog" onClick={() => setOpen(false)}>Каталог</Link>
          <Link href="/#how" onClick={() => setOpen(false)}>Как это работает</Link>
          <Link href="/#trust" onClick={() => setOpen(false)}>О нас</Link>
          <Link href="/terms" onClick={() => setOpen(false)}>FAQ</Link>
        </nav>
        <div className="headerActions">
          <Link href="/login" className="loginLink">Войти</Link>
          <Link href="/register" className="registerLink">Регистрация</Link>
          <button className="menuButton" type="button" aria-label="Открыть меню" aria-expanded={open} onClick={() => setOpen(!open)}>
            <span /><span />
          </button>
        </div>
      </div>
    </header>
  );
}
