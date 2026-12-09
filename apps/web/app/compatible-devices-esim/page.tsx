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
          Ищите модель или код, фильтруйте каталог по производителю и открывайте официальные источники.
          Поддержка eSIM может зависеть от региона продажи, точной модификации и оператора.
        </p>

        <DeviceDirectory />

        <section className="deviceCheckGuide" aria-labelledby="device-check-heading">
          <h2 id="device-check-heading">Как проверить своё устройство</h2>
          <ol>
            <li>
              Найдите точное название и номер модели в настройках устройства или на коробке.
              Сверьте регион покупки с ограничениями в официальной документации.
            </li>
            <li>
              Проверьте, есть ли в настройках пункт добавления eSIM. На iPhone это обычно
              «Настройки → Сотовая связь → Добавить eSIM», на Pixel — «Настройки → Сеть и интернет → SIM-карты».
              Названия пунктов могут различаться в зависимости от версии системы.
            </li>
            <li>
              Уточните у оператора, разблокировано ли устройство и поддерживает ли он eSIM для этой модели.
              Код EID в сведениях об устройстве — полезная дополнительная проверка, но не гарантия работы
              конкретного тарифа.
            </li>
          </ol>
          <p>
            Для использования туристического тарифа устройство должно быть разблокировано. Проверьте покрытие
            выбранного тарифа и не удаляйте установленный профиль без необходимости.
          </p>
        </section>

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
