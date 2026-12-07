import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Link from "next/link";

const destinations = [
  { name: "Турция", flag: "🇹🇷", q: "Турция", image: "1524231757912-21f4fe3a7200" },
  { name: "ОАЭ", flag: "🇦🇪", q: "ОАЭ", image: "1512453979798-5ea266f8880c" },
  { name: "Таиланд", flag: "🇹🇭", q: "Таиланд", image: "1563492065599-3520f775eeed" },
  { name: "Европа", flag: "🇪🇺", q: "Европа", image: "1502602898657-3e91760cbb34" },
  { name: "США", flag: "🇺🇸", q: "США", image: "1485871981521-5b1fd3805eee" },
  { name: "Грузия", flag: "🇬🇪", q: "Грузия", image: "1565008576549-57569a49371d" },
];

export default function Home() {
  return (
    <>
      <Header />
      <main>
        <section className="hero">
          <div className="hero-photo" aria-hidden="true" />
          <div className="hero-content">
            <h1>Интернет<br />в путешествии.<br />Где бы вы ни были</h1>
            <p>eSIM — быстрый и удобный доступ<br />к интернету в 200+ странах</p>
          </div>

          <div className="hero-badges" aria-label="Преимущества eSIM">
            <div className="badge badge-countries">
              <span className="globe-icon" aria-hidden="true" />
              <div><strong>200+</strong><small>стран</small></div>
            </div>
            <div className="badge badge-fast">
              <span className="bolt" aria-hidden="true">ϟ</span>
              <div><strong>Мгновенная</strong><small>активация</small></div>
            </div>
          </div>

          <form className="search" action="/catalog">
            <span className="search-icon" aria-hidden="true" />
            <input name="q" type="search" aria-label="Страна назначения" placeholder="Куда вы отправляетесь?" />
            <button type="submit">Выбрать eSIM</button>
          </form>
        </section>

        <div className="lower-grid">
          <div className="left-column">
            <section className="destinations">
              <div className="section-heading">
                <h2>Популярные направления</h2>
                <Link href="/catalog">Все страны <span>→</span></Link>
              </div>
              <div className="destination-list">
                {destinations.map((destination) => (
                  <Link
                    key={destination.name}
                    href={`/catalog?q=${encodeURIComponent(destination.q)}`}
                    className="destination-card"
                    style={{ backgroundImage: `linear-gradient(0deg, rgba(17,18,54,.72), transparent 55%), url("https://images.unsplash.com/photo-${destination.image}?auto=format&fit=crop&w=500&q=80")` }}
                  >
                    <span className="country"><span className="flag">{destination.flag}</span>{destination.name}</span>
                  </Link>
                ))}
              </div>
            </section>

            <section className="advantages">
              <h2>Наши преимущества</h2>
              <div className="advantages-grid">
                <article><span className="advantage-icon">ϟ</span><strong>Мгновенная<br />активация</strong></article>
                <article><span className="advantage-icon wifi-icon"><i /></span><strong>Стабильный<br />интернет</strong></article>
                <article><span className="advantage-icon calendar-icon"><i /></span><strong>Выгодные<br />тарифы</strong></article>
                <article><span className="advantage-icon headset-icon"><i /></span><strong>Поддержка<br />24/7</strong></article>
              </div>
            </section>
          </div>

          <aside className="how" id="how">
            <h2>Как это работает?</h2>
            <div className="steps">
              <div className="step"><span className="step-number">1</span><p>Выберите страну<br />и тариф</p></div>
              <div className="step"><span className="step-number">2</span><p>Оплатите и получите<br />QR-код</p></div>
              <div className="step"><span className="step-number">3</span><p>Активируйте eSIM<br />и пользуйтесь</p></div>
            </div>
            <div className="plane" aria-hidden="true">✈</div>
            <div className="route" aria-hidden="true" />
          </aside>
        </div>
      </main>
      <Footer />
    </>
  );
}
