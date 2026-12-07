import Link from "next/link";

export default function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-300 mt-20">
      <div className="max-w-6xl mx-auto px-4 py-12 grid md:grid-cols-3 gap-8">
        <div>
          <div className="text-white font-bold text-lg mb-2">eSIM Mobile</div>
          <p className="text-sm">Туристические eSIM для путешествий по всему миру.</p>
        </div>
        <div>
          <div className="text-white font-medium mb-2">Контакты и помощь</div>
          <p className="text-sm">support@esimmobile.ru</p>
          <Link href="/#help" className="text-sm hover:text-white">Центр помощи</Link>
        </div>
        <div>
          <div className="text-white font-medium mb-2">Документы</div>
          <Link href="/terms" className="block text-sm hover:text-white">Пользовательское соглашение</Link>
          <Link href="/privacy" className="block text-sm hover:text-white">Политика конфиденциальности</Link>
        </div>
      </div>
      <div className="border-t border-slate-800 text-center text-xs py-4">© {new Date().getFullYear()} eSIM Mobile</div>
    </footer>
  );
}
