"use client";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function ForgotPage() {
  return (
    <>
      <Header />
      <main className="authShell">
        <div className="authVisual" aria-hidden="true" />
        <div className="authCardWrap">
          <div className="authCard">
            <span className="sectionKicker">Восстановление доступа</span>
            <h1>Восстановление пароля</h1>
            <p className="authLead">Отправка писем для восстановления пароля пока не подключена. Чтобы восстановить доступ, напишите нам на <a href="mailto:support@esimmobile.ru">support@esimmobile.ru</a>.</p>
            <div className="authLinks"><Link href="/login">Вернуться ко входу</Link></div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
