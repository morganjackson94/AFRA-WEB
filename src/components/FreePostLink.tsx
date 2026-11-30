"use client";

import type { ReactNode } from "react";
import { FREE_POST_MAILTO } from "../lib/freePost";
import { captureAttribution, getOrCreateSessionId, sendFunnelBeacon } from "../lib/sessionAttribution";

// Every "get my free post" button on the site. Same cta_click beacon as
// CTA.tsx, told apart by elementId ("free_post_<where>"), so the funnel can
// count free-post requests by placement now that pricing has moved to the
// sales call.
const STYLES = {
  accent: "border border-accent bg-accent text-accent-ink",
  ink: "border border-ink bg-ink text-bg",
  outline: "border border-line-strong bg-transparent text-ink hover:bg-cream",
} as const;

export function FreePostLink({
  where,
  size = "base",
  tone = "accent",
  className = "",
  children = "Get my free post",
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
    <a
      href={FREE_POST_MAILTO}
      onClick={() => {
        const sessionId = getOrCreateSessionId();
        const attribution = captureAttribution();
        sendFunnelBeacon({ sessionId, eventType: "cta_click", step: 0, elementId: `free_post_${where}`, attribution });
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
    </a>
  );
}
