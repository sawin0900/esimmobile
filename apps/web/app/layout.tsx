import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "eSIM Mobile — Интернет в путешествиях", template: "%s | eSIM Mobile" },
  description: "Туристические eSIM для путешествий. Интернет сразу после подключения, без физической SIM-карты.",
  metadataBase: new URL("https://esimmobile.ru"),
  alternates: { canonical: "/" },
  openGraph: {
    title: "eSIM Mobile — Интернет в путешествиях",
    description: "Купите eSIM онлайн и оставайтесь на связи в любой стране.",
    url: "https://esimmobile.ru",
    siteName: "eSIM Mobile",
    locale: "ru_RU",
    type: "website",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
