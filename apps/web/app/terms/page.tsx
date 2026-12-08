import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function Page() {
  return (
    <>
      <Header />
      <main className="contentShell draftDocument">
        <span className="sectionKicker">Проект документа</span>
        <h1 className="contentTitle">Пользовательское соглашение</h1>
        <div className="draftDocumentNotice" role="note">
          <strong>Черновик. Документ ещё не утверждён и не является действующим пользовательским соглашением.</strong>
          <p>Условия использования сервиса пока не утверждены.</p>
        </div>
        <p>Перед публикацией необходимо подтвердить сведения о продавце и утвердить условия использования сервиса, включая порядок оформления заказов, оплаты, предоставления услуг, возврата средств и рассмотрения обращений. Неподтверждённые условия в этом черновике не приводятся.</p>
      </main>
      <Footer />
    </>
  );
}
