import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function Page() {
  return (
    <>
      <Header />
      <main className="max-w-3xl mx-auto px-4 py-16">
        <h1 className="text-2xl font-bold">Страница в разработке</h1>
        <p className="mt-4 text-slate-600">Содержимое будет добавлено позже.</p>
      </main>
      <Footer />
    </>
  );
}
