"use client";
import Link from "next/link";
import { useState } from "react";

export default function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-50 bg-white/90 backdrop-blur border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link href="/" className="text-xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
          eSIM Mobile
        </Link>
        <nav className="hidden md:flex gap-6 text-sm font-medium text-slate-600">
          <Link href="/" className="hover:text-blue-600 transition">Главная</Link>
          <Link href="/catalog" className="hover:text-blue-600 transition">Страны</Link>
          <Link href="/#how" className="hover:text-blue-600 transition">Как это работает</Link>
          <Link href="/#help" className="hover:text-blue-600 transition">Помощь</Link>
        </nav>
        <div className="hidden md:block">
          <Link href="/login" className="text-sm px-4 py-2 rounded-full border border-slate-300 hover:bg-slate-50 transition">
            Вход в аккаунт
          </Link>
        </div>
        <button className="md:hidden" onClick={() => setOpen(!open)} aria-label="Меню">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
      </div>
      {open && (
        <div className="md:hidden border-t bg-white px-4 py-3 space-y-2">
          <Link href="/" className="block py-2" onClick={() => setOpen(false)}>Главная</Link>
          <Link href="/catalog" className="block py-2" onClick={() => setOpen(false)}>Страны</Link>
          <Link href="/#how" className="block py-2" onClick={() => setOpen(false)}>Как это работает</Link>
          <Link href="/#help" className="block py-2" onClick={() => setOpen(false)}>Помощь</Link>
          <Link href="/login" className="block py-2" onClick={() => setOpen(false)}>Вход</Link>
        </div>
      )}
    </header>
  );
}
