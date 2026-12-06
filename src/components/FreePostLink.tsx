"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { captureAttribution, getOrCreateSessionId, sendFunnelBeacon } from "../lib/sessionAttribution";

// Every "get my free post" button on the site. They all lead to the request
// form (#free-post on the homepage); on the homepage itself the click scrolls
// there smoothly and puts the cursor in the first field. Same cta_click beacon
// as CTA.tsx, told apart by elementId ("free_post_<where>").
const STYLES = {
  accent: "border border-accent-edge bg-accent text-accent-ink",
  ink: "border border-ink bg-ink text-bg",
  outline: "border border-line-strong bg-transparent text-ink hover:bg-cream",
} as const;

export function FreePostLink({
  where,
  size = "base",
  tone = "accent",
  className = "",
  children = "Feature my opening",
  bare = false,
}: {
  where: string;
  size?: "base" | "lg";
  tone?: keyof typeof STYLES;
  className?: string;
  children?: ReactNode;
  // bare: no button styling (for the offer bar, which styles itself).
  bare?: boolean;
}) {
  return (
    <Link
      href="/#free-post"
      onClick={(e) => {
        const sessionId = getOrCreateSessionId();
        const attribution = captureAttribution();
        sendFunnelBeacon({ sessionId, eventType: "cta_click", step: 0, elementId: `free_post_${where}`, attribution });
        const target = document.getElementById("free-post");
        if (!target) return;
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        history.replaceState(null, "", "#free-post");
        window.setTimeout(() => document.getElementById("free-post-restaurant")?.focus({ preventScroll: true }), 700);
      }}
      className={
        bare
          ? className
          : `inline-flex items-center justify-center rounded-full font-medium transition duration-150 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:scale-[0.98] ${STYLES[tone]} ${
              size === "lg" ? "px-8 py-4 text-base" : "px-5 py-2.5 text-[14.5px]"
            } ${className}`
      }
    >
      {children}
    </Link>
  );
}
