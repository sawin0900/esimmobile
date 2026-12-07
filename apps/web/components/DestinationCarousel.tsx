"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { PointerEvent, WheelEvent } from "react";

export type Destination = {
  name: string;
  code: string;
  image: string;
};

export default function DestinationCarousel({ destinations }: { destinations: Destination[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({ active: false, startX: 0, scrollLeft: 0, moved: false });
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(destinations.length > 0);

  const updateArrows = () => {
    const track = trackRef.current;
    if (!track) return;
    setCanPrev(track.scrollLeft > 4);
    setCanNext(track.scrollLeft + track.clientWidth < track.scrollWidth - 4);
  };

  useEffect(() => {
    updateArrows();
    window.addEventListener("resize", updateArrows);
    return () => window.removeEventListener("resize", updateArrows);
  }, [destinations]);

  const scrollByCard = (direction: -1 | 1) => {
    const track = trackRef.current;
    const card = track?.querySelector<HTMLElement>(".destinationCard");
    if (!track || !card) return;
    const gap = 14;
    track.scrollBy({ left: direction * (card.offsetWidth + gap), behavior: "smooth" });
  };

  const handleWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    event.preventDefault();
    trackRef.current?.scrollBy({ left: event.deltaY, behavior: "smooth" });
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    if (!track) return;
    dragRef.current = { active: true, startX: event.clientX, scrollLeft: track.scrollLeft, moved: false };
    track.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    const drag = dragRef.current;
    if (!track || !drag.active) return;
    const distance = event.clientX - drag.startX;
    if (Math.abs(distance) > 5) drag.moved = true;
    track.scrollLeft = drag.scrollLeft - distance;
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    if (track?.hasPointerCapture(event.pointerId)) track.releasePointerCapture(event.pointerId);
    dragRef.current.active = false;
  };

  if (destinations.length === 0) return null;

  return (
    <div className="destinationCarousel">
      <button
        type="button"
        className="destinationArrow destinationArrowPrev"
        aria-label="Предыдущие направления"
        disabled={!canPrev}
        onClick={() => scrollByCard(-1)}
      >
        <span>‹</span>
      </button>
      <div
        ref={trackRef}
        className="destinationTrack"
        onScroll={updateArrows}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onClickCapture={(event) => {
          if (dragRef.current.moved) {
            event.preventDefault();
            dragRef.current.moved = false;
          }
        }}
      >
        {destinations.map((destination) => (
          <Link
            key={destination.name}
            href={`/catalog?q=${encodeURIComponent(destination.name)}`}
            className="destinationCard"
            draggable={false}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={destination.image} alt={destination.name} draggable={false} />
            <div className="destinationOverlay" />
            <div className="destinationMeta">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="destinationFlag" src={`/flags/${destination.code}.svg`} alt="" draggable={false} />
              <strong>{destination.name}</strong>
            </div>
          </Link>
        ))}
      </div>
      <button
        type="button"
        className="destinationArrow destinationArrowNext"
        aria-label="Следующие направления"
        disabled={!canNext}
        onClick={() => scrollByCard(1)}
      >
        <span>›</span>
      </button>
    </div>
  );
}
