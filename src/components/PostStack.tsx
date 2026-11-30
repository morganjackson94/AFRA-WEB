"use client";

import Image from "next/image";
import { useRef, useState } from "react";

// The free-post showcase: a fanned stack of hiring posts you can swipe (touch
// or mouse drag), click a side card, or step with the arrows / arrow keys.
// The front card is always the one the caption describes. Pure CSS
// transforms, so it costs nothing until someone touches it.
export type StackPost = { src: string; w: number; h: number; alt: string; caption: string };

// Slot geometry: front, right, left (by offset from the front index).
const SLOTS = [
  { x: "0%", r: 0, s: 1, z: 30, o: 1 },
  { x: "46%", r: 7, s: 0.9, z: 20, o: 1 },
  { x: "-46%", r: -7, s: 0.9, z: 10, o: 1 },
];

export function PostStack({ posts }: { posts: StackPost[] }) {
  const [front, setFront] = useState(0);
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; id: number } | null>(null);
  const dragged = useRef(false);
  const n = posts.length;
  const go = (step: number) => setFront((f) => (f + step + n) % n);

  const onDown = (e: React.PointerEvent) => {
    start.current = { x: e.clientX, id: e.pointerId };
    dragged.current = false;
    setDragging(true);
  };
  const onMove = (e: React.PointerEvent) => {
    if (start.current?.id === e.pointerId) setDx(e.clientX - start.current.x);
  };
  const onUp = (e: React.PointerEvent) => {
    if (start.current?.id !== e.pointerId) return;
    const moved = e.clientX - start.current.x;
    start.current = null;
    setDragging(false);
    dragged.current = Math.abs(moved) > 4;
    setDx(0);
    if (moved < -50) go(1);
    else if (moved > 50) go(-1);
  };

  return (
    <figure>
      <div
        role="group"
        aria-roledescription="carousel"
        aria-label="Example hiring posts"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(1);
          if (e.key === "ArrowLeft") go(-1);
        }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerLeave={onUp}
        className="relative mx-auto aspect-[3/2] w-full max-w-[560px] cursor-grab touch-pan-y select-none outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-ink/40 rounded-2xl"
      >
        {posts.map((p, i) => {
          const slot = SLOTS[(i - front + n) % n] ?? SLOTS[SLOTS.length - 1];
          const isFront = slot === SLOTS[0];
          const drag = isFront ? dx : 0;
          return (
            <div
              key={p.src}
              onClick={() => {
                if (dragged.current) return;
                if (slot === SLOTS[1]) go(1);
                if (slot === SLOTS[2]) go(-1);
              }}
              aria-hidden={!isFront}
              className="absolute left-1/2 top-0 w-[50%] overflow-hidden rounded-xl ring-1 ring-black/5"
              style={{
                zIndex: slot.z,
                transform: `translateX(calc(-50% + ${slot.x} + ${drag}px)) rotate(${slot.r + drag / 30}deg) scale(${slot.s})`,
                transformOrigin: "50% 100%",
                transition: dragging ? "none" : "transform 520ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 520ms",
                boxShadow: isFront ? "0 28px 60px rgba(38,38,63,0.28)" : "0 18px 40px rgba(38,38,63,0.16)",
              }}
            >
              <Image src={p.src} alt={p.alt} width={p.w} height={p.h} sizes="280px" draggable={false} className="pointer-events-none h-auto w-full" />
            </div>
          );
        })}
      </div>
      <figcaption className="mt-6 flex items-center justify-center gap-4 text-[13px] text-ink-soft">
        <button type="button" onClick={() => go(-1)} aria-label="Previous post" className="grid size-8 place-items-center rounded-full border border-line-strong text-ink transition hover:bg-card">
          ←
        </button>
        <span aria-live="polite" className="min-w-[24ch] text-center">{posts[front].caption}</span>
        <button type="button" onClick={() => go(1)} aria-label="Next post" className="grid size-8 place-items-center rounded-full border border-line-strong text-ink transition hover:bg-card">
          →
        </button>
      </figcaption>
    </figure>
  );
}
