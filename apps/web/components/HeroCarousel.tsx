"use client";

import Link from "next/link";

const quickDestinations = [
  { label: "Турция", query: "Турция" },
  { label: "ОАЭ", query: "ОАЭ" },
  { label: "Таиланд", query: "Таиланд" },
  { label: "Европа", query: "Европа" },
];

export default function HeroCarousel() {
  return (
    <section className="heroSection heroShowcase" aria-labelledby="home-hero-title">
      <div className="heroShowcaseImage" aria-hidden="true" />
      <div className="heroShowcaseShade" aria-hidden="true" />
      <div className="heroShowcaseContent">
        <span className="heroShowcaseEyebrow">
          <span className="heroShowcaseDot" />
          eSIM MOBILE · КАТАЛОГ НАПРАВЛЕНИЙ
        </span>
        <h1 id="home-hero-title">
          Интернет для путешествий.
          <span> Выберите своё направление.</span>
        </h1>
        <p>
          Сравните доступные eSIM по странам, объёму интернета и сроку действия.
          Сейчас сайт работает в ознакомительном режиме — оформление и оплата отключены.
        </p>
        <div className="heroShowcaseActions">
          <Link href="/catalog" className="heroShowcasePrimary">
            Перейти в каталог <span aria-hidden="true">→</span>
          </Link>
          <Link href="/how-to-install-esim" className="heroShowcaseSecondary">
            Как работает eSIM
          </Link>
        </div>
        <div className="heroShowcaseQuickLinks" aria-label="Популярные направления">
          <span>Популярные направления:</span>
          {quickDestinations.map((destination) => (
            <Link key={destination.query} href={`/catalog?q=${encodeURIComponent(destination.query)}`}>
              {destination.label}
            </Link>
          ))}
        </div>
      </div>
      <div className="heroShowcaseNote">
        <span className="heroShowcaseNoteIcon" aria-hidden="true">◎</span>
        <div>
          <strong>Выбирайте осознанно</strong>
          <span>Условия каждого тарифа — в его карточке</span>
        </div>
      </div>
    </section>
  );
}
