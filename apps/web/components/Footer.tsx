import Image from "next/image";
import Link from "next/link";
import headerStyles from "./header-ui.module.css";

export default function Footer() {
  return (
    <footer className="siteFooter">
      <div className="footerInner">
        <div className="footerBrand">
          <Link href="/" className="brand footerBrandLink" aria-label="eSIM Mobile — на главную">
            <Image src="/images/esim-mobile-mark.svg" alt="" width={48} height={48} className={headerStyles.brandMark} />
            <span className={headerStyles.brandName}>ESIM MOBILE</span>
          </Link>
          <p>Международные eSIM для путешествий и бизнеса. Интернет в 200+ странах.</p>
        </div>
        <nav className="footerColumn" aria-label="Продукты">
          <strong>Продукты</strong>
          <Link href="/catalog?scope=country">Страны</Link>
          <Link href="/catalog?scope=region">Региональные eSIM</Link>
          <Link href="/catalog?scope=all">Глобальная eSIM</Link>
          <Link href="/catalog">Популярные тарифы</Link>
        </nav>
        <nav className="footerColumn" aria-label="Информация">
          <strong>Информация</strong>
          <Link href="/faq">Как это работает</Link>
          <Link href="/how-to-install-esim">Установка eSIM</Link>
          <Link href="/compatible-devices-esim">Совместимые устройства</Link>
          <Link href="/faq">FAQ</Link>
        </nav>
        <nav className="footerColumn" aria-label="Компания">
          <strong>Компания</strong>
          <Link href="/">О нас</Link>
          <Link href="/contacts">Контакты</Link>
          <Link href="/contacts">Поддержка 24/7</Link>
        </nav>
        <nav className="footerColumn" aria-label="Юридическая информация">
          <strong>Юридическая информация</strong>
          <Link href="/privacy">Политика конфиденциальности</Link>
          <Link href="/terms">Условия использования</Link>
          <Link href="/terms">Политика возврата</Link>
        </nav>
      </div>
      <div className="footerBottom">© {new Date().getFullYear()} eSIM Mobile</div>
    </footer>
  );
}
