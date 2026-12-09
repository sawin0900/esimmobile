"use client";

import { useState } from "react";
import DeviceDirectory from "@/components/DeviceDirectory";

export default function DeviceCompatibilityLauncher() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <section className="deviceCompatibilityPromo" aria-labelledby="device-promo-title">
        <div>
          <h2 id="device-promo-title">Подойдёт ли ваше устройство?</h2>
          <p>Найдите модель в списке и проверьте особенности её версии перед покупкой.</p>
        </div>
        <div className="devicePromoAction">
          <div className="devicePromoBrands" aria-label="Популярные марки">
            <span>Apple</span>
            <span>Samsung</span>
            <span>Google Pixel</span>
          </div>
          <button type="button" onClick={() => setIsOpen(true)}>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <rect x="5.5" y="2" width="9" height="16" rx="1.7" />
              <path d="M8.5 15.3h3" />
            </svg>
            Открыть список устройств <span aria-hidden="true">↗</span>
          </button>
        </div>
      </section>
      {isOpen ? (
        <DeviceDirectory presentation="modal" onClose={() => setIsOpen(false)} />
      ) : null}
    </>
  );
}
