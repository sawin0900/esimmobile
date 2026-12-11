import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import DeviceDirectory from "@/components/DeviceDirectory";
import { BadgeCheck, Layers3, Smartphone } from "lucide-react";
import { deviceManufacturers, esimDevices } from "@/lib/esim-devices.mjs";

export const metadata: Metadata = {
  title: "Совместимые устройства с eSIM",
  description: "Проверьте поддержку eSIM, ограничения по регионам и официальные источники для конкретной модели.",
};

export default function CompatibleDevicesPage() {
  return (
    <>
      <Header />
      <main className="devicePage">
        <section className="deviceHero" aria-labelledby="device-page-title">
          <div className="deviceHeroCopy">
            <nav className="deviceBreadcrumbs" aria-label="Хлебные крошки">
              <a href="/">Главная</a><span aria-hidden="true">›</span><span>Совместимость устройств с eSIM</span>
            </nav>
            <span className="sectionKicker">Проверка совместимости</span>
            <h1 id="device-page-title">Совместимость устройств с eSIM</h1>
            <p>Проверьте, поддерживает ли ваш смартфон, планшет или другое устройство технологию eSIM. В списке — модели популярных производителей.</p>
            <div className="deviceHeroStats" aria-label="О каталоге устройств">
              <div><strong><Smartphone aria-hidden="true" /> {esimDevices.length}+</strong><small>моделей</small></div>
              <div><strong><Layers3 aria-hidden="true" /> {deviceManufacturers.length}+</strong><small>брендов</small></div>
              <div><strong><BadgeCheck aria-hidden="true" /> Актуальные</strong><small>данные eSIMari</small></div>
            </div>
          </div>
          <div className="deviceHeroArt" role="img" aria-label="Современные смартфоны с поддержкой eSIM" />
        </section>
        <div className="devicePageContent">
          <DeviceDirectory presentation="page" />
          <p className="devicePageLinks">
            <a href="/catalog">Перейти к каталогу eSIM</a>
            {" · "}
            <a href="/contacts">Связаться с поддержкой</a>
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}
