import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CircleHelp,
  Globe2,
  Headphones,
  Layers3,
  MapPin,
  QrCode,
  Search,
  ShieldCheck,
  Smartphone,
  Wifi,
  Zap,
} from "lucide-react";
import CountryFlag from "@/components/CountryFlag";
import type { Product } from "@/components/CatalogClient";
import { countryInfo, daysWord, formatPrice, isUnlimited, trafficLabel } from "@/lib/countries";
import { getRegionalCoverage } from "@/lib/catalog-country.mjs";
import { HOME_DESTINATIONS } from "@/lib/home-destinations.mjs";
import type { Destination } from "@/components/DestinationCarousel";
import styles from "@/app/home-ui.module.css";

type HomeExperienceProps = {
  destinations: Destination[];
  products: Product[];
};

const quickDestinationCodes = ["TR", "US", "TH", "JP", "AE"];
const benefits = [
  { icon: Globe2, title: "200+ направлений", text: "Связь по всему миру" },
  { icon: Zap, title: "Быстрое подключение", text: "Установите eSIM онлайн" },
  { icon: ShieldCheck, title: "Без роуминга", text: "Выбирайте свой тариф" },
  { icon: Headphones, title: "Поддержка", text: "Поможем разобраться" },
];
const steps = [
  { icon: MapPin, title: "Выберите направление", text: "Найдите страну или регион" },
  { icon: Layers3, title: "Подберите тариф", text: "Сравните доступные условия" },
  { icon: QrCode, title: "Получите QR-код", text: "После запуска оформления" },
  { icon: Smartphone, title: "Подключите eSIM", text: "Следуйте инструкции" },
];

export default function HomeExperience({ destinations, products }: HomeExperienceProps) {
  const featuredDestinations = destinations.length ? destinations : HOME_DESTINATIONS;
  const quickDestinations = quickDestinationCodes
    .map((code) => featuredDestinations.find((destination) => destination.code === code))
    .filter((destination): destination is Destination => Boolean(destination));
  const featuredProducts = products.slice(0, 5);

  return (
    <div className={styles.homePage}>
      <main className={styles.main}>
        <section className={styles.hero} aria-labelledby="home-hero-title">
          <Image className={styles.heroPhoto} src="/images/home-hero-facing.png" alt="Путешественница в соломенной шляпе улыбается, глядя на камеру, и держит смартфон у моря" fill priority sizes="(max-width: 760px) 100vw, 68vw" />
          <div className={styles.heroContent}>
            <h1 id="home-hero-title">Оставайтесь на связи.<br />Где бы вы <span>ни были.</span></h1>
            <p>Интернет в поездках без физической SIM-карты и неприятных сюрпризов с роумингом.</p>
            <form className={styles.search} action="/catalog" method="get" role="search">
              <Search size={20} aria-hidden="true" />
              <label className={styles.searchLabel} htmlFor="destination-search">Найдите страну или регион</label>
              <input id="destination-search" type="search" name="q" placeholder="Найдите страну или регион..." />
              <button type="submit">Найти eSIM <ArrowRight size={16} aria-hidden="true" /></button>
            </form>
            {quickDestinations.length > 0 && <div className={styles.quickLinks} aria-label="Популярные направления"><span>Популярные направления:</span>{quickDestinations.map((destination) => <Link key={destination.code} href={`/catalog?country=${encodeURIComponent(destination.code)}`}><CountryFlag code={destination.code} size={18} />{destination.name}</Link>)}</div>}
          </div>
          <div className={styles.signalBadge}><span><Wifi size={24} aria-hidden="true" /></span><div><strong>eSIM</strong><small>Интернет в поездке</small></div></div>
        </section>

        <section className={styles.valueStrip} aria-label="Преимущества eSIM Mobile">
          {benefits.map(({ icon: Icon, title, text }) => <div className={styles.valueItem} key={title}><Icon size={29} aria-hidden="true" /><span><strong>{title}</strong><small>{text}</small></span></div>)}
        </section>

        <section className={styles.section} id="destinations" aria-labelledby="destinations-title">
          <div className={styles.headingRow}><div><h2 id="destinations-title">Популярные направления</h2><p>Выберите страну для следующей поездки</p></div><Link className={styles.textLink} href="/catalog">Все страны <ArrowRight size={17} aria-hidden="true" /></Link></div>
          {featuredDestinations.length ? <div className={styles.destinationGrid}>{featuredDestinations.map((destination) => <Link className={styles.destinationCard} key={destination.code} href={`/catalog?country=${encodeURIComponent(destination.code)}`}><span className={styles.destinationPhoto}><Image src={destination.image} alt={`${destination.name} — популярное направление`} fill sizes="(max-width: 640px) 46vw, (max-width: 1050px) 24vw, 16vw" /></span><span className={styles.destinationLabel}><CountryFlag code={destination.code} size={21} /><strong>{destination.name}</strong></span></Link>)}</div> : <div className={styles.emptyCatalog}><MapPin size={20} aria-hidden="true" /><p>Направления появятся, когда каталог будет доступен.</p><Link href="/catalog">Открыть каталог <ArrowRight size={15} /></Link></div>}
        </section>

        <section className={styles.section} id="plans" aria-labelledby="plans-title">
          <div className={styles.headingRow}><div><h2 id="plans-title">Популярные тарифы eSIM</h2><p>Сравните реальные предложения из каталога</p></div><Link className={styles.textLink} href="/catalog">Все тарифы <ArrowRight size={17} aria-hidden="true" /></Link></div>
          <p className={styles.draftNotice}><CircleHelp size={15} aria-hidden="true" /> Заказы и оплата пока недоступны — сейчас можно изучить каталог.</p>
          {featuredProducts.length ? <div className={styles.planGrid}>{featuredProducts.map((product) => {
            const code = product.attributes.country_code;
            const place = getRegionalCoverage(code, product.name)?.name || countryInfo(code).name;
            const days = Number(product.attributes.package_period_days);
            return <article className={styles.planCard} key={product.id}><div className={styles.planTop}><CountryFlag code={code} size={29} /><div><strong>{place}</strong><small>{product.name}</small></div></div><div className={styles.price}>от <strong>{formatPrice(product.price)} ₽</strong></div><div className={styles.planSpecs}><span><Wifi size={14} aria-hidden="true" />{trafficLabel(product.attributes) || (isUnlimited(product.attributes) ? "Безлимитный интернет" : "По условиям тарифа")}</span><span><Check size={14} aria-hidden="true" />{days} {daysWord(days)}</span></div><Link className={styles.planLink} href={`/catalog/${encodeURIComponent(product.id)}`}>Подробнее <ArrowRight size={15} aria-hidden="true" /></Link></article>;
          })}</div> : <div className={styles.emptyCatalog}><Wifi size={20} aria-hidden="true" /><p>Актуальные тарифы появятся после загрузки каталога.</p><Link href="/catalog">Открыть каталог <ArrowRight size={15} /></Link></div>}
        </section>

        <section className={styles.howSection} id="how" aria-labelledby="how-title"><div className={styles.headingRow}><div><h2 id="how-title">Как это работает</h2><p>Всё необходимое для связи в поездке — в несколько шагов</p></div><Link className={styles.textLink} href="/how-to-install-esim">Инструкция <ArrowRight size={17} aria-hidden="true" /></Link></div><div className={styles.stepsGrid}>{steps.map(({ icon: Icon, title, text }, index) => <article className={styles.step} key={title}><span className={styles.stepIcon}><Icon size={25} aria-hidden="true" /></span><div><strong>{index + 1}. {title}</strong><small>{text}</small></div>{index < steps.length - 1 && <ArrowRight className={styles.stepArrow} size={18} aria-hidden="true" />}</article>)}</div><Link className={styles.compatibilityLink} href="/compatible-devices-esim"><Smartphone size={17} aria-hidden="true" /><span><strong>Подойдёт ли ваше устройство?</strong><small>Найдите модель в списке и проверьте особенности её версии перед покупкой.</small></span><ArrowRight size={16} aria-hidden="true" /></Link></section>
      </main>
      <footer className={styles.footer}><Link href="/" className={styles.footerBrand}><span><Wifi size={19} /></span>ESIM MOBILE</Link><div><Link href="/catalog">Направления</Link><Link href="/faq">Частые вопросы</Link><Link href="/contacts">Поддержка</Link><Link href="/privacy">Конфиденциальность</Link><Link href="/terms">Условия</Link></div><small>© {new Date().getFullYear()} eSIM Mobile · Ознакомительный каталог</small></footer>
    </div>
  );
}
