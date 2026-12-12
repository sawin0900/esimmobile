import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import "./readability.css";
import { CartProvider } from "@/components/CartProvider";

export const metadata: Metadata = {
  title: { default: "eSIM Mobile — Интернет в путешествиях", template: "%s | eSIM Mobile" },
  description: "Каталог туристических eSIM: сравните тарифы по странам, объёму интернета и сроку действия.",
  metadataBase: new URL("https://esimmobile.ru"),
  icons: { icon: "/favicon.png" },
  alternates: { canonical: "/" },
  openGraph: {
    title: "eSIM Mobile — Интернет в путешествиях",
    description: "Сравните туристические eSIM по странам и тарифам.",
    url: "https://esimmobile.ru",
    siteName: "eSIM Mobile",
    locale: "ru_RU",
    type: "website",
    images: ["/images/esim-mobile-logo.png"],
  },
  robots: { index: false, follow: false },
};

const inter = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-inter",
  display: "swap",
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" className="bg-background">
      <body className={`${inter.variable} font-sans`}>
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
