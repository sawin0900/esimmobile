import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Link from "next/link";

export default function PaymentSuccessPage() {
  return (
    <>
      <Header />
      <main className="contentShell">
        <section className="paymentResultCard">
          <div className="paymentResultIcon" aria-hidden="true">✓</div>
          <span className="sectionKicker">Возврат от платёжной системы</span>
          <h1>Проверяем оплату</h1>
          <p>Мы получили возврат со страницы оплаты. Это ещё не подтверждает поступление денег: статус заказа обновится после проверки уведомления от Pally на сервере.</p>
          <p>Пожалуйста, откройте историю заказов немного позже. Не оплачивайте заказ повторно, если деньги уже списаны.</p>
          <div className="paymentResultActions">
            <Link href="/account" className="primaryLink">Открыть личный кабинет</Link>
            <Link href="/catalog">Вернуться в каталог</Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
