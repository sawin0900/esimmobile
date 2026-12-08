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
          <strong>Черновик. Документ ещё не утверждён и не действует как опубликованная политика.</strong>
          <p>Не ориентируйтесь на эту страницу как на описание действующих правил обработки персональных данных.</p>
        </div>
        <p>Перед публикацией необходимо указать и проверить сведения об операторе персональных данных, категориях обрабатываемой информации, целях и правовых основаниях обработки, сроках хранения, мерах защиты и порядке обращений. Пока эти условия не утверждены, документ остаётся черновиком.</p>
      </main>
      <Footer />
    </>
  );
}
