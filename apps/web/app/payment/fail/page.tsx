import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Link from "next/link";

export default function PaymentFailPage() {
  return (
    <>
      <Header />
      <main className="contentShell">
        <section className="paymentResultCard">
          <div className="paymentResultIcon paymentResultIconMuted" aria-hidden="true">!</div>
          <span className="sectionKicker">Возврат от платёжной системы</span>
          <h1>Оплата не завершена</h1>
          <p>Платёжная страница вернула вас в магазин без подтверждения успешной оплаты. Проверьте статус заказа в личном кабинете.</p>
          <p>Если деньги списались, но заказ не обновился, не повторяйте оплату — дождитесь проверки платежа или напишите нам: support@esimmobile.ru.</p>
          <div className="paymentResultActions">
            <Link href="/account" className="primaryLink">Проверить заказ</Link>
            <Link href="/catalog">Вернуться в каталог</Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
