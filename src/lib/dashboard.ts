// Presentation logic for the dashboard. This reads the gate booleans + readiness
// state that evaluateReadiness() already produced and persisted on the Role — it
// does NOT recompute gates. Its whole job is to turn that honest state into copy
// without blurring "ready" (configured, NOT accepting applicants) into "live".

import { FREE_CANDIDATE_CAP } from "./billing";
import { annualPriceCentsFor, annualPriceParenthetical, formatDollars } from "./pricing";

/** "$4,788/year (about $399 a month, covering up to 3 locations)" for this
 *  operator's location count (null = pre-location-pricing operator). */
export function yearlyPriceLabel(locationCount: number | null | undefined): string {
  return `${formatDollars(annualPriceCentsFor(locationCount))}/year (${annualPriceParenthetical(locationCount)})`;
}

export type GateState = {
  readinessState: string; // "pending" | "ready" | "live"
  gatePlatform: boolean;
  gateCalendar: boolean;
  gateTemplate: boolean;
  gateBilling: boolean;
};

export type PendingItem = { key: string; label: string; cta: string };

export type ReadinessDisplay = {
  /** "live" only when truly live; "setup" otherwise. Drives badge color/wording. */
  tone: "live" | "setup";
  /** Whether candidates can actually reach this operator right now. */
  acceptingApplicants: boolean;
  headline: string;
  subtext: string;
  /** What still has to happen before going live (empty when live). */
  pending: PendingItem[];
};

/** The unmet gates, in the order an operator should tackle them. */
function pendingItems(g: GateState): PendingItem[] {
  const items: PendingItem[] = [];
  if (!g.gateTemplate) {
    items.push({ key: "template", label: "Hiring post isn't finished", cta: "Finish hiring post" });
  }
  if (!g.gatePlatform) {
    items.push({ key: "platform", label: "Instagram isn't connected", cta: "Connect Instagram" });
  }
  if (!g.gateCalendar) {
    items.push({ key: "calendar", label: "Calendar isn't connected", cta: "Connect calendar" });
  }
  if (!g.gateBilling) {
    items.push({ key: "billing", label: "Billing isn't active", cta: "Add billing" });
  }
  return items;
}

/**
 * Map honest gate state to operator-facing copy. The critical contract:
 *   - "live"  -> and ONLY "live" -> says "You're live — accepting applicants".
 *   - "ready" -> "Almost there — finishing setup" and explicitly NOT accepting.
 *   - else    -> "Finish setup".
 */
export function describeReadiness(g: GateState): ReadinessDisplay {
  if (g.readinessState === "live") {
    return {
      tone: "live",
      acceptingApplicants: true,
      headline: "You're live — accepting applicants",
      subtext: "Your hiring link is active and candidates can reach you.",
      pending: [],
    };
  }

  if (g.readinessState === "ready") {
    return {
      tone: "setup",
      acceptingApplicants: false,
      headline: "Almost there — finishing setup",
      subtext:
        "You're not accepting applicants yet. A few things still need to connect before you go live.",
      pending: pendingItems(g),
    };
  }

  // "pending" / anything else — setup not yet configured.
  return {
    tone: "setup",
    acceptingApplicants: false,
    headline: "Finish setup",
    subtext: "Let's get your hiring post ready so you can go live.",
    pending: pendingItems(g),
  };
}

/** Operator-facing billing summary copy from billingStatus + plan. `extra` is
 *  only meaningful for the founding-annual plan's "trialing" state — the
 *  other plan/status combinations ignore it. */
export function describeBilling(
  billingStatus: string,
  plan: string = "monthly",
  extra?: {
    screenedCandidateCount?: number;
    trialEndsAt?: Date | null;
    subscriptionCancelAt?: Date | null;
    /** 30-day guarantee deadline (null for pre-guarantee signups). */
    guaranteeEndsAt?: Date | null;
    guaranteeRefundedAt?: Date | null;
    /** Exact location count (null = signed up before location pricing). */
    locationCount?: number | null;
  },
): { label: string; detail: string } {
  if (plan === "founding_annual") {
    switch (billingStatus) {
      case "trialing": {
        const used = extra?.screenedCandidateCount ?? 0;
        if (extra?.trialEndsAt) {
          const endsOn = extra.trialEndsAt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
          return {
            label: "Trial ending",
            detail: `You've reached ${FREE_CANDIDATE_CAP} screened candidates. Your trial ends ${endsOn}, then ${yearlyPriceLabel(extra?.locationCount)}. Cancel before then and you won't be charged.`,
          };
        }
        const deadline = extra?.guaranteeEndsAt;
        if (deadline) {
          const byDate = deadline.toLocaleDateString("en-US", { month: "short", day: "numeric" });
          return {
            label: "Trial",
            detail: `${used} of ${FREE_CANDIDATE_CAP} screened candidates. Nothing more is charged until 3 days after your ${FREE_CANDIDATE_CAP}th. If you don't reach ${FREE_CANDIDATE_CAP} by ${byDate}, we refund your $149 and cancel. Once you have your ${FREE_CANDIDATE_CAP}, it's ${yearlyPriceLabel(extra?.locationCount)}.`,
          };
        }
        // Pre-guarantee signups: still on the original 60-day trial.
        return {
          label: "Trial",
          detail: `${used} of ${FREE_CANDIDATE_CAP} screened candidates. Nothing more is charged until 3 days after your ${FREE_CANDIDATE_CAP}th, or the end of your 60-day trial, whichever comes first. Then ${yearlyPriceLabel(extra?.locationCount)}.`,
        };
      }
      case "active":
        if (extra?.subscriptionCancelAt) {
          const until = extra.subscriptionCancelAt.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          });
          return {
            label: "Canceled",
            detail: `Your subscription won't renew. You keep full access until ${until}, and you won't be charged again.`,
          };
        }
        return { label: "Active", detail: `${yearlyPriceLabel(extra?.locationCount)}, billed annually.` };
      case "past_due":
        return { label: "Payment failed", detail: "Update your card to keep your plan active." };
      case "trial_pending":
        return { label: "Payment pending", detail: "Complete checkout ($149 setup fee, charged today) to start your trial." };
      case "canceled":
        if (extra?.guaranteeRefundedAt) {
          return {
            label: "Refunded",
            detail: `We didn't reach ${FREE_CANDIDATE_CAP} screened candidates in 30 days, so we refunded your $149 and canceled. Nothing else will be charged.`,
          };
        }
        return { label: "Canceled", detail: "Your subscription has been canceled." };
      default:
        return { label: "No plan", detail: "No active subscription." };
    }
  }
  switch (billingStatus) {
    case "trialing":
      return { label: "Free trial", detail: "2-week trial active — $199/mo per location after." };
    case "active":
      return { label: "Active", detail: "$199/mo per location." };
    case "past_due":
      return { label: "Payment failed", detail: "Update your card to keep your plan active." };
    case "canceled":
      return { label: "Canceled", detail: "Your subscription has been canceled." };
    case "trial_pending":
      return { label: "Setting up", detail: "Finishing billing setup." };
    default:
      return { label: "No plan", detail: "No active subscription." };
  }
}

/** Location-scoped hiring link. MUST carry location_id so routing works later. */
export function hiringLinkFor(locationId: string, baseUrl: string): string {
  return `${baseUrl.replace(/\/$/, "")}/apply?location_id=${encodeURIComponent(locationId)}`;
}

/**
 * True while an operator in a guarantee-era trial would still get the $149
 * back automatically by waiting (under the cap, deadline not yet passed, not
 * already refunded). Drives the cancel screen's honest "you don't need to
 * cancel" note. Same eligibility as honorGuarantee (activation.ts).
 */
export function guaranteeRefundStillAhead(
  op: {
    billingStatus: string;
    guaranteeEndsAt: Date | null;
    guaranteeRefundedAt: Date | null;
    trialCapReachedAt: Date | null;
    screenedCandidateCount: number;
  },
  now: Date = new Date(),
): boolean {
  return (
    op.billingStatus === "trialing" &&
    op.guaranteeEndsAt !== null &&
    op.guaranteeEndsAt.getTime() > now.getTime() &&
    !op.guaranteeRefundedAt &&
    !op.trialCapReachedAt &&
    op.screenedCandidateCount < FREE_CANDIDATE_CAP
  );
}
