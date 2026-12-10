import Link from "next/link";

export default function Footer() {
  return (
    <footer className="siteFooter">
      <div className="footerInner">
        <div className="footerBrand">
          <Link href="/" className="brand brandFooter">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="footerLogo" src="/logo-esim-mobile.webp" alt="eSIM Mobile" width={600} height={338} />
          </Link>
          <p>Каталог туристических eSIM. Сейчас доступен только для ознакомления.</p>
        </div>
        <div className="footerColumn">
          <strong>Навигация</strong>
          <Link href="/catalog">Каталог eSIM</Link>
          <Link href="/compatible-devices-esim">Совместимость устройств</Link>
          <Link href="/how-to-install-esim">Как установить eSIM</Link>
          <Link href="/account">Личный кабинет</Link>
        </div>
        <div className="footerColumn">
          <strong>Помощь</strong>
          <Link href="/faq">Частые вопросы</Link>
          <Link href="/contacts">Контакты</Link>
          <Link href="/terms">Документы</Link>
          <Link href="/privacy">Конфиденциальность</Link>
          <Link href="/delete-account">Удаление аккаунта</Link>
        </div>
        <div className="footerColumn">
          <strong>Контакты</strong>
          <a href="mailto:support@esimmobile.ru">support@esimmobile.ru</a>
          <span>Покупки пока недоступны</span>
        </div>
      </div>
      <div className="footerBottom">© {new Date().getFullYear()} eSIM Mobile · Сайт в разработке</div>
    </footer>
  );
}
