"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Play, X } from "../components/Icons";
import { VSL_CAPTIONS, VSL_POSTER, VSL_SRC } from "../lib/vsl";


// The overlay is portaled to <body> so it escapes transformed / will-change
// ancestors (e.g. the Reveal wrappers), which would otherwise become the
// containing block for `fixed` and clip the scrim short of the viewport.

export function DemoModal({ variant = "ghost" }: { variant?: "ghost" | "poster" | "phone" }) {
  const [open, setOpen] = useState(false);
  const [previewInView, setPreviewInView] = useState(false);
  const previewRef = useRef<HTMLVideoElement>(null);
  const posterRef = useRef<HTMLButtonElement>(null);

  // Lock background scroll while open.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // The poster preview loads/plays real video the moment it's mounted — fine
  // for the modal (opened deliberately), wasteful for the "poster" thumbnail,
  // which used to autoplay ~600KB of video on every page load regardless of
  // whether it was ever scrolled to. Gate it behind IntersectionObserver so
  // the <video> (and its network request) doesn't exist in the DOM until the
  // section is actually visible.
  useEffect(() => {
    if (variant !== "poster") return;
    const el = posterRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      const id = requestAnimationFrame(() => setPreviewInView(true));
      return () => cancelAnimationFrame(id);
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setPreviewInView(true);
          io.disconnect();
        }
      },
      { rootMargin: "200px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [variant]);

  // Poster preview: starts from the video's midpoint (computed from actual
  // duration, not a hardcoded timestamp, so it stays correct if the file
  // changes) and loops from there — not from the top — so the thumbnail
  // always shows a moment of real product, not the cold open.
  function seekToMiddle() {
    const v = previewRef.current;
    if (v && v.duration) v.currentTime = v.duration / 2;
  }
  function loopFromMiddle() {
    const v = previewRef.current;
    if (!v) return;
    seekToMiddle();
    v.play().catch(() => {});
  }

  const overlay = (
    <div
      className="fixed inset-0 z-[100] flex h-dvh w-screen items-center justify-center bg-[rgba(18,18,30,.85)] p-6"
      onClick={(e) => e.target === e.currentTarget && setOpen(false)}
    >
      <div className="relative aspect-video w-full max-w-[880px] overflow-hidden rounded-2xl bg-[#1e1e33]">
        <button
          onClick={() => setOpen(false)}
          className="absolute -top-11 right-0 flex items-center gap-1.5 text-sm text-ink"
        >
          <X className="size-4" /> Close
        </button>
        {open && (
          <video
            src={VSL_SRC}
            poster={VSL_POSTER}
            controls
            autoPlay
            playsInline
            className="size-full"
          >
            <track kind="captions" src={VSL_CAPTIONS} srcLang="en" label="English" />
          </video>
        )}
      </div>
    </div>
  );

  return (
    <>
      {variant === "phone" ? (
        // The hero phone: the phone from the video itself (cut from
        // afra-vsl-2027.mp4, 0:41 to 1:16 — the DM, from the first reply — 1.25x, muted loop). Tapping it opens
        // the full demo. The crop is the phone's exact bounds; the elliptical
        // radius matches the phone's own corners so no video background shows.
        // Square warm-grey backdrop (the old hero card's #c1bcb7), the phone
        // centered at 43% of its width. The whole card is the play button.
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Play the 2-minute demo"
          className="group mx-auto grid aspect-square w-full max-w-[420px] cursor-pointer place-items-center rounded-[2.5rem] bg-[#c1bcb7] lg:mx-0 lg:max-w-none lg:w-[560px]"
        >
          <video
            src="/hero-phone-vsl.mp4"
            poster="/hero-phone-vsl.jpg"
            autoPlay
            loop
            muted
            playsInline
            aria-hidden="true"
            className="block h-auto w-[43%] rounded-[16%/7.8%] [filter:drop-shadow(0_24px_36px_rgba(38,38,63,0.28))] transition-transform duration-300 group-hover:scale-[1.02]"
          />
        </button>
      ) : variant === "ghost" ? (
        <button
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl border border-line-strong px-6 py-3.5 text-base font-medium hover:border-ink"
        >
          <Play className="size-4" /> Watch the demo
        </button>
      ) : (
        <button
          ref={posterRef}
          onClick={() => setOpen(true)}
          className="group relative aspect-video w-full cursor-pointer overflow-hidden rounded-2xl border border-line-strong bg-[#1e1e33]"
        >
          {previewInView && (
            <video
              ref={previewRef}
              src={VSL_SRC}
              muted
              autoPlay
              loop={false}
              playsInline
              preload="auto"
              onLoadedMetadata={seekToMiddle}
              onEnded={loopFromMiddle}
              className="absolute inset-0 size-full object-cover"
            />
          )}
          {/* Scrim keeps the play button + text legible over live footage. */}
          <div className="absolute inset-0 grid place-items-center bg-[#1e1e33]/45">
            {/* A cream play button on the dark poster — this poster's single accent moment. */}
            <span className="grid size-[74px] place-items-center rounded-full bg-bg transition-transform group-hover:scale-105">
              <Play className="ml-1 size-7 text-ink" />
            </span>
          </div>
          <span className="absolute right-4 top-4 rounded-full border border-line-strong bg-cream px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink">
            Demo
          </span>
          {/* Pinned light: this caption sits on the dark video scrim, not the page ground. */}
          <span className="absolute bottom-4 left-4 text-left text-[#f0e8d8]">
            <b className="block text-[15px] font-semibold">How AFRA works</b>
            <span className="text-[12.5px] text-[#c2bbaa]">
              From an Instagram comment to a candidate booking their interview
            </span>
          </span>
        </button>
      )}

      {open && typeof document !== "undefined" ? createPortal(overlay, document.body) : null}
    </>
  );
}
