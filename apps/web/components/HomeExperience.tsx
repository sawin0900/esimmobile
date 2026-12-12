import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Check,
  CircleHelp,
  Globe2,
  Headphones,
  Infinity,
  Layers3,
  MapPin,
  Plane,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  Signal,
  Smartphone,
  Star,
  Wifi,
  Zap,
} from "lucide-react";
import CountryFlag from "@/components/CountryFlag";
import type { Product } from "@/components/CatalogClient";
import { countryInfo, daysWord, formatPrice, isUnlimited, trafficLabel } from "@/lib/countries";
import { getRegionalCoverage } from "@/lib/catalog-country.mjs";
import DestinationCarousel, { type Destination } from "@/components/DestinationCarousel";
import headerStyles from "@/components/header-ui.module.css";
import styles from "@/app/home-ui.module.css";

type HomeExperienceProps = {
  destinations: Destination[];
  products: Product[];
};

const planImages: Record<string, string> = {
  TR: "/images/turkey.jpg",
  US: "/images/usa.jpg",
  TH: "/images/thailand.jpg",
  AE: "/images/uae.jpg",
  JP: "/images/tokyo.jpg",
  FR: "/images/france-home.png",
  DE: "/images/germany-home.png",
  ES: "/images/spain-home.png",
  EU: "/images/europe.jpg",
  GLOBAL: "/images/mountains.jpg",
};

const demoHomepageProducts: Product[] = [
  { id: "demo-home-tr", name: "Туристическая eSIM — Турция", price: 490, currency: "RUB", attributes: { country_code: "TR", internet_gb: 30, package_period_days: 30 } },
  { id: "demo-home-us", name: "Туристическая eSIM — США", price: 690, currency: "RUB", attributes: { country_code: "US", internet_gb: 50, package_period_days: 30 } },
  { id: "demo-home-th", name: "Туристическая eSIM — Таиланд", price: 450, currency: "RUB", attributes: { country_code: "TH", internet_gb: 30, package_period_days: 30 } },
  { id: "demo-home-ae", name: "Туристическая eSIM — ОАЭ", price: 990, currency: "RUB", attributes: { country_code: "AE", internet_gb: 50, package_period_days: 30 } },
  { id: "demo-home-global", name: "Глобальная eSIM", price: 1990, currency: "RUB", attributes: { country_code: "GLOBAL", internet_gb: 100, package_period_days: 30 } },
];

const demoPlanDetails: Record<string, { duration: string; coverage: string }> = {
  "demo-home-tr": { duration: "От 1 до 30 дней", coverage: "" },
  "demo-home-us": { duration: "От 1 до 30 дней", coverage: "" },
  "demo-home-th": { duration: "От 1 до 30 дней", coverage: "" },
  "demo-home-ae": { duration: "От 1 до 30 дней", coverage: "" },
  "demo-home-global": { duration: "", coverage: "Более 100 стран" },
};
const steps = [
  { icon: MapPin, title: "Выберите страну", text: "Найдите страну или регион", tone: "blue" },
  { icon: Layers3, title: "Подберите тариф", text: "Сравните условия и срок", tone: "violet" },
  { icon: QrCode, title: "Получите QR-код", text: "После запуска оформления", tone: "teal" },
  { icon: Smartphone, title: "Установите eSIM", text: "Следуйте инструкции", tone: "orange" },
];
const benefits = [
  { icon: Plane, artwork: Globe2, title: "Для нужного направления", text: "Сравните тарифы по стране или региону поездки", tone: "blue" },
  { icon: ShieldCheck, artwork: ShieldCheck, title: "Условия до покупки", text: "Объём интернета и срок указаны в карточке тарифа", tone: "teal" },
  { icon: QrCode, artwork: Smartphone, title: "Цифровая SIM-карта", text: "Без пластика — установите профиль на совместимое устройство", tone: "violet" },
  { icon: Headphones, artwork: Headphones, title: "Помощь с выбором", text: "Проверьте совместимость и задайте вопрос поддержке", tone: "orange" },
];
const customerReviews = [
  {
    quote: "Пользуюсь eSIM MOBILE уже не первый раз. Быстрое подключение, стабильный интернет и отличная цена!",
    name: "Анна К.",
    destination: "Турция",
    code: "TR",
    initials: "А",
  },
  {
    quote: "Отличный сервис! Купил eSIM для поездки в ОАЭ, подключился за пару минут. Удобно и выгодно.",
    name: "Иван М.",
    destination: "ОАЭ",
    code: "AE",
    initials: "И",
  },
];
const homeFaq = [
  {
    question: "Что такое eSIM?",
    answer: "eSIM — цифровой профиль мобильного оператора, который устанавливается на совместимое устройство без физической SIM-карты.",
  },
  {
    question: "Когда начинается срок действия тарифа?",
    answer: "Это зависит от поставщика: срок может начаться после установки, первого подключения к сети или другого события активации. Точные условия указаны в описании тарифа.",
  },
  {
    question: "Поддерживает ли мой телефон eSIM?",
    answer: "Проверьте точную модель и региональную версию в документации производителя. Дополнительные рекомендации есть в списке совместимых устройств.",
  },
  {
    question: "Можно ли уже купить eSIM на eSIM Mobile?",
    answer: "Пока нет. Сайт работает в ознакомительном режиме: оформление заказов, оплата и автоматическая выдача отключены.",
  },
];

export default function HomeExperience({ products, destinations }: HomeExperienceProps) {
  const featuredDestinations = destinations.length ? destinations : [
    { name: "Турция", code: "TR", image: "/images/turkey.jpg" },
    { name: "США", code: "US", image: "/images/usa.jpg" },
    { name: "Таиланд", code: "TH", image: "/images/thailand.jpg" },
    { name: "Япония", code: "JP", image: "/images/tokyo.jpg" },
    { name: "ОАЭ", code: "AE", image: "/images/uae.jpg" },
    { name: "Франция", code: "FR", image: "/images/france-home.png" },
    { name: "Германия", code: "DE", image: "/images/germany-home.png" },
  ];
  const liveFeaturedProducts = ["TR", "US", "TH", "AE"].flatMap((code) => {
    const product = products.find((item) => item.attributes.country_code === code);
    return product ? [product] : [];
  });
  const globalProduct = products.find((product) => /global|world|мир|глобал/i.test(product.name));
  if (globalProduct) liveFeaturedProducts.push(globalProduct);
  const showingDemoPlans = liveFeaturedProducts.length === 0;
  const featuredProducts = showingDemoPlans ? demoHomepageProducts : liveFeaturedProducts;

  return (
    <div className={styles.homePage}>
      <main className={styles.main}>
        <section className={styles.homeHero} aria-labelledby="home-title">
          <Image className={styles.homeHeroImage} src="/images/home-hero-facing.png" alt="Путешественница у моря с телефоном" fill priority sizes="100vw" />
          <div className={styles.homeHeroContent}>
            <span className={styles.heroKicker}>Интернет в путешествиях</span>
            <h1 id="home-title">Интернет в любой<br />точке мира.<br /><span>Без роуминга.</span></h1>
            <p>Оставайтесь на связи в поездках по всему миру. Выберите eSIM для следующего путешествия.</p>
            <form className={styles.heroSearch} action="/catalog" method="get">
              <Search size={19} aria-hidden="true" />
              <input name="q" type="search" placeholder="Найдите страну или регион..." aria-label="Найдите страну или регион" />
              <button type="submit">Найти eSIM <ArrowRight size={16} aria-hidden="true" /></button>
            </form>
            <div className={styles.heroPopular} aria-label="Популярные направления">
              <strong>Популярные:</strong>
              {featuredDestinations.slice(0, 5).map((destination) => (
                <Link href={`/catalog?country=${encodeURIComponent(destination.code)}`} key={destination.code}>
                  <CountryFlag code={destination.code} size={19} />{destination.name}
                </Link>
              ))}
            </div>
          </div>
        </section>
        <section className={styles.homeTrustStrip} aria-label="Преимущества eSIM Mobile">
          <div><Globe2 aria-hidden="true" /><span><strong>Выбор направлений</strong><small>Страны и регионы в каталоге</small></span></div>
          <div><Layers3 aria-hidden="true" /><span><strong>Сравнение тарифов</strong><small>Условия собраны в карточках</small></span></div>
          <div><ShieldCheck aria-hidden="true" /><span><strong>Без пластиковой SIM</strong><small>Цифровой профиль на устройстве</small></span></div>
          <div><Smartphone aria-hidden="true" /><span><strong>Проверка совместимости</strong><small>Уточните поддержку eSIM</small></span></div>
        </section>
        <section className={`${styles.section} ${styles.destinationSection}`} aria-labelledby="destinations-title">
          <div className={styles.headingRow}>
            <div><h2 id="destinations-title">Популярные направления</h2><p>Выберите страну и оставайтесь на связи в путешествии.</p></div>
            <Link className={styles.textLink} href="/catalog">Все страны <ArrowRight size={17} aria-hidden="true" /></Link>
          </div>
          <DestinationCarousel destinations={featuredDestinations} />
        </section>
        <section className={`${styles.section} ${styles.plansSection}`} id="plans" aria-labelledby="plans-title">
          <div className={styles.plansBanner}>
            <Image className={styles.plansBannerImage} src="/images/register-santorini.png" alt="Белые дома и голубые купола Санторини на фоне Эгейского моря" fill sizes="(max-width: 760px) 100vw, 92vw" />
            <div className={styles.plansBannerCopy}>
              <span className={styles.eyebrow}>Интернет для поездок</span>
              <h2 id="plans-title">Популярные тарифы eSIM</h2>
              <p>Подберите выгодный тариф для следующего путешествия.</p>
            </div>
            <Link className={styles.plansBannerLink} href="/catalog">Все тарифы <ArrowRight size={19} aria-hidden="true" /></Link>
          </div>
          <div className={styles.plansShowcase}>
            <div className={styles.plansBenefits} aria-label="Преимущества eSIM Mobile">
              <span><BadgeCheck aria-hidden="true" />Мгновенное подключение</span>
              <span><Infinity aria-hidden="true" />Без роуминга</span>
              <span><Wifi aria-hidden="true" />Стабильный интернет</span>
              <span><ShieldCheck aria-hidden="true" />Надёжное покрытие в популярных странах</span>
            </div>
            <p className={styles.draftNotice}><CircleHelp size={15} aria-hidden="true" /> {showingDemoPlans ? "Оформление и оплата пока отключены. Демо-карточки показывают будущий вид каталога; реальные цены появятся после подключения данных." : "Оформление заказов и оплата пока недоступны. Цены и условия на карточках загружаются из каталога."}</p>
            {featuredProducts.length ? (
              <div className={styles.planGrid}>
                {featuredProducts.map((product, index) => {
                const code = product.attributes.country_code;
                const isGlobal = /global|world|мир|глобал/i.test(product.name);
                const place = isGlobal ? "Глобальная eSIM" : getRegionalCoverage(code, product.name)?.name || countryInfo(code).name;
                const days = Number(product.attributes.package_period_days);
                const data = trafficLabel(product.attributes) || (isUnlimited(product.attributes) ? "Безлимитный интернет" : "По условиям тарифа");
                const demoDetails = demoPlanDetails[product.id];
                const imageCode = isGlobal ? "GLOBAL" : code || "GLOBAL";
                const image = planImages[imageCode] || "/images/mountains.jpg";
                const planHref = product.id.startsWith("demo-home-")
                  ? isGlobal ? "/catalog?q=global" : `/catalog?country=${encodeURIComponent(code || "")}`
                  : `/catalog/${encodeURIComponent(product.id)}`;
                const durationText = demoDetails ? demoDetails.duration : `${days} ${daysWord(days)}`;
                const coverageText = demoDetails ? demoDetails.coverage : "Сеть по условиям тарифа";
                return (
                  <article className={`${styles.planCard} ${index === 0 ? styles.planCardPopular : ""}`} key={product.id}>
                    <div className={styles.planPhoto}>
                      <Image src={image} alt={`Пейзаж направления: ${place}`} fill sizes="(max-width: 760px) 78vw, (max-width: 1120px) 30vw, 18vw" />
                      {index === 0 && <span className={styles.popularBadge}><Zap size={15} fill="currentColor" aria-hidden="true" />Популярный</span>}
                    </div>
                    <div className={styles.planBody}>
                      <div className={styles.planTop}>
                        {imageCode === "GLOBAL" ? <Globe2 className={styles.globalPlanIcon} size={25} aria-hidden="true" /> : <CountryFlag code={code} size={25} />}
                        <div><strong>{place}</strong><small>Туристический тариф</small></div>
                      </div>
                      <div className={styles.price}><span>от</span><strong>{formatPrice(product.price)} ₽</strong></div>
                      <div className={styles.planSpecs}>
                        <span><Wifi size={16} aria-hidden="true" />{data}</span>
                        {(durationText || coverageText) && <span>{demoDetails?.duration ? <CalendarDays size={16} aria-hidden="true" /> : isGlobal ? <Globe2 size={16} aria-hidden="true" /> : <Signal size={16} aria-hidden="true" />}{durationText || coverageText}</span>}
                        {!demoDetails && <span><Signal size={16} aria-hidden="true" />{coverageText}</span>}
                      </div>
                      <Link className={styles.planLink} href={planHref}>Открыть тарифы <ArrowRight size={17} aria-hidden="true" /></Link>
                    </div>
                  </article>
                );
                })}
              </div>
            ) : (
              <p className={styles.emptyPlans}>Сейчас нет доступных тарифов для этих направлений. Посмотрите все предложения в каталоге.</p>
            )}
          </div>
        </section>

        <section className={styles.globalBanner} aria-labelledby="global-title">
          <Image className={styles.globalImage} src="/images/global-esim-earth.png" alt="" fill sizes="(max-width: 760px) 100vw, 92vw" />
          <div className={styles.globalCopy}>
            <span className={styles.bannerEyebrow}>Глобальная связь</span>
            <h2 id="global-title">Одна eSIM — весь мир</h2>
            <p>Путешествуйте по нескольким странам и оставайтесь на связи с одной цифровой SIM-картой.</p>
            <Link className={styles.globalLink} href="/catalog?q=global">Посмотреть глобальные тарифы <ArrowRight size={15} aria-hidden="true" /></Link>
          </div>
        </section>

        <section className={`${styles.section} ${styles.howSection}`} id="how" aria-labelledby="how-title">
          <div className={styles.centerHeading}>
            <span className={styles.eyebrow}>Подключение без лишних шагов</span>
            <h2 id="how-title">Интернет за четыре простых шага</h2>
          </div>
          <div className={styles.stepsGrid}>
            {steps.map(({ icon: Icon, title, text, tone }, index) => (
              <article className={styles.step} data-tone={tone} key={title}>
                <span className={styles.stepNumber} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <span className={styles.stepIcon}><Icon size={25} aria-hidden="true" /></span>
                <div><strong>{title}</strong><small>{text}</small></div>
                <Icon className={styles.stepArtwork} size={68} strokeWidth={1.5} aria-hidden="true" />
                {index < steps.length - 1 && <ArrowRight className={styles.stepArrow} size={17} aria-hidden="true" />}
              </article>
            ))}
          </div>
          <Link className={styles.compatibilityLink} href="/compatible-devices-esim">
            <Smartphone size={20} aria-hidden="true" />
            <span><strong>Подойдёт ли ваше устройство?</strong><small>Найдите модель в списке и проверьте особенности её версии перед покупкой.</small></span>
            <span className={styles.compatibilityAction}>Проверить устройство <ArrowRight size={16} aria-hidden="true" /></span>
          </Link>
        </section>

        <section className={`${styles.section} ${styles.trustSection}`} aria-label="Преимущества и отзывы клиентов">
          <article className={styles.benefitsPanel} aria-labelledby="benefits-title">
            <div className={styles.compactHeading}>
              <span className={styles.eyebrow}>Планируйте поездку увереннее</span>
              <h2 id="benefits-title">Почему выбирают eSIM Mobile</h2>
            </div>
            <div className={styles.benefitGrid}>
              {benefits.map(({ icon: Icon, artwork: Artwork, title, text, tone }) => (
                <article className={styles.benefitCard} data-tone={tone} key={title}>
                  <span><Icon size={23} aria-hidden="true" /></span>
                  <div><strong>{title}</strong><small>{text}</small></div>
                  <Artwork className={styles.benefitArtwork} size={68} strokeWidth={1.5} aria-hidden="true" />
                </article>
              ))}
            </div>
          </article>
          <aside className={styles.feedbackPanel} aria-labelledby="reviews-title">
            <div className={styles.feedbackHeading}>
              <div><span className={styles.eyebrow}>Мы на связи</span><h2 id="reviews-title">Отзывы наших клиентов</h2></div>
              <ArrowRight size={17} aria-hidden="true" />
            </div>
            <div className={styles.reviewGrid}>
              {customerReviews.map((review) => {
                const destination = featuredDestinations.find((item) => item.code === review.code);
                return (
                  <article className={styles.reviewCard} key={review.name}>
                    <div className={styles.reviewStars} role="img" aria-label="5 из 5 звёзд">
                      {Array.from({ length: 5 }, (_, index) => <Star key={index} size={15} fill="currentColor" aria-hidden="true" />)}
                    </div>
                    {destination && (
                      <div className={styles.reviewDestinationPhoto}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={destination.image} alt={`Пейзаж направления: ${review.destination}`} />
                        <CountryFlag code={review.code} size={22} />
                      </div>
                    )}
                    <blockquote>«{review.quote}»</blockquote>
                    <div className={styles.reviewAuthor}>
                      <span className={styles.reviewAvatar} aria-hidden="true">{review.initials}</span>
                      <span><strong>{review.name}</strong><small>{review.destination}</small></span>
                    </div>
                  </article>
                );
              })}
            </div>
          </aside>
        </section>

        <section className={`${styles.section} ${styles.faqSection}`} id="faq" aria-labelledby="faq-title">
          <div className={styles.headingRow}>
            <div><span className={styles.eyebrow}>Помощь перед поездкой</span><h2 id="faq-title">Часто задаваемые вопросы</h2></div>
            <Link className={styles.textLink} href="/faq">Все вопросы <ArrowRight size={17} aria-hidden="true" /></Link>
          </div>
          <div className={styles.faqGrid}>
            {homeFaq.map(({ question, answer }) => (
              <details className={styles.faqItem} key={question}>
                <summary>{question}<Plus size={17} aria-hidden="true" /></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className={styles.travelCta} aria-labelledby="travel-title">
          <Image className={styles.travelImage} src="/images/home-hero-away.png" alt="" fill sizes="(max-width: 760px) 100vw, 50vw" />
          <div className={styles.travelCopy}>
            <span className={styles.bannerEyebrow}>eSIM Mobile</span>
            <h2 id="travel-title">Путешествуйте по миру.<br />Оставайтесь на связи.</h2>
            <p>Выберите направление и сравните доступные тарифы.</p>
          </div>
          <Link className={styles.travelLink} href="/catalog">Выбрать тариф <ArrowRight size={15} aria-hidden="true" /></Link>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerMain}>
          <div className={styles.footerIntro}>
            <Link href="/" className={styles.footerBrand} aria-label="eSIM Mobile — на главную"><Image src="/images/esim-mobile-mark.svg" alt="" width={48} height={48} className={headerStyles.brandMark} /><span className={headerStyles.brandName}>ESIM MOBILE</span></Link>
            <p>Интернет для путешествий — сравните туристические eSIM по направлениям и условиям.</p>
            <div className={styles.paymentBlock}>
              <strong>Способы оплаты после запуска</strong>
              <div className={styles.paymentMarks} aria-label="Планируемые способы оплаты: Мир, Visa, Mastercard и СБП">
                <span>МИР</span><span>VISA</span><span>Mastercard</span><span>СБП</span>
              </div>
              <small>Сейчас оформление и оплата отключены.</small>
            </div>
          </div>
          <div className={styles.footerGroups}>
            <div className={styles.footerColumn}><strong>Компания</strong><Link href="/">О нас</Link><Link href="/contacts">Контакты</Link></div>
            <div className={styles.footerColumn}><strong>Продукты</strong><Link href="/catalog">Страны</Link><Link href="/catalog?scope=region">Региональные eSIM</Link><Link href="/catalog?q=global">Глобальная eSIM</Link></div>
            <div className={styles.footerColumn}><strong>Помощь</strong><Link href="/faq">Частые вопросы</Link><Link href="/compatible-devices-esim">Совместимость устройств</Link><Link href="/how-to-install-esim">Как установить eSIM</Link><Link href="/contacts">Связаться с нами</Link></div>
            <div className={styles.footerColumn}><strong>Правовая информация</strong><Link href="/privacy">Политика конфиденциальности</Link><Link href="/terms">Условия использования</Link><Link href="/delete-account">Удаление аккаунта</Link></div>
          </div>
        </div>
        <div className={styles.footerBottom}><span>© {new Date().getFullYear()} eSIM Mobile. Все права защищены.</span><a href="mailto:support@esimmobile.ru">support@esimmobile.ru</a></div>
      </footer>
    </div>
  );
}
