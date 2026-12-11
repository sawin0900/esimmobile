import Link from "next/link";
import { ArrowRight, BadgeCheck, Box, CircleHelp, CreditCard, Heart, House, Package, ShieldCheck, Smartphone, UserRound, Wallet, Wifi } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import styles from "../account-ui.module.css";

const demoUser = { name: "Александр Петров", email: "alex@example.com" };
const demoEsims = [
  { country: "Турция", data: "10 ГБ · 30 дней", ending: "4821", image: styles.thumb1 },
  { country: "США", data: "5 ГБ · 15 дней", ending: "7390", image: styles.thumb2 },
];
const demoOrders = [
  { country: "Турция · 10 ГБ", date: "12 декабря 2026", amount: "890 ₽" },
  { country: "США · 5 ГБ", date: "4 декабря 2026", amount: "1 290 ₽" },
];

export default function AccountDemoPage() {
  return <>
    <Header variant="home" />
    <main className={styles.accountShell}>
      <aside className={styles.sidebar} aria-label="Разделы демонстрационного кабинета">
        <div className={styles.userMini}><span className={styles.avatarSmall}><UserRound aria-hidden="true" /></span><span><strong>{demoUser.name}</strong><small>{demoUser.email}</small></span></div>
        <nav className={styles.sideNav}>
          <a href="#overview" className={`${styles.navItem} ${styles.navActive}`}><House aria-hidden="true" /><span>Обзор</span></a>
          <a href="#esim" className={styles.navItem}><Smartphone aria-hidden="true" /><span>Мои eSIM</span></a>
          <a href="#orders" className={styles.navItem}><Package aria-hidden="true" /><span>Заказы</span></a>
          <a href="#favorites" className={styles.navItem}><Heart aria-hidden="true" /><span>Избранное</span></a>
          <a href="#wallet" className={styles.navItem}><Wallet aria-hidden="true" /><span>Баланс и бонусы</span></a>
          <Link href="/login" className={styles.navItem}><UserRound aria-hidden="true" /><span>Войти в свой аккаунт</span></Link>
        </nav>
      </aside>

      <section className={styles.content} id="overview">
        <div className={styles.pageHeading}><div><h1>Демо личного кабинета</h1><p>Предварительный просмотр интерфейса eSIM Mobile</p></div></div>
        <div role="note" className={styles.demoNotice}><ShieldCheck aria-hidden="true" /><p><strong>Демонстрационный режим.</strong> Здесь показаны вымышленные данные — это не реальный аккаунт, заказы или профили eSIM. Действия отключены.</p></div>
        <div className={styles.dashboard}>
          <div className={styles.primaryColumn}>
            <section className={styles.welcome}>
              <div className={styles.welcomeCopy}><h2>Добро пожаловать, Александр!</h2><p>Ваши поездки и eSIM собраны в одном месте. Выберите тариф для следующего путешествия.</p></div>
              <div className={styles.welcomeArtwork} aria-hidden="true" />
            </section>
            <div className={styles.stats}>
              <article className={styles.stat}><span className={styles.statIcon}><Smartphone /></span><span><small>Мои eSIM</small><strong>2</strong></span><span className={styles.statHint}>активные</span></article>
              <article className={styles.stat}><span className={styles.statIcon}><Package /></span><span><small>Всего заказов</small><strong>2</strong></span></article>
              <article className={styles.stat}><span className={styles.statIcon}><Heart /></span><span><small>Избранное</small><strong>3</strong></span></article>
            </div>
            <section className={styles.cardPanel} id="esim">
              <div className={styles.panelHeading}><h2>Мои eSIM</h2><span className={styles.demoCaption}>пример</span></div>
              <div className={styles.esimList}>{demoEsims.map((esim) => <article className={styles.esimRow} key={esim.ending}><span className={`${styles.countryThumb} ${esim.image}`} aria-hidden="true"><Wifi /></span><div className={styles.esimInfo}><strong>{esim.country} · {esim.data}</strong><small>ICCID ···· {esim.ending}</small></div><span className={styles.statusPill}><i /> Активна</span></article>)}</div>
            </section>
            <section className={styles.quickSection}><h2>Быстрые действия</h2><div className={styles.quickActions}><span className={styles.quickPrimary}><Wifi /> Купить eSIM</span><span className={styles.quickAction}><CreditCard /> Посмотреть тарифы</span><span className={styles.quickAction}><Heart /> Избранное</span><span className={styles.quickAction}><CircleHelp /> Справка и FAQ</span></div></section>
            <section className={styles.cardPanel} id="orders"><div className={styles.panelHeading}><h2>Последние заказы</h2><span className={styles.demoCaption}>пример</span></div><div className={styles.orderList}>{demoOrders.map((order) => <article key={order.country} className={styles.orderRow}><span className={styles.orderIcon}><Box /></span><span className={styles.orderDetails}><strong>{order.country}</strong><small>{order.date} · Выполнен</small></span><strong className={styles.orderTotal}>{order.amount}</strong></article>)}</div></section>
          </div>
          <aside className={styles.rightColumn}>
            <section className={styles.profileCard}><div className={styles.panelHeading}><h2>Мой профиль</h2><span className={styles.demoCaption}>пример</span></div><div className={styles.profileSummary}><span className={styles.profileAvatar}><UserRound /></span><div><strong>{demoUser.name}</strong><small>{demoUser.email}</small><span className={styles.verified}><BadgeCheck /> Почта подтверждена</span></div></div></section>
            <section className={styles.cardPanel} id="favorites"><div className={styles.panelHeading}><h2>Избранное</h2><Heart aria-hidden="true" /></div><p className={styles.profileNotice}>Турция, США и Япония — направления, сохранённые для примера.</p></section>
            <section className={styles.cardPanel} id="wallet"><div className={styles.panelHeading}><h2>Баланс и бонусы</h2><Wallet aria-hidden="true" /></div><p className={styles.profileNotice}>В демо-режиме баланс не подключён.</p></section>
            <section className={styles.supportCard}><span className={styles.supportIcon}><ShieldCheck /></span><div><h2>Нужна помощь?</h2><p>Поддержка поможет с настройкой eSIM.</p><Link href="/contacts">Связаться с поддержкой <ArrowRight /></Link></div></section>
          </aside>
        </div>
        <p className={styles.demoBack}><Link href="/login">Перейти ко входу в личный кабинет <ArrowRight /></Link></p>
      </section>
    </main>
    <Footer />
  </>;
}
