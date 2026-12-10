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
          <strong>Сервис</strong>
          <Link href="/catalog">Каталог eSIM</Link>
          <Link href="/compatible-devices-esim">Совместимость устройств</Link>
          <Link href="/how-to-install-esim">Как установить eSIM</Link>
          <Link href="/faq">Частые вопросы</Link>
          <Link href="/#how">Как выбрать тариф</Link>
          <Link href="/account">Личный кабинет</Link>
        </div>
        <div className="footerColumn">
          <strong>Информация</strong>
          <Link href="/terms">Пользовательское соглашение</Link>
          <Link href="/privacy">Политика конфиденциальности</Link>
          <Link href="/delete-account">Удаление аккаунта</Link>
          <Link href="/contacts">Контакты</Link>
        </div>
        <div className="footerColumn">
          <strong>Связаться с нами</strong>
          <a href="mailto:support@esimmobile.ru">support@esimmobile.ru</a>
          <span>Почта для связи: support@esimmobile.ru</span>
        </div>
      </div>
      <div className="footerBottom">© {new Date().getFullYear()} eSIM Mobile</div>
    </footer>
  );
}
