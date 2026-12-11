"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, CircleAlert, CircleHelp, Search } from "lucide-react";
import {
  deviceDirectoryCheckedAt,
  deviceManufacturers,
  deviceSourceSnapshotDate,
  deviceSourceSnapshotUrl,
  esimDevices,
  filterEsimDevices,
  getManufacturerCounts,
} from "@/lib/esim-devices.mjs";

type DirectoryView = "cards" | "list";
type Presentation = "page" | "modal";

type DeviceDirectoryProps = {
  presentation?: Presentation;
  onClose?: () => void;
};

const statusLabels: Record<string, string> = {
  confirmed: "Поддержка подтверждена",
  regional_limitation: "Региональные ограничения",
  needs_verification: "Проверьте точную версию",
};

export default function DeviceDirectory({
  presentation = "page",
  onClose,
}: DeviceDirectoryProps) {
  const [query, setQuery] = useState("");
  const [manufacturerId, setManufacturerId] = useState("all");
  const [view, setView] = useState<DirectoryView>("list");
  const [collapsedManufacturers, setCollapsedManufacturers] = useState<string[]>([]);
  const counts = useMemo(() => getManufacturerCounts(), []);
  const filteredDevices = useMemo(
    () => filterEsimDevices(esimDevices, { query, manufacturerId }),
    [query, manufacturerId],
  );
  const filteredManufacturers = useMemo(
    () =>
      deviceManufacturers
        .filter((manufacturer) => manufacturerId === "all" || manufacturer.id === manufacturerId)
        .map((manufacturer) => ({
          ...manufacturer,
          devices: filteredDevices.filter((device) => device.manufacturerId === manufacturer.id),
        }))
        .filter((manufacturer) => manufacturer.devices.length > 0),
    [filteredDevices, manufacturerId],
  );

  useEffect(() => {
    if (presentation !== "modal") return;
    const previousOverflow = document.body.style.overflow;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose?.();
    };

    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [presentation, onClose]);

  function clearFilters() {
    setQuery("");
    setManufacturerId("all");
  }

  const controls = (
    <div className="deviceDirectoryControls">
      <form className="deviceSearch" onSubmit={(event) => event.preventDefault()} role="search">
        <label className="sr-only" htmlFor={`device-search-${presentation}`}>Поиск по марке, модели или коду модели</label>
        <Search className="deviceSearchIcon" aria-hidden="true" />
        <input
          id={`device-search-${presentation}`}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Введите модель устройства, например: iPhone 15, Galaxy S24, Pixel 9"
          aria-label="Поиск по марке, модели или коду модели"
          autoFocus={presentation === "modal"}
        />
        <button type="submit">Проверить</button>
      </form>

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
          Найдено моделей: <strong>{filteredDevices.length}</strong>
        </p>
        <div className="deviceResultActions">
          <button type="button" className="deviceClearButton" onClick={clearFilters}>
            Сбросить
          </button>
          <div className="deviceViewToggle" role="group" aria-label="Вид списка устройств">
            <button
              type="button"
              className={view === "list" ? "isSelected" : ""}
              aria-pressed={view === "list"}
              onClick={() => setView("list")}
            >
              Список
            </button>
            <button
              type="button"
              className={view === "cards" ? "isSelected" : ""}
              aria-pressed={view === "cards"}
              onClick={() => setView("cards")}
            >
              Карточки
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const listResults = (
    <div className="deviceManufacturerResults">
      {filteredManufacturers.map((manufacturer) => {
        const categories = [...new Set(manufacturer.devices.map((device) => device.category))];

        const isCollapsed = collapsedManufacturers.includes(manufacturer.id);

        return (
          <section className="deviceManufacturerSection" key={manufacturer.id}>
            <header className="deviceManufacturerHeading">
              <div className="deviceManufacturerIdentity">
                <span className={`deviceBrandMark deviceBrand-${manufacturer.id}`} aria-hidden="true">{manufacturer.name === "Google Pixel" ? "G" : manufacturer.name.slice(0, 1)}</span>
                <h3>{manufacturer.name} <span>{counts[manufacturer.id]} моделей</span></h3>
              </div>
              <button
                type="button"
                className="deviceCollapseButton"
                aria-expanded={!isCollapsed}
                aria-label={`${isCollapsed ? "Развернуть" : "Свернуть"} список ${manufacturer.name}`}
                onClick={() => setCollapsedManufacturers((current) => isCollapsed ? current.filter((id) => id !== manufacturer.id) : [...current, manufacturer.id])}
              ><ChevronDown aria-hidden="true" /></button>
            </header>
            {!isCollapsed ? <>
            {categories.map((category) => {
              const devices = manufacturer.devices.filter((device) => device.category === category);
              const notes = [
                ...new Map(
                  devices.map((device) => [`${device.status}:${device.details}`, device]),
                ).values(),
              ];

              return (
                <section className="deviceCategory" key={category}>
                  {categories.length > 1 ? <h4>{category} <span>{devices.length}</span></h4> : null}
                  {notes.map((note) => (
                    <p className="deviceGroupNote" key={`${note.status}:${note.details}`}>
                      <strong>{statusLabels[note.status] ?? statusLabels.needs_verification}</strong>
                      {note.details}
                    </p>
                  ))}
                  <div className="deviceModelGrid">
                    {devices.map((device) => (
                      <a
                        className="deviceModelLink"
                        href={device.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        key={device.id}
                      >
                        <span className="deviceModelName">
                          <span className={`deviceModelStatus deviceModelStatus-${device.status}`} aria-hidden="true">
                            {device.status === "confirmed" ? <Check /> : device.status === "regional_limitation" ? <CircleAlert /> : <CircleHelp />}
                          </span>
                          <span>{device.model}{device.modelCode ? <code>{device.modelCode}</code> : null}</span>
                        </span>
                        <span className="deviceModelArrow" aria-hidden="true">↗</span>
                      </a>
                    ))}
                  </div>
                </section>
              );
            })}
            </> : null}
          </section>
        );
      })}
    </div>
  );

  const cardResults = (
    <div className="deviceCardResults">
      {filteredDevices.map((device) => (
        <article className="deviceCard" key={device.id}>
          <div className="deviceCardHeading">
            <span>{device.manufacturer}</span>
            <span className={`deviceStatus deviceStatus-${device.status}`}>
              {statusLabels[device.status] ?? statusLabels.needs_verification}
            </span>
          </div>
          <h3>{device.model}</h3>
          {device.modelCode ? <p className="deviceCode">Код модели: <code>{device.modelCode}</code></p> : null}
          <p className="deviceDetails">{device.details}</p>
          <a href={device.sourceUrl} target="_blank" rel="noreferrer">
            Официальный источник <span aria-hidden="true">↗</span>
          </a>
        </article>
      ))}
    </div>
  );

  const results = filteredDevices.length
    ? view === "list" ? listResults : cardResults
    : (
      <div className="deviceEmpty" role="status">
        <strong>Устройства не найдены</strong>
        <p>Измените запрос или выберите другого производителя.</p>
        <button type="button" onClick={clearFilters}>Сбросить фильтры</button>
      </div>
    );

  const checkInstructions = (
    <details className="deviceCheckDetails">
      <summary>Как проверить своё устройство</summary>
      <ol>
        <li>Найдите точное название и номер модели в настройках или на коробке и сравните его с вариантом в списке.</li>
        <li>Наберите <code>*#06#</code> или откройте «О телефоне» и проверьте, отображается ли EID.</li>
        <li>В настройках найдите «Добавить eSIM». На iPhone это обычно «Сотовая связь», на Android — «Подключения» или «Сеть и интернет» → «SIM».</li>
        <li>Уточните у оператора поддержку этой eSIM и проверьте, что устройство не заблокировано для других сетей.</li>
      </ol>
      <p>EID и наличие пункта меню — полезные проверки, но окончательно сверяйте региональную версию и тариф у производителя и оператора.</p>
    </details>
  );

  const content = (
    <>
      {controls}
      <div className={presentation === "modal" ? "deviceDirectoryScroll" : ""}>
        {results}
      </div>
      <footer className="deviceDirectoryFooter">
        {checkInstructions}
        <small>
          Список <a href={deviceSourceSnapshotUrl} target="_blank" rel="noreferrer">eSIMari</a> от {deviceSourceSnapshotDate};
          ссылки проверялись {deviceDirectoryCheckedAt}.
          Некоторые страницы не отдали сведения при проверке, такие модели помечены отдельно.
        </small>
      </footer>
    </>
  );

  if (presentation === "modal") {
    return (
      <div
        className="deviceModalBackdrop"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose?.();
        }}
      >
        <section
          className="deviceModal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="device-modal-title"
        >
          <header className="deviceModalHeader">
            <div>
              <h2 id="device-modal-title">Устройства с поддержкой eSIM</h2>
              <p>Найдите точную модель. Поддержка зависит от страны продажи и операторской версии; непроверенные записи отмечены отдельно.</p>
            </div>
            <button type="button" className="deviceModalClose" onClick={onClose} aria-label="Закрыть список устройств">×</button>
          </header>
          {content}
        </section>
      </div>
    );
  }

  return (
    <section className="deviceDirectory" aria-label="Каталог совместимых устройств">
      {content}
    </section>
  );
}
