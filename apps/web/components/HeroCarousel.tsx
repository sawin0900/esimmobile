"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const slides = [
  {
    image: "/images/hero.jpg",
    eyebrow: "eSIM для международных поездок",
    title: "Интернет в путешествии.",
    accent: "Связь без границ.",
    description: "Подключайтесь к мобильному интернету в более чем 200 странах — быстро, удобно и без роуминга.",
  },
  {
    image: "/images/tokyo.jpg",
    eyebrow: "Тарифы для Азии",
    title: "Оставайтесь на связи.",
    accent: "Даже за тысячи километров.",
    description: "Готовые eSIM-пакеты для Японии, Таиланда и других популярных направлений.",
  },
  {
    image: "/images/maldives.jpg",
    eyebrow: "Путешествуйте свободнее",
    title: "Интернет с первого дня.",
    accent: "Без поиска местной SIM.",
    description: "Активируйте eSIM до выезда и подключайтесь сразу после посадки.",
  },
  {
    image: "/images/mountains.jpg",
    eyebrow: "Для любых маршрутов",
    title: "Связь в любой точке.",
    accent: "Горы, города и побережья.",
    description: "Выберите подходящий объём интернета и управляйте eSIM прямо с телефона.",
  },
];

export default function HeroCarousel() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStart = useRef<number | null>(null);

  const goTo = (index: number) => setActive((index + slides.length) % slides.length);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % slides.length);
    }, 15000);
    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <section
      className="heroSection heroCarousel"
      aria-roledescription="carousel"
      aria-label="Рекламные предложения eSIM Mobile"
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
              <Link href="/catalog" className="heroCatalogButton">Выбрать eSIM</Link>
              <Link href="/#how" className="heroTextLink">Как это работает <span>→</span></Link>
            </div>
          </div>
          <div className="heroStats">
            <div><strong>200+</strong><span>стран</span></div>
            <div><strong>24/7</strong><span>поддержка</span></div>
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
