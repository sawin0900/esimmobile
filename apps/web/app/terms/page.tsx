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
        <p>Сейчас цены, сроки, гарантии, правила оплаты и возврата средств, а также другие условия обслуживания не включены в черновик: их необходимо подтвердить и утвердить до публикации документа.</p>
      </main>
      <Footer />
    </>
  );
}
