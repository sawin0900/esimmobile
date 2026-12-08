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
          <strong>Черновик. Эта страница не является опубликованным соглашением.</strong>
          <p>Условия использования сервиса здесь не установлены.</p>
        </div>
        <p>До публикации необходимо подтвердить сведения продавца и подготовить согласованные условия. Неизвестные реквизиты, цены, сроки, гарантии, правила оплаты и возврата в этот проект не включены.</p>
      </main>
      <Footer />
    </>
  );
}
