import Header from "@/components/Header";
import Footer from "@/components/Footer";
import HeroCarousel from "@/components/HeroCarousel";
import DestinationCarousel, { Destination } from "@/components/DestinationCarousel";
import DeviceCompatibilityLauncher from "@/components/DeviceCompatibilityLauncher";
import Link from "next/link";

const destinations = [
  { name: "Турция", code: "TR", image: "/images/turkey.jpg" },
  { name: "ОАЭ", code: "AE", image: "/images/uae.jpg" },
  { name: "Таиланд", code: "TH", image: "/images/thailand.jpg" },
  { name: "Европа", code: "EU", image: "/images/europe.jpg" },
  { name: "США", code: "US", image: "/images/usa.jpg" },
  { name: "Грузия", code: "GE", image: "/images/georgia.jpg" },
  { name: "Япония", code: "JP", image: "/images/tokyo.jpg" },
  { name: "Мальдивы", code: "MV", image: "/images/maldives.jpg" },
];

const benefits = [
  { title: "Направления поездок", text: "Выбирайте страну или регион и переходите к доступным предложениям.", icon: "wifi" },
  { title: "Сравнение тарифов", text: "Изучайте объём интернета, срок действия и особенности пакета.", icon: "wallet" },
  { title: "Понятные условия", text: "Открывайте карточку тарифа, чтобы увидеть дополнительные сведения.", icon: "bolt" },
  { title: "Личный кабинет", text: "Войдите или зарегистрируйтесь для доступа к профилю.", icon: "headset" },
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

        <section className="deviceCheckSection" aria-labelledby="device-check-title">
          <div>
            <span className="sectionKicker">Совместимость eSIM</span>
            <h2 id="device-check-title">Подойдёт ли ваше устройство?</h2>
            <p>Найдите модель в списке и проверьте особенности её версии перед покупкой.</p>
          </div>
          <Link href="/compatible-devices-esim" className="deviceCheckLink">
            Проверить устройство <span aria-hidden="true">→</span>
          </Link>
        </section>

        <section className="benefitsSection">
          <div className="sectionHeading">
            <div><span className="sectionKicker">Возможности каталога</span><h2>Всё важное о тарифах — в одном месте</h2></div>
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

        <section className="guideSection" aria-labelledby="esim-guide-title">
          <div className="guideIntro">
            <span className="sectionKicker">Коротко об eSIM</span>
            <h2 id="esim-guide-title">Интернет в поездке начинается с подготовки</h2>
            <p>eSIM — это встроенный цифровой модуль SIM-карты. Совместимый смартфон может использовать мобильный тариф без физической SIM-карты.</p>
          </div>
          <div className="guideGrid">
            <article><span className="guideNumber">01</span><h3>Проверьте устройство</h3><p>Уточните поддержку eSIM для точной модели и региона покупки телефона. У разных версий одной модели возможности могут отличаться.</p></article>
            <article><span className="guideNumber">02</span><h3>Проверьте блокировку</h3><p>Для использования тарифа другого оператора устройство должно поддерживать нужные сети и не иметь ограничений оператора.</p></article>
            <article><span className="guideNumber">03</span><h3>Изучите покрытие</h3><p>Проверьте страну или регион действия, срок тарифа, объём данных и ограничения скорости в описании конкретного предложения.</p></article>
            <article><span className="guideNumber">04</span><h3>Подготовьтесь заранее</h3><p>Перед поездкой сохраните инструкции оператора и убедитесь, что у вас есть доступ к Wi-Fi для настройки eSIM.</p></article>
          </div>
          <p className="guideDisclaimer">Важно: совместимость, покрытие, активация и условия использования зависят от устройства и конкретного тарифа. Проверяйте сведения у производителя и поставщика.</p>
        </section>

        <section className="howSection" id="how">
          <div className="howIntro">
            <span className="sectionKicker">Навигация по сайту</span>
            <h2>Выберите направление и изучите условия</h2>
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

        <DeviceCompatibilityLauncher />

        <section className="faqSection" aria-labelledby="faq-title">
          <div className="faqHeading">
            <span className="sectionKicker">Ответы на вопросы</span>
            <h2 id="faq-title">Что важно знать об eSIM</h2>
            <p>Короткие ответы помогут подготовиться к поездке и разобраться в параметрах тарифов.</p>
          </div>
          <div className="faqList">
            <details>
              <summary>Что такое eSIM?</summary>
              <p>Это цифровой профиль мобильного оператора, который можно установить на совместимое устройство без физической SIM-карты.</p>
            </details>
            <details>
              <summary>Как проверить, поддерживает ли телефон eSIM?</summary>
              <p>Проверьте точную модель и регион устройства на сайте производителя или в настройках телефона. Поддержка может отличаться у разных версий одной модели.</p>
            </details>
            <details>
              <summary>На что смотреть при выборе тарифа?</summary>
              <p>Проверьте список стран и сетей, объём данных, срок действия, ограничения скорости и условия начала действия тарифа.</p>
            </details>
            <details>
              <summary>Можно ли уже заказать и оплатить eSIM на сайте?</summary>
              <p>Пока нет. Сайт находится в разработке: каталог доступен для ознакомления, оформление заказов и оплата отключены.</p>
            </details>
            <details>
              <summary>Когда активируется установленная eSIM?</summary>
              <p>Это зависит от условий конкретного тарифа и оператора. Перед установкой изучите инструкцию и правила активации поставщика.</p>
            </details>
          </div>
        </section>

        <section className="trustSection" id="trust">
          <div>
            <span className="sectionKicker">Мы на связи</span>
            <h2>Остались вопросы?</h2>
          </div>
          <p>Напишите нам по адресу support@esimmobile.ru. Обратите внимание: сайт пока работает в ознакомительном режиме, покупки недоступны.</p>
          <Link href="/contacts">Контакты проекта</Link>
        </section>
      </main>
      <Footer />
    </>
  );
}
