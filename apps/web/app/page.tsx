import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Link from "next/link";
import { Wifi, Smartphone, ShoppingBag, Globe, Settings, MapPin, Package, QrCode, Signal } from "lucide-react";

const destinations = [
  { name: "Турция", flag: "🇹🇷", q: "Турция", img: "linear-gradient(135deg,#f59e0b,#ef4444)" },
  { name: "ОАЭ", flag: "🇦🇪", q: "ОАЭ", img: "linear-gradient(135deg,#10b981,#059669)" },
  { name: "Таиланд", flag: "🇹🇭", q: "Таиланд", img: "linear-gradient(135deg,#3b82f6,#8b5cf6)" },
  { name: "Европа", flag: "🇪🇺", q: "Европа", img: "linear-gradient(135deg,#6366f1,#4f46e5)" },
  { name: "США", flag: "🇺🇸", q: "США", img: "linear-gradient(135deg,#ef4444,#3b82f6)" },
  { name: "Грузия", flag: "🇬🇪", q: "Грузия", img: "linear-gradient(135deg,#f43f5e,#ec4899)" },
];

const benefits = [
  { icon: Wifi, title: "Быстрое подключение", text: "Интернет сразу после установки eSIM" },
  { icon: Smartphone, title: "Без физической SIM", text: "Не нужно менять карту в телефоне" },
  { icon: ShoppingBag, title: "Покупка онлайн", text: "Выберите тариф и оформите заказ" },
  { icon: Globe, title: "Много стран", text: "Туристические пакеты по всему миру" },
  { icon: Settings, title: "Удобное управление", text: "Все eSIM в личном кабинете" },
];

const steps = [
  { icon: MapPin, n: "1", title: "Выберите страну", text: "Найдите направление поездки" },
  { icon: Package, n: "2", title: "Выберите пакет", text: "Объём, срок и цена" },
  { icon: QrCode, n: "3", title: "Установите eSIM", text: "По QR или вручную" },
  { icon: Signal, n: "4", title: "Подключитесь", text: "Интернет в путешествии" },
];

export default function Home() {
  return (
    <>
      <Header />
      <main>
        <section className="relative overflow-hidden bg-gradient-to-br from-blue-50 via-white to-indigo-100">
          <div className="absolute inset-0 opacity-30 pointer-events-none" style={{backgroundImage:"radial-gradient(circle at 20% 50%, #93c5fd 0%, transparent 50%), radial-gradient(circle at 80% 20%, #c4b5fd 0%, transparent 40%)"}} />
          <div className="max-w-6xl mx-auto px-4 py-16 md:py-24 grid md:grid-cols-2 gap-10 items-center relative">
            <div>
              <h1 className="text-4xl md:text-5xl font-bold leading-tight text-slate-900">
                Интернет в путешествии.<br />Где бы вы ни были
              </h1>
              <p className="mt-4 text-lg text-slate-600">
                Туристические eSIM для поездок. Подключайтесь сразу после установки — без физической SIM-карты.
              </p>
              <form action="/catalog" className="mt-8 flex flex-col sm:flex-row gap-3">
                <input name="q" type="search" placeholder="Страна или регион..." className="flex-1 px-5 py-3.5 rounded-xl border border-slate-200 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                <button type="submit" className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-medium shadow-md hover:opacity-95">
                  Выбрать eSIM
                </button>
              </form>
            </div>
            <div className="hidden md:flex justify-center">
              <div className="relative w-72 h-72">
                <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-2xl flex items-center justify-center">
                  <Smartphone className="w-24 h-24 text-white/90" />
                </div>
                <div className="absolute -bottom-4 -left-4 bg-white rounded-2xl shadow-lg px-4 py-2 text-sm font-medium">✈️ Путешествия</div>
                <div className="absolute -top-3 -right-3 bg-white rounded-2xl shadow-lg px-4 py-2 text-sm font-medium">🌍 eSIM</div>
              </div>
            </div>
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-4 py-16">
          <h2 className="text-2xl font-bold mb-6">Популярные направления</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {destinations.map(d => (
              <Link key={d.name} href={`/catalog?q=${encodeURIComponent(d.q)}`} className="group rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition border border-slate-100 bg-white">
                <div className="h-20 flex items-center justify-center text-4xl" style={{background: d.img}}>{d.flag}</div>
                <div className="p-3 text-center font-medium text-sm">{d.name}</div>
              </Link>
            ))}
          </div>
        </section>

        <section className="bg-white py-16">
          <div className="max-w-6xl mx-auto px-4">
            <h2 className="text-2xl font-bold mb-8 text-center">Преимущества</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {benefits.map(b => (
                <div key={b.title} className="text-center p-5 rounded-2xl bg-slate-50 border border-slate-100">
                  <b.icon className="w-8 h-8 mx-auto text-blue-600 mb-3" />
                  <h3 className="font-semibold text-sm">{b.title}</h3>
                  <p className="text-xs text-slate-600 mt-1">{b.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="how" className="max-w-6xl mx-auto px-4 py-16">
          <h2 className="text-2xl font-bold mb-8 text-center">Как это работает</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {steps.map(s => (
              <div key={s.n} className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 text-center">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center font-bold mx-auto mb-3">{s.n}</div>
                <s.icon className="w-6 h-6 mx-auto text-slate-400 mb-2" />
                <h3 className="font-semibold">{s.title}</h3>
                <p className="text-sm text-slate-600 mt-1">{s.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="help" className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-12 text-center">
          <h2 className="text-xl font-bold">Нужна помощь?</h2>
          <p className="mt-2 opacity-90">support@esimmobile.ru</p>
        </section>
      </main>
      <Footer />
    </>
  );
}
