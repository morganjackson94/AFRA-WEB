import type { PrismaClient } from "../generated/prisma/client";
import { ICP_MIN_LOCATIONS, MAX_LOCATIONS } from "./pricing";

// The ICP floor (December 2026). AFRA sells to restaurant groups with at
// least ICP_MIN_LOCATIONS locations. Small operators churn structurally
// (closures, hire-once-and-done) and cost the most to serve under the free
// post + paid-ads + guarantee offer, so:
//
// - Self-serve checkout (the wizard) is closed below the floor. Those
//   operators get the free hiring post and a call instead.
// - An AE can close one below the floor ONLY as a high-trust exception: the
//   operator's Instagram has 10k+ followers (the Sandoitchi profile), and the
//   AE's exceptions stay at or under 1 in EXCEPTION_RATIO_DENOMINATOR of their
//   closes. Exception closes are flagged (Operator.icpException) and are not
//   commission-eligible.

/** At most 1 in this many of an AE's closes may be below-floor exceptions. */
export const EXCEPTION_RATIO_DENOMINATOR = 5;
/** Closes older than this don't count toward the exception ratio. */
export const EXCEPTION_WINDOW_DAYS = 180;
/** The follower band an exception requires (qualification.ts FOLLOWER_BANDS). */
export const EXCEPTION_FOLLOWER_BAND = "10k_plus";

/** A whole number of locations from 1 to MAX_LOCATIONS, else null. */
export function parseLocationCount(raw: unknown): number | null {
  const s = String(raw ?? "").trim();
  if (!/^\d{1,4}$/.test(s)) return null;
  const n = Number(s);
  return n >= 1 && n <= MAX_LOCATIONS ? n : null;
}

export function isBelowIcpFloor(locationCount: number): boolean {
  return locationCount < ICP_MIN_LOCATIONS;
}

/** The LOCATION_BUCKETS value (qualification.ts) an exact count falls in. */
export function bucketForCount(n: number): string {
  if (n <= 2) return "1-2";
  if (n <= 5) return "3-5";
  if (n <= 10) return "6-10";
  if (n <= 15) return "11-15";
  return "16+";
}

/** Inclusive [min, max] exact counts a bucket allows; max null = no upper bound. */
export function countRangeForBucket(bucket: string): { min: number; max: number | null } | null {
  switch (bucket) {
    case "1-2":
      return { min: 1, max: 2 };
    case "3-5":
      return { min: 3, max: 5 };
    case "6-10":
      return { min: 6, max: 10 };
    case "11-15":
      return { min: 11, max: 15 };
    case "16+":
      return { min: 16, max: null };
    default:
      return null;
  }
}

/** AE ids allowed to close exceptions without the ratio cap (comma-separated
 *  ICP_EXCEPTION_UNCAPPED_AES, e.g. "morgan"). Empty by default. */
function uncappedAes(): Set<string> {
  return new Set(
    String(process.env.ICP_EXCEPTION_UNCAPPED_AES ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

export type ExceptionCheck = { ok: true } | { ok: false; error: string };

/** Pure ratio rule: would one more exception keep this AE at or under 1 in N? */
export function exceptionFitsRatio(closes: number, exceptions: number): boolean {
  return (exceptions + 1) * EXCEPTION_RATIO_DENOMINATOR <= closes + 1;
}

/** Whether an AE may close this below-floor operator as an exception. */
export async function checkAeException(
  prisma: PrismaClient,
  aeRef: string,
  args: { followerBand: string; exceptionRequested: boolean },
  now: Date = new Date(),
): Promise<ExceptionCheck> {
  if (!args.exceptionRequested) {
    return {
      ok: false,
      error: `AFRA is for groups with ${ICP_MIN_LOCATIONS}+ locations. Offer the free hiring post instead, or tick the exception box if they qualify.`,
    };
  }
  if (args.followerBand !== EXCEPTION_FOLLOWER_BAND) {
    return {
      ok: false,
      error: `Exceptions need 10k+ Instagram followers. Offer the free hiring post instead.`,
    };
  }
  if (uncappedAes().has(aeRef)) return { ok: true };

  const since = new Date(now.getTime() - EXCEPTION_WINDOW_DAYS * 24 * 60 * 60 * 1000);
  const where = {
    sourceAe: aeRef,
    createdAt: { gte: since },
    billingStatus: { notIn: ["none", "trial_pending"] },
  };
  const [closes, exceptions] = await Promise.all([
    prisma.operator.count({ where }),
    prisma.operator.count({ where: { ...where, icpException: true } }),
  ]);
  if (!exceptionFitsRatio(closes, exceptions)) {
    return {
      ok: false,
      error: `Exceptions are capped at 1 in ${EXCEPTION_RATIO_DENOMINATOR} of your closes (you have ${closes} closes, ${exceptions} exceptions in the last ${EXCEPTION_WINDOW_DAYS} days). Pass this one to Morgan.`,
    };
  }
  return { ok: true };
}
