"use client";

import { useMemo, useState } from "react";
import {
  deviceDirectoryCheckedAt,
  deviceManufacturers,
  esimDevices,
  filterEsimDevices,
  getManufacturerCounts,
} from "@/lib/esim-devices.mjs";

type DirectoryView = "cards" | "list";
const statusLabels: Record<string, string> = {
  confirmed: "Поддержка подтверждена",
  regional_limitation: "Есть ограничения по регионам",
  needs_verification: "Нужна дополнительная проверка",
};

export default function DeviceDirectory() {
  const [query, setQuery] = useState("");
  const [manufacturerId, setManufacturerId] = useState("all");
  const [view, setView] = useState<DirectoryView>("cards");
  const counts = useMemo(() => getManufacturerCounts(), []);
  const filteredDevices = useMemo(
    () => filterEsimDevices(esimDevices, { query, manufacturerId }),
    [query, manufacturerId],
  );

  function clearFilters() {
    setQuery("");
    setManufacturerId("all");
  }

  return (
    <section className="deviceDirectory" aria-label="Каталог совместимых устройств">
      <div className="deviceDirectoryIntro">
        <div>
          <span className="deviceDirectoryEyebrow">Проверенные записи</span>
          <p>
            В каталоге {esimDevices.length} моделей с источниками производителей. Это неполный список:
            неподтверждённые названия и коды не добавлялись.
          </p>
        </div>
        <small>Источники проверены {deviceDirectoryCheckedAt}</small>
      </div>

      <label className="deviceSearch">
        <span>Поиск по названию или коду модели</span>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Например, Pixel 7"
          aria-label="Поиск по названию или коду модели"
        />
      </label>

      <div className="deviceFilterHeading">
        <strong>Производитель</strong>
        <button type="button" className="deviceClearButton" onClick={clearFilters}>
          Сбросить фильтры
        </button>
      </div>
      <div className="deviceManufacturerFilters" role="group" aria-label="Фильтр по производителю">
        <button
          type="button"
          className={manufacturerId === "all" ? "isSelected" : ""}
          aria-pressed={manufacturerId === "all"}
          onClick={() => setManufacturerId("all")}
        >
          Все <span>{esimDevices.length}</span>
        </button>
        {deviceManufacturers.map((manufacturer) => (
          <button
            key={manufacturer.id}
            type="button"
            className={manufacturerId === manufacturer.id ? "isSelected" : ""}
            aria-pressed={manufacturerId === manufacturer.id}
            onClick={() => setManufacturerId(manufacturer.id)}
          >
            {manufacturer.name} <span>{counts[manufacturer.id] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="deviceResultsBar">
        <p role="status" aria-live="polite">
          Найдено: <strong>{filteredDevices.length}</strong> из {esimDevices.length}
        </p>
        <div className="deviceViewToggle" role="group" aria-label="Вид списка устройств">
          <button
            type="button"
            className={view === "cards" ? "isSelected" : ""}
            aria-pressed={view === "cards"}
            onClick={() => setView("cards")}
          >
            Карточки
          </button>
          <button
            type="button"
            className={view === "list" ? "isSelected" : ""}
            aria-pressed={view === "list"}
            onClick={() => setView("list")}
          >
            Список
          </button>
        </div>
      </div>

      {filteredDevices.length ? (
        <div className={view === "cards" ? "deviceResults deviceCards" : "deviceResults deviceList"}>
          {filteredDevices.map((device) => (
            <article className="deviceCard" key={device.id}>
              <div className="deviceCardHeading">
                <span>{device.manufacturer}</span>
                <span className={`deviceStatus deviceStatus-${device.status}`}>
                  {statusLabels[device.status] ?? statusLabels.needs_verification}
                </span>
              </div>
              <h3>{device.model}</h3>
              {"modelCode" in device && device.modelCode ? (
                <p className="deviceCode">Код модели: <code>{device.modelCode}</code></p>
              ) : null}
              <p className="deviceDetails">{device.details}</p>
              <a href={device.sourceUrl} target="_blank" rel="noreferrer">
                Официальный источник <span aria-hidden="true">↗</span>
              </a>
            </article>
          ))}
        </div>
      ) : (
        <div className="deviceEmpty" role="status">
          <strong>Устройства не найдены</strong>
          <p>Измените запрос или выберите другого производителя.</p>
          <button type="button" onClick={clearFilters}>Сбросить фильтры</button>
        </div>
      )}

      <p className="deviceDirectoryNote">
        Поддержка модели не гарантирует работу любого тарифа. Уточните совместимость точной модификации
        и тарифа у производителя и оператора.
      </p>
    </section>
  );
}
