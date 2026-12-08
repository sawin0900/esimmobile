"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const slides = [
  {
    image: "/images/hero.jpg",
    eyebrow: "Каталог eSIM для путешествий",
    title: "Каталог eSIM",
    accent: "для поездок.",
    description: "Посмотрите, какие направления и тарифы представлены в каталоге.",
  },
  {
    image: "/images/tokyo.jpg",
    eyebrow: "Выбор направления",
    title: "Найдите страну",
    accent: "в каталоге.",
    description: "Состав направлений определяется тарифами, представленными в каталоге.",
  },
  {
    image: "/images/maldives.jpg",
    eyebrow: "Условия тарифов",
    title: "Сравните условия",
    accent: "перед поездкой.",
    description: "В карточках указаны зона действия, объём трафика и срок действия — если эти сведения предоставлены поставщиком.",
  },
  {
    image: "/images/mountains.jpg",
    eyebrow: "Информация о сайте",
    title: "Сайт пока в разработке.",
    accent: "Заказы недоступны.",
    description: "Заказать и оплатить тариф пока нельзя. Страницы документов опубликованы в виде черновиков.",
  },
];

export default function HeroCarousel() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStart = useRef<number | null>(null);

  const goTo = (index: number) => setActive((index + slides.length) % slides.length);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % slides.length);
    }, 15000);
    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <section
      className="heroSection heroCarousel"
      aria-roledescription="carousel"
      aria-label="Информация о черновом каталоге eSIM Mobile"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(event) => { touchStart.current = event.touches[0].clientX; }}
      onTouchEnd={(event) => {
        if (touchStart.current === null) return;
        const distance = touchStart.current - event.changedTouches[0].clientX;
        if (Math.abs(distance) > 45) goTo(active + (distance > 0 ? 1 : -1));
        touchStart.current = null;
      }}
    >
      {slides.map((slide, index) => (
        <article
          key={slide.title}
          className={`heroSlide ${index === active ? "isActive" : ""}`}
          aria-hidden={index !== active}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="heroSlideImage" src={slide.image} alt="" />
          <div className="heroShade" />
          <div className="heroContent">
            <div className="eyebrow"><span /> {slide.eyebrow}</div>
            <h1>{slide.title}<br /><span>{slide.accent}</span></h1>
            <p>{slide.description}</p>
            <div className="heroActions">
              <Link href="/catalog" className="heroCatalogButton">Открыть каталог</Link>
              <Link href="/#how" className="heroTextLink">Как выбрать тариф <span>→</span></Link>
            </div>
          </div>
        </article>
      ))}

      <button className="carouselArrow carouselArrowPrev" type="button" aria-label="Предыдущий слайд" onClick={() => goTo(active - 1)}>
        <span>‹</span>
      </button>
      <button className="carouselArrow carouselArrowNext" type="button" aria-label="Следующий слайд" onClick={() => goTo(active + 1)}>
        <span>›</span>
      </button>

      <div className="carouselDots" role="tablist" aria-label="Выбор слайда">
        {slides.map((slide, index) => (
          <button
            key={slide.title}
            type="button"
            role="tab"
            aria-label={`Перейти к слайду ${index + 1}`}
            aria-selected={index === active}
            className={index === active ? "isActive" : ""}
            onClick={() => goTo(index)}
          />
        ))}
      </div>
    </section>
  );
}
