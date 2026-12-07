import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Link from "next/link";
import { notFound } from "next/navigation";
import { countryInfo, daysWord, formatPrice, isUnlimited, trafficLabel } from "@/lib/countries";

async function getProduct(id: string) {
  try {
    const res = await fetch(`http://127.0.0.1:3001/api/catalog/products/${encodeURIComponent(id)}`, { cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await getProduct(id);
  if (!p || p.error) notFound();
  const price = formatPrice(p.price);
  if (!price) notFound();

  const attrs = p.attributes || {};
  const info = countryInfo(attrs.country_code);
  const days = attrs.package_period_days;
  const unlim = isUnlimited(attrs);

  return (
    <>
      <Header />
      <main className="max-w-3xl mx-auto px-4 py-10">
        <Link href="/catalog" className="text-sm text-blue-600 mb-4 inline-block">← Назад в каталог</Link>
        <div className="flex items-center gap-3 mb-2">
          <span className="text-4xl">{info.flag}</span>
          <h1 className="text-3xl font-bold">{info.name}</h1>
        </div>
        <p className="text-slate-600 mb-6">{p.name}</p>
        <div className="bg-white rounded-2xl border shadow-sm p-6 space-y-4">
          <div className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">{price} ₽</div>
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <div className="bg-slate-50 rounded-xl p-3">
              <div className="text-slate-500">Интернет</div>
              <div className="font-medium">{trafficLabel(attrs) || "—"}</div>
            </div>
            <div className="bg-slate-50 rounded-xl p-3">
              <div className="text-slate-500">Срок</div>
              <div className="font-medium">{days != null ? `${days} ${daysWord(days)}` : "—"}</div>
            </div>
            <div className="bg-slate-50 rounded-xl p-3">
              <div className="text-slate-500">Тип</div>
              <div className="font-medium">{unlim ? "Безлимитный (дневной лимит скорости)" : "Фиксированный объём"}</div>
            </div>
            <div className="bg-slate-50 rounded-xl p-3">
              <div className="text-slate-500">Код страны</div>
              <div className="font-medium">{attrs.country_code || "—"}</div>
            </div>
          </div>
          {attrs.internet_description && (
            <div className="text-sm text-slate-600 bg-amber-50 rounded-xl p-3">{attrs.internet_description}</div>
          )}
          {p.description && (
            <div className="text-sm text-slate-600" dangerouslySetInnerHTML={{ __html: p.description }} />
          )}
          <button
            type="button"
            disabled
            className="w-full mt-4 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-medium opacity-60 cursor-not-allowed"
          >
            Купить (скоро)
          </button>
          <p className="text-xs text-slate-500 text-center">Оформление заказа будет доступно на следующем этапе</p>
        </div>
      </main>
      <Footer />
    </>
  );
}
