import Header from "@/components/Header";
import Footer from "@/components/Footer";
import HeroCarousel from "@/components/HeroCarousel";
import DestinationCarousel, { Destination } from "@/components/DestinationCarousel";
import Link from "next/link";

const destinations = [
  { name: "Турция", code: "TR", image: "/images/turkey.jpg" },
  { name: "ОАЭ", code: "AE", image: "/images/uae.jpg" },
  { name: "Таиланд", code: "TH", image: "/images/thailand.jpg" },
  { name: "Европа", code: "EU", image: "/images/europe.jpg" },
  { name: "США", code: "US", image: "/images/usa.jpg" },
  { name: "Грузия", code: "GE", image: "/images/georgia.jpg" },
];

const benefits = [
  { title: "Данные каталога", text: "Направления отображаются по доступным товарам поставщика.", icon: "wifi" },
  { title: "Параметры тарифов", text: "Сравните покрытие, объём данных и срок, если они указаны.", icon: "wallet" },
  { title: "Покупки отключены", text: "Сейчас на сайте нельзя оформить заказ или оплатить тариф.", icon: "bolt" },
  { title: "Документы — черновики", text: "Юридические страницы будут завершены после подтверждения данных продавца.", icon: "headset" },
];

async function getAvailableDestinations(): Promise<Destination[]> {
  try {
    const response = await fetch("http://127.0.0.1:3001/api/catalog/products", { cache: "no-store" });
    if (!response.ok) return [];
    const data = await response.json();
    const products = Array.isArray(data.items) ? data.items : [];

    return destinations.filter((destination) => products.some((product: any) => {
      const code = String(product.attributes?.country_code || "").toUpperCase();
      const name = String(product.name || "").toLowerCase();
      const countryCode = destination.code.toUpperCase();
      return code === countryCode ||
        code.split(",").map((item: string) => item.trim()).includes(countryCode) ||
        name.includes(destination.name.toLowerCase());
    }));
  } catch {
    return [];
  }
}

function Icon({ name }: { name: string }) {
  if (name === "wifi") return <svg viewBox="0 0 24 24"><path d="M4 10c4.8-4.2 11.2-4.2 16 0M7.5 13.5c2.6-2.2 6.4-2.2 9 0M10.5 17c.9-.8 2.1-.8 3 0" /></svg>;
  if (name === "wallet") return <svg viewBox="0 0 24 24"><path d="M3 6.5h15a3 3 0 013 3v7a3 3 0 01-3 3H5a3 3 0 01-3-3v-11a2 2 0 012-2h12M18 11h3v5h-3a2.5 2.5 0 010-5z" /></svg>;
  if (name === "headset") return <svg viewBox="0 0 24 24"><path d="M4 14v-2a8 8 0 0116 0v2M4 14h3v6H5a1 1 0 01-1-1v-5zm16 0h-3v6h2a1 1 0 001-1v-5zM17 20c-1 1-2.5 1.5-4 1.5" /></svg>;
  return <svg viewBox="0 0 24 24"><path d="M13.5 2L5 13h6l-.5 9L19 10h-6l.5-8z" /></svg>;
}

export default async function Home() {
  const availableDestinations = await getAvailableDestinations();
  return (
    <>
      <Header />
      <main className="pageMain">
        <HeroCarousel />

        <section className="destinationsSection">
          <div className="sectionHeading">
            <div><span className="sectionKicker">Популярные направления</span><h2>Куда летите дальше?</h2></div>
            <Link href="/catalog">Все страны <span>→</span></Link>
          </div>
          <DestinationCarousel destinations={availableDestinations} />
        </section>

        <section className="benefitsSection">
          <div className="sectionHeading">
            <div><span className="sectionKicker">Сайт в разработке</span><h2>Что доступно в черновике</h2></div>
          </div>
          <div className="benefitsGrid">
            {benefits.map((benefit) => (
              <article key={benefit.title}>
                <div className="benefitIcon"><Icon name={benefit.icon} /></div>
                <h3>{benefit.title}</h3>
                <p>{benefit.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="howSection" id="how">
          <div className="howIntro">
            <span className="sectionKicker">Как пользоваться каталогом</span>
            <h2>Изучите доступные тарифы</h2>
            <p>Сайт находится в разработке: каталог доступен для ознакомления, оформление и оплата отключены.</p>
            <Link href="/catalog" className="primaryLink">Открыть каталог</Link>
          </div>
          <div className="howSteps">
            {[
              ["1", "Откройте каталог", "Посмотрите доступные направления и товары."],
              ["2", "Сравните параметры", "Изучите данные о покрытии, объёме и сроке."],
              ["3", "Покупки отключены", "Оформить заказ и оплатить тариф сейчас нельзя."],
              ["4", "Документы в работе", "Условия не опубликованы: страницы остаются черновиками."],
            ].map(([number, title, text]) => (
              <article key={number}>
                <span>{number}</span>
                <div><h3>{title}</h3><p>{text}</p></div>
              </article>
            ))}
          </div>
        </section>

        <section className="trustSection" id="trust">
          <div>
            <span className="sectionKicker">Контакт проекта</span>
            <h2>Есть вопрос?</h2>
          </div>
          <p>Контактный адрес и сведения о продавце необходимо подтвердить до открытого запуска.</p>
          <Link href="/contacts">Контакты проекта</Link>
        </section>
      </main>
      <Footer />
    </>
  );
}
