"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, Headset, LayoutDashboard, Smartphone, TicketPercent } from "lucide-react";

const links = [
  { href: "/admin", label: "Обзор и управление", icon: LayoutDashboard },
  { href: "/admin/support", label: "Обращения покупателей", icon: Headset },
  { href: "/admin/promos", label: "Промокоды", icon: TicketPercent },
  { href: "/admin/reconciliation", label: "Очередь сверки", icon: ClipboardList },
];

export default function AdminSidebar() {
  const pathname = usePathname();
  const activeHref = pathname === "/admin" || pathname.startsWith("/admin/users/") ? "/admin" : pathname;

  return (
    <aside className="adminSidebar">
      <Link href="/" className="adminBrand"><span className="adminBrandIcon"><Smartphone aria-hidden="true" /></span><span className="adminBrandCopy">ESIM MOBILE<small>АДМИН-ПАНЕЛЬ</small></span></Link>
      <div className="adminSideCaption">РАБОЧЕЕ МЕСТО</div>
      <nav className="adminNav" aria-label="Разделы админ-панели">
        {links.map(link => {
          const Icon = link.icon;
          return <Link key={link.href} href={link.href} className={activeHref === link.href ? "isActive" : ""} aria-current={activeHref === link.href ? "page" : undefined}><Icon aria-hidden="true" /><span>{link.label}</span></Link>;
        })}
      </nav>
      <div className="adminSideBottom">
        <span>Безопасное управление</span>
        <small>Платежи и закупки остаются выключенными до отдельного допуска.</small>
        <Link href="/">На сайт <span aria-hidden="true">↗</span></Link>
      </div>
    </aside>
  );
}
