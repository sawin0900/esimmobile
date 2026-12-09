"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/admin", label: "Обзор и управление" },
  { href: "/admin/support", label: "Обращения покупателей" },
  { href: "/admin/promos", label: "Промокоды" },
  { href: "/admin/reconciliation", label: "Очередь сверки" },
];

export default function AdminSidebar() {
  const pathname = usePathname();
  const activeHref = pathname === "/admin" || pathname.startsWith("/admin/users/") ? "/admin" : pathname;

  return (
    <aside className="adminSidebar">
      <Link href="/" className="adminBrand"><span>eSIM</span> MOBILE <small>CONTROL CENTER</small></Link>
      <div className="adminSideCaption">РАБОЧЕЕ МЕСТО</div>
      <nav className="adminNav" aria-label="Разделы админ-панели">
        {links.map(link => (
          <Link
            key={link.href}
            href={link.href}
            className={activeHref === link.href ? "isActive" : ""}
            aria-current={activeHref === link.href ? "page" : undefined}
          >
            {link.label}
          </Link>
        ))}
      </nav>
      <div className="adminSideBottom">
        <span>Безопасное управление</span>
        <small>Платежи и закупки остаются выключенными до отдельного допуска.</small>
        <Link href="/">← На сайт</Link>
      </div>
    </aside>
  );
}
