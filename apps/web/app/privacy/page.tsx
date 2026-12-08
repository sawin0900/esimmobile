import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function Page() {
  return (
    <>
      <Header />
      <main className="contentShell draftDocument">
        <span className="sectionKicker">Проект документа</span>
        <h1 className="contentTitle">Политика конфиденциальности</h1>
        <div className="draftDocumentNotice" role="note">
          <strong>Черновик. Эта страница не является опубликованной политикой.</strong>
          <p>Не используйте её как описание действующих правил обработки персональных данных.</p>
        </div>
        <p>Перед публикацией продавцу необходимо определить и проверить сведения об операторе, обрабатываемых данных, целях и основаниях обработки, сроках хранения и порядке обращений. Эти сведения здесь не заявляются.</p>
      </main>
      <Footer />
    </>
  );
}
