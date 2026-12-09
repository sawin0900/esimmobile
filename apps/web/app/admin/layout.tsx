import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Административная панель",
  description: "Закрытая панель управления eSIM Mobile.",
  robots: { index: false, follow: false, noarchive: true },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
