"use client";
import Link from "next/link";
import { useState } from "react";

export default function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="mx-auto max-w-[1360px] px-[34px] h-[92px] grid grid-cols-[220px_1fr_230px] items-center bg-white max-md:h-[72px] max-md:px-[18px] max-md:grid-cols-[1fr_auto]">
      <div className="contents">
        <Link href="/" className="flex items-center gap-[10px] text-[#22204f] no-underline">
          <span className="grid h-[45px] w-[45px] place-items-center rounded-full bg-[linear-gradient(135deg,#8c63f6,#bb56e7,#4b83f7,#39bfe5)]">
            <span className="h-[17px] w-[17px] rotate-45 rounded-[3px_8px_3px_8px] bg-white" />
          </span>
          <span className="text-[21px] font-extrabold leading-[.88] tracking-[-.7px]">eSIM<br />Mobile</span>
        </Link>
        <nav className="flex justify-center gap-[34px] max-md:hidden">
          <Link href="/catalog" className="text-[14px] font-bold text-[#22204f] no-underline">Каталог</Link>
          <Link href="/#how" className="text-[14px] font-bold text-[#22204f] no-underline">Как это работает</Link>
          <Link href="/#about" className="text-[14px] font-bold text-[#22204f] no-underline">О нас</Link>
          <Link href="/#faq" className="text-[14px] font-bold text-[#22204f] no-underline">FAQ</Link>
        </nav>
        <div className="flex justify-end gap-[9px] max-md:gap-0">
          <Link href="/login" className="hidden h-[43px] items-center rounded-[12px] bg-[#edf0fd] px-[17px] text-[13px] font-bold text-[#22204f] no-underline md:flex">
            Войти
          </Link>
          <Link href="/register" className="flex h-[43px] items-center rounded-[12px] bg-[linear-gradient(135deg,#654ded,#6842de)] px-[17px] text-[13px] font-bold text-white no-underline">
            Регистрация
          </Link>
        </div>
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
