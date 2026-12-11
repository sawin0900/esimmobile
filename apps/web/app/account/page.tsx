"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, BadgeCheck, Box, ChevronRight, CircleHelp, CreditCard, Heart, House, LogOut, Package, Settings, ShieldCheck, Smartphone, UserRound, Wallet, Wifi } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import FavoritesPanel from "./FavoritesPanel";
import styles from "./account-ui.module.css";

type AccountEsim = { id: string; orderId: string | null; remoteItemId: string | null; activationCodes: string[]; iccid: string; createdAt: string };
type AccountOrder = { id: string; status: string; total: string | null; productName: string | null; quantity: number; createdAt: string; payment: { status: string; amount: string; currency: string; paidAt: string | null } | null };
type User = { id: string; email: string; name: string | null; emailVerified?: boolean };

const orderStatus: Record<string, string> = { awaiting_payment: "Ожидает оплаты", payment_review: "Проверяется", paid: "Оплачен", processing: "В обработке", completed: "Завершён", failed: "Не удалось выполнить", cancelled: "Отменён" };
const paymentStatus: Record<string, string> = { CREATING: "Создаётся счёт", PENDING: "Ожидает оплаты", PAID: "Оплачен", FAIL: "Не оплачен", BILL_CREATE_UNKNOWN: "Требуется проверка" };

function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(code); setCopied(true); window.setTimeout(() => setCopied(false), 1500); } catch { setCopied(false); }
  }
  return <div className={styles.codeBox}><code className={styles.code}>{code}</code><button type="button" className={styles.copy} onClick={copy}>{copied ? "Скопировано" : "Скопировать"}</button></div>;
}

export default function AccountPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("overview");
  const [orders, setOrders] = useState<AccountOrder[]>([]);
  const [esims, setEsims] = useState<AccountEsim[]>([]);
  const [ordersError, setOrdersError] = useState(false);
  const [esimsError, setEsimsError] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { credentials: "include", cache: "no-store" }).then(async response => {
      if (!response.ok) { if (active) router.replace("/login?next=%2Faccount"); return null; }
      return response.json();
    }).then(data => { if (active && data) { setUser(data); setLoading(false); } }).catch(() => { if (active) router.replace("/login?next=%2Faccount"); });
    return () => { active = false; };
  }, [router]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const loadOrders = fetch("/api/account/orders", { credentials: "include", cache: "no-store" }).then(async response => {
      if (response.status === 401) { router.replace("/login?next=%2Faccount"); throw new Error("unauthorized"); }
      if (!response.ok) throw new Error("orders");
      return response.json();
    });
    const loadEsims = fetch("/api/account/esims", { credentials: "include", cache: "no-store" }).then(async response => {
      if (response.status === 401) { router.replace("/login?next=%2Faccount"); throw new Error("unauthorized"); }
      if (!response.ok) throw new Error("esims");
      return response.json();
    });
    Promise.allSettled([loadOrders, loadEsims]).then(([orderResult, esimResult]) => {
      if (!active) return;
      if (orderResult.status === "fulfilled") setOrders(Array.isArray(orderResult.value.items) ? orderResult.value.items : []);
      else setOrdersError(true);
      if (esimResult.status === "fulfilled") setEsims(Array.isArray(esimResult.value.items) ? esimResult.value.items : []);
      else setEsimsError(true);
    });
    return () => { active = false; };
  }, [user, router]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    router.push("/"); router.refresh();
  }

  if (loading || !user) return <><Header /><main className={styles.loading}>Загружаем личный кабинет…</main><Footer /></>;

  const menu = [
    { id: "overview", label: "Обзор", icon: House },
    { id: "esim", label: "Мои eSIM", icon: Smartphone },
    { id: "orders", label: "Заказы", icon: Package },
    { id: "favorites", label: "Избранное", icon: Heart },
    { id: "wallet", label: "Баланс и бонусы", icon: Wallet },
    { id: "profile", label: "Профиль", icon: UserRound },
    { id: "settings", label: "Настройки", icon: Settings },
  ];
  const name = user.name || user.email.split("@")[0] || "путешественник";
  const recentEsims = esims.slice(0, 3);
  const recentOrders = orders.slice(0, 3);
  const titles: Record<string, string> = { overview: "Личный кабинет", esim: "Мои eSIM", orders: "Мои заказы", favorites: "Избранное", wallet: "Баланс и бонусы", profile: "Мой профиль", settings: "Настройки" };

  return <>
    <Header variant="home" />
    <main className={styles.accountShell}>
      <aside className={styles.sidebar} aria-label="Разделы кабинета">
        <div className={styles.userMini}><span className={styles.avatarSmall}><UserRound aria-hidden="true" /></span><span><strong>{name}</strong><small>{user.email}</small></span></div>
        <nav className={styles.sideNav}>
          {menu.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => setTab(id)} className={`${styles.navItem} ${tab === id ? styles.navActive : ""}`} aria-current={tab === id ? "page" : undefined}><Icon aria-hidden="true" /><span>{label}</span></button>)}
          <button type="button" onClick={logout} className={styles.navItem}><LogOut aria-hidden="true" /><span>Выйти</span></button>
        </nav>
      </aside>

      <section className={styles.content}>
        <div className={styles.pageHeading}><div><h1>{titles[tab]}</h1><p>{tab === "overview" ? "Управляйте своими eSIM, заказами и настройками аккаунта." : "Всё необходимое для вашей следующей поездки."}</p></div></div>

        {tab === "overview" && <div className={styles.dashboard}>
          <div className={styles.primaryColumn}>
            <section className={styles.welcome}>
              <div className={styles.welcomeCopy}><h2>Добро пожаловать, {name}!</h2><p>Здесь можно управлять eSIM и отслеживать заказы — всё для следующего путешествия.</p></div>
              <div className={styles.welcomeArtwork} aria-hidden="true"><span className={styles.sun}></span><span className={styles.artMountain}></span><span className={styles.artWave}></span><span className={styles.artLuggage}><Wifi /></span></div>
            </section>
            <div className={styles.stats}>
              <article className={styles.stat}><span className={styles.statIcon}><Smartphone /></span><span><small>Мои eSIM</small><strong>{esims.length}</strong></span><span className={styles.statHint}>активные</span></article>
              <article className={styles.stat}><span className={styles.statIcon}><Package /></span><span><small>Всего заказов</small><strong>{orders.length}</strong></span></article>
              <article className={styles.stat}><span className={styles.statIcon}><Heart /></span><span><small>Избранное</small><strong>—</strong></span></article>
            </div>
            <section className={styles.cardPanel}>
              <div className={styles.panelHeading}><h2>Мои eSIM</h2><button type="button" className={styles.textAction} onClick={() => setTab("esim")}>Все eSIM <ArrowRight /></button></div>
              {esimsError ? <p className={styles.emptyInline} role="alert">Сейчас не удалось загрузить eSIM.</p> : recentEsims.length ? <div className={styles.esimList}>{recentEsims.map((esim, index) => <article className={styles.esimRow} key={esim.id}><span className={`${styles.countryThumb} ${styles[`thumb${index + 1}`] || ""}`} aria-hidden="true"><Wifi /></span><div className={styles.esimInfo}><strong>Профиль eSIM</strong><small>ICCID ···· {esim.iccid.slice(-4)}</small></div><span className={styles.statusPill}><i /> Активна</span><button className={styles.detailsButton} type="button" onClick={() => setTab("esim")}>Подробнее <ChevronRight /></button></article>)}</div> : <div className={styles.emptyInline}><Smartphone /><strong>Активных eSIM пока нет</strong><span>После выполнения заказа профиль появится здесь.</span><Link href="/catalog">Выбрать eSIM <ArrowRight /></Link></div>}
            </section>
            <section className={styles.quickSection}><h2>Быстрые действия</h2><div className={styles.quickActions}><Link href="/catalog" className={styles.quickPrimary}><Wifi /> Купить eSIM</Link><Link href="/catalog" className={styles.quickAction}><CreditCard /> Посмотреть тарифы</Link><button type="button" className={styles.quickAction} onClick={() => setTab("favorites")}><Heart /> Избранное</button><Link href="/faq" className={styles.quickAction}><CircleHelp /> Справка и FAQ</Link></div></section>
          </div>
          <aside className={styles.rightColumn}>
            <section className={styles.profileCard}><div className={styles.panelHeading}><h2>Мой профиль</h2><button type="button" className={styles.textAction} onClick={() => setTab("profile")}>Профиль <ArrowRight /></button></div><div className={styles.profileSummary}><span className={styles.profileAvatar}><UserRound /></span><div><strong>{name}</strong><small>{user.email}</small><span className={styles.verified}><BadgeCheck /> {user.emailVerified ? "Почта подтверждена" : "Аккаунт eSIM Mobile"}</span></div></div></section>
            <section className={styles.cardPanel}><div className={styles.panelHeading}><h2>Последние заказы</h2><button type="button" className={styles.textAction} onClick={() => setTab("orders")}>Все <ArrowRight /></button></div>{ordersError ? <p className={styles.emptyInline} role="alert">История заказов временно недоступна.</p> : recentOrders.length ? <div className={styles.orderList}>{recentOrders.map(order => <article key={order.id} className={styles.orderRow}><span className={styles.orderIcon}><Box /></span><span className={styles.orderDetails}><strong>{order.productName || "Заказ eSIM"}</strong><small>{new Date(order.createdAt).toLocaleDateString("ru-RU")} · {orderStatus[order.status] || "Обрабатывается"}</small></span><strong className={styles.orderTotal}>{order.total ? `${Number(order.total).toLocaleString("ru-RU")} ₽` : "—"}</strong></article>)}</div> : <p className={styles.noOrders}>Заказов пока нет. <Link href="/catalog">Перейти в каталог</Link></p>}</section>
            <section className={styles.supportCard}><span className={styles.supportIcon}><ShieldCheck /></span><div><h2>Нужна помощь?</h2><p>Наша поддержка поможет вам с eSIM.</p><Link href="/contacts">Связаться с поддержкой <ArrowRight /></Link></div></section>
          </aside>
        </div>}

        {tab === "profile" && <section className={styles.detailPanel}><div className={styles.profileSummary}><span className={styles.profileAvatar}><UserRound /></span><div><strong>{name}</strong><small>{user.email}</small><span className={styles.verified}><BadgeCheck /> {user.emailVerified ? "Почта подтверждена" : "Аккаунт eSIM Mobile"}</span></div></div><p className={styles.profileNotice}>Для управления адресом электронной почты и паролем откройте настройки безопасности.</p><Link className={styles.outlineAction} href="/forgot">Сменить пароль <ArrowRight /></Link></section>}
        {tab === "esim" && <section className={styles.detailPanel}><h2 className={styles.panelTitle}>Ваши профили eSIM</h2>{esimsError ? <p role="alert">Не удалось загрузить eSIM.</p> : esims.length ? esims.map(esim => <article className={styles.detailItem} key={esim.id}><div><strong>Профиль eSIM</strong><span className={styles.statusPill}><i /> Активна</span></div><p>ICCID: {esim.iccid}</p><p>Добавлен: {new Date(esim.createdAt).toLocaleDateString("ru-RU")}</p>{esim.activationCodes.map((code, index) => <CopyCode key={`${esim.id}-${index}`} code={code} />)}</article>) : <div className={styles.emptyInline}><Smartphone /><strong>Активных eSIM пока нет</strong><span>После выполнения заказа профиль появится здесь.</span><Link href="/catalog">Выбрать eSIM <ArrowRight /></Link></div>}</section>}
        {tab === "orders" && <section className={styles.detailPanel}><h2 className={styles.panelTitle}>История заказов</h2>{ordersError ? <p role="alert">Не удалось загрузить историю заказов.</p> : orders.length ? orders.map(order => <article className={styles.detailItem} key={order.id}><div><strong>{order.productName || "Заказ eSIM"}</strong><span>{orderStatus[order.status] || "Обрабатывается"}</span></div><p>Заказ № {order.id}</p><p>{new Date(order.createdAt).toLocaleString("ru-RU")}</p><div className={styles.orderAmount}><strong>{order.total ? `${Number(order.total).toLocaleString("ru-RU")} ₽` : "Сумма уточняется"}</strong><span>{order.payment ? paymentStatus[order.payment.status] || "Статус оплаты уточняется" : "Оплата не оформлялась"}</span></div></article>) : <div className={styles.emptyInline}><Package /><strong>Заказов пока нет</strong><span>Когда появятся покупки, история будет здесь.</span><Link href="/catalog">Посмотреть каталог <ArrowRight /></Link></div>}</section>}
        {tab === "favorites" && <section className={styles.detailPanel}><FavoritesPanel /></section>}
        {tab === "wallet" && <section className={styles.detailPanel}><span className={styles.emptyIcon}><Wallet /></span><h2 className={styles.panelTitle}>Бонусная программа пока недоступна</h2><p className={styles.profileNotice}>Баланс и промокоды появятся здесь, когда будут подключены к аккаунту.</p></section>}
        {tab === "settings" && <section className={styles.detailPanel}><h2 className={styles.panelTitle}>Безопасность аккаунта</h2><p className={styles.profileNotice}>Пароль хранится в защищённом виде. Не отправляйте коды активации и данные карты в поддержку.</p><Link className={styles.outlineAction} href="/forgot">Сменить пароль <ArrowRight /></Link></section>}
      </section>
    </main>
    <Footer />
  </>;
}
