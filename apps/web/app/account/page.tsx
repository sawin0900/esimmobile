"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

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
    if (tab !== "orders" || ordersLoaded || ordersLoading) return;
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
  }, [tab, ordersLoaded, ordersLoading, r]);

  useEffect(() => {
    if (tab !== "esim" || esimsLoaded || esimsLoading) return;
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
  }, [tab, esimsLoaded, esimsLoading, r]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    r.push("/");
    r.refresh();
  }

  if (loading || !user) return <><Header /><main className="accountShell">Загрузка...</main><Footer /></>;

  const tabs = [
    { id: "profile", label: "Профиль" },
    { id: "orders", label: "Заказы" },
    { id: "esim", label: "Мои eSIM" },
    { id: "settings", label: "Настройки" },
    { id: "security", label: "Безопасность" },
  ];

  return (
    <>
      <Header />
      <main className="accountShell">
        <span className="sectionKicker">Личный кабинет</span>
        <h1>Здравствуйте{user.name ? `, ${user.name}` : ""}</h1>
        <div className="accountLayout">
          <aside className="accountSidebar">
            {tabs.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)} className={`accountTab ${tab===t.id ? "isActive" : ""}`}>{t.label}</button>
            ))}
            <button onClick={logout} className="accountLogout">Выйти</button>
          </aside>
          <section className="accountPanel">
            {tab === "profile" && (
              <div className="accountProfile">
                <div className="accountAvatar">{(user.name || user.email || "U").slice(0,1).toUpperCase()}</div>
                <div><p>Имя: <strong>{user.name || "—"}</strong></p><p>Email: <strong>{user.email}</strong></p></div>
              </div>
            )}
            {tab === "orders" && (
              <div className="accountOrders">
                <h2>История заказов</h2>
                {ordersLoading && <p>Загружаем заказы…</p>}
                {ordersError && <div><p className="checkoutError" role="alert">{ordersError}</p><button type="button" className="authSubmit" onClick={() => { setOrdersError(""); setOrdersLoaded(false); }}>Повторить загрузку</button></div>}
                {!ordersLoading && !ordersError && ordersLoaded && orders.length === 0 && (
                  <div className="accountEmpty"><p>У вас пока нет заказов.</p><Link href="/catalog">Посмотреть каталог</Link></div>
                )}
                {orders.map(order => (
                  <article className="accountOrderCard" key={order.id}>
                    <div className="accountOrderTop">
                      <strong>{order.productName || "eSIM"}</strong>
                      <span>{orderStatus[order.status] || "Обрабатывается"}</span>
                    </div>
                    <p>Заказ № {order.id}</p>
                    <p>{new Date(order.createdAt).toLocaleString("ru-RU")}</p>
                    <div className="accountOrderBottom">
                      <strong>{order.total ? `${Number(order.total).toLocaleString("ru-RU")} ₽` : "Сумма уточняется"}</strong>
                      <span>{order.payment ? paymentStatus[order.payment.status] || "Статус оплаты уточняется" : "Оплата не оформлялась"}</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
            {tab === "esim" && (
              <div className="accountOrders">
                <h2>Мои eSIM</h2>
                {esimsLoading && <p>Загружаем профили…</p>}
                {esimsError && <div><p className="checkoutError" role="alert">{esimsError}</p><button type="button" className="authSubmit" onClick={() => { setEsimsError(""); setEsimsLoaded(false); }}>Повторить загрузку</button></div>}
                {!esimsLoading && !esimsError && esimsLoaded && esims.length === 0 && (
                  <div className="accountEmpty"><p>После выполнения заказа активированные eSIM появятся здесь.</p><Link href="/catalog">Посмотреть каталог</Link></div>
                )}
                {esims.map(esim => (
                  <article className="accountOrderCard" key={esim.id}>
                    <div className="accountOrderTop">
                      <strong>Профиль eSIM</strong>
                      <span>Готов к активации</span>
                    </div>
                    <p>ICCID: <strong>{esim.iccid}</strong></p>
                    <p>Дата получения: {new Date(esim.createdAt).toLocaleString("ru-RU")}</p>
                    <div className="accountOrderBottom">
                      <span>Код активации</span>
                    </div>
                    {esim.activationCodes.map((code, index) => (
                      <code key={index} className="esimActivationCode">{code}</code>
                    ))}
                  </article>
                ))}
              </div>
            )}
            {tab === "settings" && <p>Настройки профиля будут расширены позже.</p>}
            {tab === "security" && (
              <div><p>Пароль хранится в защищённом виде.</p><Link href="/forgot" className="text-[#5b43df]">Сменить пароль</Link></div>
            )}
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
