import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import DeviceDirectory from "@/components/DeviceDirectory";

export const metadata: Metadata = {
  title: "Совместимые устройства с eSIM",
  description: "Проверьте поддержку eSIM, ограничения по регионам и официальные источники для конкретной модели.",
};

export default function CompatibleDevicesPage() {
  return (
    <>
      <Header />
      <main className="contentShell draftDocument devicePage">
        <span className="sectionKicker">Помощь перед покупкой</span>
        <h1 className="contentTitle">Совместимость устройств с eSIM</h1>
        <p>
          В списке собраны модели из виджета eSIMari. Поддержка зависит от региона продажи, точной
          модификации и оператора. Непроверенные записи помечены; сверяйте ссылки производителя.
        </p>

        <DeviceDirectory presentation="page" />

        <p className="devicePageLinks">
          <a href="/catalog">Перейти к каталогу eSIM</a>
          {" · "}
          <a href="/contacts">Связаться с поддержкой</a>
        </p>
      </main>
      <Footer />
    </>
  );
}
