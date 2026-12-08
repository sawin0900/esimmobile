import Link from "next/link";

export default function Footer() {
  return (
    <footer className="siteFooter">
      <div className="footerInner">
        <div className="footerBrand">
          <Link href="/" className="brand brandFooter">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="footerLogo" src="/logo-esim-mobile.svg" alt="eSIM Mobile" />
          </Link>
          <p>Черновой каталог eSIM для поездок.</p>
        </div>
        <div className="footerColumn">
          <strong>Сервис</strong>
          <Link href="/catalog">Каталог eSIM</Link>
          <Link href="/#how">Как это работает</Link>
          <Link href="/account">Личный кабинет</Link>
        </div>
        <div className="footerColumn">
          <strong>Помощь</strong>
          <Link href="/contacts">Контакты проекта</Link>
          <Link href="/terms">Пользовательское соглашение</Link>
          <Link href="/privacy">Политика конфиденциальности</Link>
        </div>
        <div className="footerColumn">
          <strong>Контакт проекта</strong>
          <a href="mailto:support@esimmobile.ru">support@esimmobile.ru</a>
          <span>Адрес требует подтверждения перед запуском</span>
        </div>
      </div>
      <div className="footerBottom">© {new Date().getFullYear()} eSIM Mobile</div>
    </footer>
  );
}
