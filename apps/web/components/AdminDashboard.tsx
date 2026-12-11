"use client";

import Link from "next/link";
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  BarChart3,
  CircleDollarSign,
  ClipboardList,
  Globe2,
  Plus,
  ShoppingCart,
  Smartphone,
  TicketPercent,
  UsersRound,
} from "lucide-react";

type AdminTab = "orders" | "catalog" | "finance";
type Row = Record<string, any>;

type AdminDashboardProps = {
  data: Row;
  onTabChange: (tab: AdminTab) => void;
  formatMoney: (value: unknown, currency?: string) => string;
  formatDate: (value: unknown) => string;
  getStatusLabel: (value: unknown) => string;
};

const statusColors = ["#147af3", "#0b9d69", "#0e1b35", "rgba(14,27,53,.42)"];

function shortDate(value: string) {
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("ru-RU", { day: "numeric", month: "short", timeZone: "UTC" });
}

function DashboardMetric({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string | number;
  icon: typeof ShoppingCart;
  tone: "blue" | "green" | "navy";
}) {
  return (
    <article className="dashboardMetric">
      <span className={`dashboardMetricIcon is-${tone}`}><Icon aria-hidden="true" /></span>
      <div className="dashboardMetricCopy"><span>{label}</span><strong>{value}</strong></div>
    </article>
  );
}

export default function AdminDashboard({
  data,
  onTabChange,
  formatMoney,
  formatDate,
  getStatusLabel,
}: AdminDashboardProps) {
  const salesTrend = Array.isArray(data.salesTrend) ? data.salesTrend : [];
  const orderStatuses = Array.isArray(data.orderStatuses) ? data.orderStatuses : [];
  const hasSales = salesTrend.some((point: Row) => Number(point.revenue) > 0 || Number(point.paidCount) > 0);
  const totalOrders = Number(data.totals?.orders ?? 0);
  const webhookAlerts = Number(data.webhookEvents?.foxreload?.failed ?? 0)
    + Number(data.webhookEvents?.foxreload?.pending ?? 0)
    + Number(data.webhookEvents?.pally?.rejected ?? 0);

  return (
    <div className="adminDashboard">
      <section className="dashboardMetrics" aria-label="Ключевые показатели магазина">
        <DashboardMetric label="Заказы" value={totalOrders.toLocaleString("ru-RU")} icon={ShoppingCart} tone="blue" />
        <DashboardMetric label="Выручка · оплачено" value={formatMoney(data.totals?.paidAmount)} icon={CircleDollarSign} tone="green" />
        <DashboardMetric label="Пользователи" value={Number(data.totals?.users ?? 0).toLocaleString("ru-RU")} icon={UsersRound} tone="navy" />
        <DashboardMetric label="Профили eSIM" value={Number(data.totals?.esims ?? 0).toLocaleString("ru-RU")} icon={Smartphone} tone="blue" />
      </section>

      <div className="dashboardMainGrid">
        <section className="dashboardCard dashboardSalesCard" aria-labelledby="dashboard-sales-title">
          <div className="dashboardCardHeading">
            <div><h2 id="dashboard-sales-title">Продажи и выручка</h2><p>Оплаченные платежи за последние 30 дней</p></div>
            <div className="dashboardLegend" aria-label="Обозначения графика"><span><i className="legendOrders" />Платежи</span><span><i className="legendRevenue" />Выручка</span></div>
          </div>
          {hasSales ? (
            <div className="dashboardChart">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={salesTrend} margin={{ top: 12, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#f5f6fb" />
                  <XAxis dataKey="date" tickFormatter={shortDate} tickLine={false} axisLine={false} minTickGap={28} tick={{ fill: "#0e1b35", fontSize: 11 }} />
                  <YAxis yAxisId="payments" tickLine={false} axisLine={false} width={42} tick={{ fill: "#0e1b35", fontSize: 11 }} allowDecimals={false} />
                  <YAxis yAxisId="revenue" orientation="right" tickLine={false} axisLine={false} width={64} tickFormatter={(value: number) => `${new Intl.NumberFormat("ru-RU", { notation: "compact", maximumFractionDigits: 0 }).format(value)} ₽`} tick={{ fill: "#0e1b35", fontSize: 11 }} />
                  <Tooltip
                    labelFormatter={(value) => new Date(`${String(value)}T00:00:00Z`).toLocaleDateString("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" })}
                    formatter={(value, name) => [name === "revenue" ? formatMoney(value) : `${Number(value).toLocaleString("ru-RU")} платежей`, name === "revenue" ? "Выручка" : "Платежи"]}
                    contentStyle={{ borderColor: "#f5f6fb", borderRadius: 12, color: "#0e1b35" }}
                  />
                  <Bar yAxisId="payments" dataKey="paidCount" fill="#147af3" fillOpacity={0.3} radius={[5, 5, 0, 0]} maxBarSize={22} isAnimationActive={false} />
                  <Line yAxisId="revenue" type="monotone" dataKey="revenue" stroke="#0b9d69" strokeWidth={3} dot={false} activeDot={{ r: 5, fill: "#0b9d69", stroke: "#ffffff", strokeWidth: 2 }} isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="dashboardEmptyChart"><BarChart3 aria-hidden="true" /><strong>Пока нет оплаченных продаж</strong><span>Динамика появится здесь после первых платежей.</span></div>
          )}
        </section>

        <section className="dashboardCard dashboardStatusCard" aria-labelledby="dashboard-status-title">
          <div className="dashboardCardHeading"><div><h2 id="dashboard-status-title">Статусы заказов</h2><p>Текущее распределение</p></div><button type="button" className="dashboardTextLink" onClick={() => onTabChange("orders")}>Все заказы <ArrowRight aria-hidden="true" /></button></div>
          {totalOrders > 0 && orderStatuses.length > 0 ? (
            <div className="dashboardStatusContent">
              <div className="dashboardDonut">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart><Pie data={orderStatuses} dataKey="count" nameKey="status" innerRadius="68%" outerRadius="92%" paddingAngle={2} stroke="none" isAnimationActive={false}>{orderStatuses.map((row: Row, index: number) => <Cell key={row.status} fill={statusColors[index % statusColors.length]} />)}</Pie><Tooltip formatter={(value) => [Number(value).toLocaleString("ru-RU"), "Заказов"]} contentStyle={{ borderColor: "#f5f6fb", borderRadius: 12, color: "#0e1b35" }} /></PieChart>
                </ResponsiveContainer>
                <div className="dashboardDonutTotal"><strong>{totalOrders.toLocaleString("ru-RU")}</strong><span>заказов</span></div>
              </div>
              <div className="dashboardStatusList">{orderStatuses.slice(0, 5).map((row: Row, index: number) => <div className="dashboardStatusRow" key={row.status}><span className="dashboardStatusDot" style={{ backgroundColor: statusColors[index % statusColors.length] }} /><span>{getStatusLabel(row.status)}</span><strong>{Number(row.count).toLocaleString("ru-RU")}</strong></div>)}</div>
            </div>
          ) : (
            <div className="dashboardEmptyStatus"><span className="dashboardStatusZero">0</span><strong>Заказов пока нет</strong><span>Здесь появится распределение по статусам.</span></div>
          )}
        </section>
      </div>

      <div className="dashboardLowerGrid">
        <section className="dashboardCard dashboardRecentCard" aria-labelledby="dashboard-recent-title">
          <div className="dashboardCardHeading"><h2 id="dashboard-recent-title">Последние заказы</h2><button type="button" className="dashboardTextLink" onClick={() => onTabChange("orders")}>Все заказы <ArrowRight aria-hidden="true" /></button></div>
          <div className="adminTableWrap dashboardTableWrap"><table><thead><tr><th>Заказ</th><th>Покупатель</th><th>Тариф</th><th>Сумма</th><th>Статус</th></tr></thead><tbody>
            {(data.recentOrders || []).map((row: Row) => <tr key={row.id}><td><strong>#{row.id.slice(0, 8)}</strong><small>{formatDate(row.createdAt)}</small></td><td>{row.user?.email || "—"}</td><td>{row.productName || "eSIM"}</td><td><strong>{formatMoney(row.total)}</strong></td><td><span className="dashboardOrderStatus">{getStatusLabel(row.status)}</span></td></tr>)}
          </tbody></table></div>
          {(!data.recentOrders || data.recentOrders.length === 0) && <div className="dashboardEmptyTable">Новые заказы появятся здесь.</div>}
        </section>

        <section className="dashboardCard dashboardPopularCard" aria-labelledby="dashboard-popular-title">
          <div className="dashboardCardHeading">
            <div><h2 id="dashboard-popular-title">Популярные тарифы</h2><p>Чаще всего встречаются в заказах</p></div>
            <button type="button" className="dashboardTextLink" onClick={() => onTabChange("catalog")}>Все тарифы <ArrowRight aria-hidden="true" /></button>
          </div>
          {Array.isArray(data.popularProducts) && data.popularProducts.length > 0 ? (
            <div className="dashboardPopularList">
              {data.popularProducts.map((item: Row, index: number) => (
                <div className="dashboardPopularRow" key={item.productName || index}>
                  <span className="dashboardPopularIcon"><Globe2 aria-hidden="true" /></span>
                  <strong title={item.productName || "Тариф eSIM"}>{item.productName || "Тариф eSIM"}</strong>
                  <span>{Number(item.orderCount).toLocaleString("ru-RU")} заказов</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="dashboardPopularEmpty">Популярные тарифы появятся после первых заказов.</div>
          )}
        </section>
      </div>

      <section className="dashboardActionsBar" aria-label="Быстрые действия">
        <button type="button" onClick={() => onTabChange("catalog")}><span><Plus aria-hidden="true" /></span><strong>Добавить тариф eSIM</strong><ArrowRight aria-hidden="true" className="dashboardActionArrow" /></button>
        <Link href="/admin/promos"><span><TicketPercent aria-hidden="true" /></span><strong>Создать промокод</strong><ArrowRight aria-hidden="true" className="dashboardActionArrow" /></Link>
        <Link href="/admin/reconciliation"><span><ClipboardList aria-hidden="true" /></span><strong>Очередь сверки</strong><ArrowRight aria-hidden="true" className="dashboardActionArrow" /></Link>
        <button type="button" onClick={() => onTabChange("finance")}><span><BarChart3 aria-hidden="true" /></span><strong>Финансовый отчёт</strong><ArrowRight aria-hidden="true" className="dashboardActionArrow" /></button>
      </section>
      {webhookAlerts > 0 && <div className="dashboardAlertNote"><strong>{webhookAlerts.toLocaleString("ru-RU")}</strong> событий требуют внимания в интеграциях.</div>}
    </div>
  );
}
