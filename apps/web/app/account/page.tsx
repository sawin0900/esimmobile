"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import FavoritesPanel from "./FavoritesPanel";
import styles from "./account-ui.module.css";

type AccountEsim = {
  id: string;
  orderId: string | null;
  remoteItemId: string | null;
  activationCodes: string[];
  iccid: string;
  createdAt: string;
};

type AccountOrder = {
  id: string;
  status: string;
  total: string | null;
  productName: string | null;
  quantity: number;
  createdAt: string;
  payment: { status: string; amount: string; currency: string; paidAt: string | null } | null;
};

const orderStatus: Record<string, string> = {
  awaiting_payment: "Ожидает оплаты",
  payment_review: "Проверяется оплата",
  paid: "Оплачен",
  processing: "В обработке",
  completed: "Завершён",
  failed: "Не удалось выполнить",
  cancelled: "Отменён",
};

const paymentStatus: Record<string, string> = {
  CREATING: "Создаётся счёт",
  PENDING: "Ожидает оплаты",
  PAID: "Оплачен",
  FAIL: "Не оплачен",
  BILL_CREATE_UNKNOWN: "Требуется проверка",
};

function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className={styles.codeBox}>
      <code className={styles.code}>{code}</code>
      <button type="button" className={styles.copy} onClick={copy}>{copied ? "Скопировано" : "Скопировать"}</button>
    </div>
  );
}

export default function AccountPage() {
  const r = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("profile");
  const [orders, setOrders] = useState<AccountOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const [ordersError, setOrdersError] = useState("");
  const [esims, setEsims] = useState<AccountEsim[]>([]);
  const [esimsLoading, setEsimsLoading] = useState(false);
  const [esimsLoaded, setEsimsLoaded] = useState(false);
  const [esimsError, setEsimsError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { credentials: "include", cache: "no-store" })
      .then(async res => {
        if (!res.ok) {
          if (active) r.push("/login");
          return null;
        }
        return res.json();
      })
      .then(data => {
        if (!active || !data) return;
        setUser(data);
        setLoading(false);
      })
      .catch(() => {
        if (active) r.push("/login");
      });
    return () => { active = false; };
  }, [r]);

  useEffect(() => {
    if (tab !== "orders" || ordersLoaded) return;
    let active = true;
    setOrdersLoading(true);
    setOrdersError("");
    fetch("/api/account/orders", { credentials: "include", cache: "no-store" })
      .then(async res => {
        if (res.status === 401) {
          if (active) r.push("/login");
          return null;
        }
        if (!res.ok) throw new Error("Не удалось загрузить заказы");
        return res.json();
      })
      .then(data => {
        if (!active || !data) return;
        setOrders(Array.isArray(data.items) ? data.items : []);
      })
      .catch(() => {
        if (active) setOrdersError("Не удалось загрузить историю заказов. Попробуйте ещё раз.");
      })
      .finally(() => {
        if (active) {
          setOrdersLoading(false);
          setOrdersLoaded(true);
        }
      });
    return () => { active = false; };
  }, [tab, ordersLoaded, r]);

  useEffect(() => {
    if (tab !== "esim" || esimsLoaded) return;
    let active = true;
    setEsimsLoading(true);
    setEsimsError("");
    fetch("/api/account/esims", { credentials: "include", cache: "no-store" })
      .then(async res => {
        if (res.status === 401) {
          if (active) r.push("/login");
          return null;
        }
        if (!res.ok) throw new Error("Не удалось загрузить eSIM");
        return res.json();
      })
      .then(data => {
        if (!active || !data) return;
        setEsims(Array.isArray(data.items) ? data.items : []);
      })
      .catch(() => {
        if (active) setEsimsError("Не удалось загрузить eSIM. Попробуйте ещё раз.");
      })
      .finally(() => {
        if (active) {
          setEsimsLoading(false);
          setEsimsLoaded(true);
        }
      });
    return () => { active = false; };
  }, [tab, esimsLoaded, r]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    r.push("/");
    r.refresh();
  }

  if (loading || !user) return <><Header /><main className={styles.shell}>Загрузка...</main><Footer /></>;

  const tabs = [
    { id: "profile", label: "Профиль" },
    { id: "orders", label: "Заказы" },
    { id: "esim", label: "Мои eSIM" },
    { id: "favorites", label: "Избранное" },
    { id: "security", label: "Безопасность" },
    { id: "settings", label: "Настройки" },
  ];

  return (
    <>
      <Header />
      <main className={styles.shell}>
        <span className={styles.kicker}>Личный кабинет</span>
        <h1 className={styles.title}>Здравствуйте{user.name ? `, ${user.name}` : ""}</h1>
        <div className={styles.layout}>
          <aside className={styles.sidebar}>
            {tabs.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)} className={`${styles.tab} ${tab===t.id ? styles.tabActive : ""}`}>{t.label}</button>
            ))}
            <button onClick={logout} className={styles.logout}>Выйти</button>
          </aside>
          <section className={styles.panel}>
            {tab === "profile" && (
              <div className={styles.profile}>
                <div className={styles.avatar}>{(user.name || user.email || "U").slice(0,1).toUpperCase()}</div>
                <div>
                  <p className={styles.name}>{user.name || "Без имени"}</p>
                  <p className={styles.email}>{user.email}</p>
                  <span className={styles.badge}>{user.emailVerified ? "Почта подтверждена" : "Нужно подтвердить почту"}</span>
                  <div><button type="button" className={styles.soon} disabled>Редактировать — скоро</button></div>
                </div>
              </div>
            )}
            {tab === "orders" && (
              <div>
                <h2 className={styles.sectionTitle}>История заказов</h2>
                {ordersLoading && <p>Загружаем заказы…</p>}
                {ordersError && <div><p role="alert">{ordersError}</p><button type="button" className={styles.retry} onClick={() => { setOrdersError(""); setOrdersLoaded(false); }}>Повторить</button></div>}
                {!ordersLoading && !ordersError && ordersLoaded && orders.length === 0 && (
                  <div className={styles.empty}>
                    <strong>Заказов пока нет</strong>
                    <p>Когда оплата будет включена, здесь появятся ваши покупки.</p>
                    <Link href="/catalog">Посмотреть каталог</Link>
                  </div>
                )}
                {orders.map(order => (
                  <article className={styles.orderCard} key={order.id}>
                    <div className={styles.orderTop}>
                      <strong>{order.productName || "eSIM"}</strong>
                      <span>{orderStatus[order.status] || "Обрабатывается"}</span>
                    </div>
                    <p className={styles.meta}>Заказ № {order.id}</p>
                    <p className={styles.meta}>{new Date(order.createdAt).toLocaleString("ru-RU")}</p>
                    <div className={styles.orderBottom}>
                      <strong>{order.total ? `${Number(order.total).toLocaleString("ru-RU")} ₽` : "Сумма уточняется"}</strong>
                      <span>{order.payment ? paymentStatus[order.payment.status] || "Статус оплаты уточняется" : "Оплата не оформлялась"}</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
            {tab === "esim" && (
              <div>
                <h2 className={styles.sectionTitle}>Мои eSIM</h2>
                {esimsLoading && <p>Загружаем профили…</p>}
                {esimsError && <div><p role="alert">{esimsError}</p><button type="button" className={styles.retry} onClick={() => { setEsimsError(""); setEsimsLoaded(false); }}>Повторить</button></div>}
                {!esimsLoading && !esimsError && esimsLoaded && esims.length === 0 && (
                  <div className={styles.empty}>
                    <strong>eSIM пока нет</strong>
                    <p>После выполнения заказа профили появятся здесь.</p>
                    <Link href="/catalog">Посмотреть каталог</Link>
                  </div>
                )}
                {esims.map(esim => (
                  <article className={styles.orderCard} key={esim.id}>
                    <div className={styles.orderTop}>
                      <strong>Профиль eSIM</strong>
                      <span>Готов к активации</span>
                    </div>
                    <p className={styles.meta}>ICCID: <strong>{esim.iccid}</strong></p>
                    <p className={styles.meta}>Дата получения: {new Date(esim.createdAt).toLocaleString("ru-RU")}</p>
                    {esim.activationCodes.map((code, index) => <CopyCode key={index} code={code} />)}
                  </article>
                ))}
              </div>
            )}
            {tab === "favorites" && <FavoritesPanel />}
            {tab === "settings" && (
              <div className={styles.empty}>
                <strong>Настройки</strong>
                <p>Редактирование имени и уведомлений будет доступно позже.</p>
              </div>
            )}
            {tab === "security" && (
              <div>
                <h2 className={styles.sectionTitle}>Безопасность</h2>
                <p className={styles.note}>Пароль хранится в защищённом виде. Не отправляйте коды активации и данные карты в поддержку.</p>
                <p><Link className={styles.link} href="/forgot">Сменить пароль</Link></p>
              </div>
            )}
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
