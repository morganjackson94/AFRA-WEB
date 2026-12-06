"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { captureAttribution, getOrCreateSessionId, sendFunnelBeacon } from "../lib/sessionAttribution";
import { FreePostForm } from "./FreePostForm";
import { X } from "./Icons";

// "Get my free post" that opens the request form in a modal over the current
// page instead of sending people to the homepage (used on /watch, so viewers
// never leave the video). Same cta_click beacon as FreePostLink
// (elementId "free_post_<where>"); the form, server action and lead record
// are exactly the homepage's. Opening pauses any playing video on the page.
// The overlay is portaled to <body> for the same reason as DemoModal's.
export function FreePostModal({
  where,
  className = "",
  children = "Feature my opening",
}: {
  where: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    // Cursor in the first field once the dialog is painted.
    const id = window.setTimeout(() => document.getElementById("free-post-restaurant")?.focus(), 50);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(id);
    };
  }, [open]);

  function openModal() {
    const sessionId = getOrCreateSessionId();
    const attribution = captureAttribution();
    sendFunnelBeacon({ sessionId, eventType: "cta_click", step: 0, elementId: `free_post_${where}`, attribution });
    document.querySelectorAll("video").forEach((v) => v.pause());
    setOpen(true);
  }

  const overlay = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Get your opening featured, free"
      className="fixed inset-0 z-[100] flex h-dvh w-screen items-center justify-center overflow-y-auto bg-[rgba(18,18,30,.6)] p-5 backdrop-blur-[2px]"
      onClick={(e) => e.target === e.currentTarget && setOpen(false)}
    >
      <div className="relative w-full max-w-[560px]">
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close"
          className="absolute -top-10 right-0 grid size-8 place-items-center rounded-full text-bg/90 transition hover:text-bg"
        >
          <X className="size-5" />
        </button>
        <FreePostForm />
      </div>
    </div>
  );

  return (
    <>
      <button type="button" onClick={openModal} className={className}>
        {children}
      </button>
      {open && typeof document !== "undefined" ? createPortal(overlay, document.body) : null}
    </>
  );
}
