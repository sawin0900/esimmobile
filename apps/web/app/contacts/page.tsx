import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function ContactsPage() {
  return (
    <>
      <Header />
      <main className="contentShell draftDocument">
        <span className="sectionKicker">Контакт проекта</span>
        <h1 className="contentTitle">Контакты</h1>
        <div className="draftDocumentNotice" role="note">
          <strong>Черновик. Контактные сведения требуют подтверждения.</strong>
          <p>Перед открытым запуском необходимо проверить адрес и добавить подтверждённые сведения продавца.</p>
        </div>
        <p>В текущем проекте указан адрес электронной почты:</p>
        <p><a href="mailto:support@esimmobile.ru">support@esimmobile.ru</a></p>
      </main>
      <Footer />
    </>
  );
}
