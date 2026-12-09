import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SupportForm from "./SupportForm";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Контакты eSIM Mobile",
  description: "Контактная информация и адрес службы поддержки eSIM Mobile.",
  alternates: { canonical: "/contacts" },
};

export default function ContactsPage() {
  return (
    <>
      <Header />
      <main className="contentShell draftDocument">
        <span className="sectionKicker">Связаться с нами</span>
        <h1 className="contentTitle">Контакты</h1>
        <div className="draftDocumentNotice" role="note">
          <strong>Контактная информация</strong>
          <p>Для связи по вопросам работы сайта используйте указанный ниже адрес электронной почты. Полные сведения о продавце будут опубликованы перед запуском продаж.</p>
        </div>
        <p>Электронная почта для связи:</p>
        <p><a href="mailto:support@esimmobile.ru">support@esimmobile.ru</a></p>
        <SupportForm />
      </main>
      <Footer />
    </>
  );
}
