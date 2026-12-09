import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "eSIM Mobile — Интернет в путешествиях", template: "%s | eSIM Mobile" },
  description: "Черновой каталог туристических eSIM с данными о покрытии и тарифах. Заказы и оплата недоступны.",
  metadataBase: new URL("https://esimmobile.ru"),
  icons: { icon: "/icon.png" },
  alternates: { canonical: "/" },
  openGraph: {
    title: "eSIM Mobile — Интернет в путешествиях",
    description: "Черновой каталог eSIM для путешествий. Оформление заказов и оплата недоступны.",
    url: "https://esimmobile.ru",
    siteName: "eSIM Mobile",
    locale: "ru_RU",
    type: "website",
    images: ["/logo-esim-mobile.png"],
  },
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>
        <div className="draftBanner" role="note">
          Черновая версия сайта · Заказы и оплата недоступны
        </div>
        {children}
      </body>
    </html>
  );
}
