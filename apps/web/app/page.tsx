import Header from "@/components/Header";
import Footer from "@/components/Footer";
import HeroCarousel from "@/components/HeroCarousel";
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
  { title: "Мгновенная активация", text: "Получите QR-код сразу после выбора тарифа", icon: "bolt" },
  { title: "Стабильный интернет", text: "Надёжные локальные сети в каждой стране", icon: "wifi" },
  { title: "Прозрачная цена", text: "Без скрытых списаний и роуминговых платежей", icon: "wallet" },
  { title: "Поддержка 24/7", text: "Поможем с установкой и настройкой eSIM", icon: "headset" },
];

function Icon({ name }: { name: string }) {
  if (name === "wifi") return <svg viewBox="0 0 24 24"><path d="M4 10c4.8-4.2 11.2-4.2 16 0M7.5 13.5c2.6-2.2 6.4-2.2 9 0M10.5 17c.9-.8 2.1-.8 3 0" /></svg>;
  if (name === "wallet") return <svg viewBox="0 0 24 24"><path d="M3 6.5h15a3 3 0 013 3v7a3 3 0 01-3 3H5a3 3 0 01-3-3v-11a2 2 0 012-2h12M18 11h3v5h-3a2.5 2.5 0 010-5z" /></svg>;
  if (name === "headset") return <svg viewBox="0 0 24 24"><path d="M4 14v-2a8 8 0 0116 0v2M4 14h3v6H5a1 1 0 01-1-1v-5zm16 0h-3v6h2a1 1 0 001-1v-5zM17 20c-1 1-2.5 1.5-4 1.5" /></svg>;
  return <svg viewBox="0 0 24 24"><path d="M13.5 2L5 13h6l-.5 9L19 10h-6l.5-8z" /></svg>;
}

export default function Home() {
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
          <div className="destinationGrid">
            {destinations.map((destination) => (
              <Link
                key={destination.name}
                href={`/catalog?q=${encodeURIComponent(destination.name)}`}
                className="destinationCard"
              >
                {/* eslint-disable-next-next-line @next/next/no-img-element */}
                <img src={destination.image} alt={destination.name} />
                <div className="destinationOverlay" />
                <div className="destinationMeta">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="destinationFlag" src={`/flags/${destination.code}.svg`} alt="" />
                  <strong>{destination.name}</strong>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="benefitsSection">
          <div className="sectionHeading">
            <div><span className="sectionKicker">Почему eSIM Mobile</span><h2>Связь, которая работает для вас</h2></div>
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
            <span className="sectionKicker">Как это работает</span>
            <h2>Всего три шага до связи</h2>
            <p>Никаких магазинов сим-карт и роуминговых сюрпризов. Подключитесь за несколько минут прямо из телефона.</p>
            <Link href="/catalog" className="primaryLink">Выбрать тариф</Link>
          </div>
          <div className="howSteps">
            {[
              ["1", "Выберите страну", "Найдите направление и подходящий объём данных"],
              ["2", "Оплатите тариф", "Получите QR-код и инструкцию по установке"],
              ["3", "Активируйте eSIM", "Включите eSIM при прибытии и оставайтесь на связи"],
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
            <span className="sectionKicker">Надёжная поддержка</span>
            <h2>Поможем на каждом этапе</h2>
          </div>
          <p>Не уверены, подходит ли eSIM вашему устройству или как настроить сеть? Наши специалисты готовы помочь.</p>
          <Link href="mailto:support@esimmobile.ru">Написать в поддержку</Link>
        </section>
      </main>
      <Footer />
    </>
  );
}
