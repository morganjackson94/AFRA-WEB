// AFRA's price list and the location-pricing math. Pure (no Stripe import),
// so client components (the wizard, the AE form) can use it. billing.ts
// re-exports everything here. Customer-facing wording rules: docs/CLAIMS.md.

// $4,788/yr base plan — see the history in billing.ts and docs/CLAIMS.md.
export const ANNUAL_PRICE_CENTS = 478800;
// Location-based pricing (December 2026, replaces "one price for every
// location"): ANNUAL_PRICE_CENTS is the BASE plan and covers up to
// BASE_INCLUDED_LOCATIONS locations. Every location beyond that adds
// EXTRA_LOCATION_ANNUAL_CENTS/yr as a second recurring line item on the same
// subscription (quantity = extra locations), so it trials, renews and is
// refunded by the guarantee exactly like the base price. Operators signed up
// before this change keep their existing Stripe subscription (base only).
// See docs/CLAIMS.md.
export const BASE_INCLUDED_LOCATIONS = 3;
export const EXTRA_LOCATION_ANNUAL_CENTS = 120000; // $1,200/yr (about $100/month)
// The ICP floor: AFRA sells to groups with at least this many locations.
// Below it, checkout is closed to self-serve; an AE can close one only as a
// tracked high-trust exception (see icp.ts).
export const ICP_MIN_LOCATIONS = 3;
// Upper bound on what anyone can type as a location count — a typo guard,
// not a business rule.
export const MAX_LOCATIONS = 200;

/** Locations billed on top of the base plan. Null/unknown counts as none. */
export function extraLocationsFor(locationCount: number | null | undefined): number {
  if (!locationCount || !Number.isFinite(locationCount)) return 0;
  return Math.max(0, Math.floor(locationCount) - BASE_INCLUDED_LOCATIONS);
}

/** The full yearly subscription price for an operator with this many locations. */
export function annualPriceCentsFor(locationCount: number | null | undefined): number {
  return ANNUAL_PRICE_CENTS + extraLocationsFor(locationCount) * EXTRA_LOCATION_ANNUAL_CENTS;
}

/** "$4,788" style, whole dollars. */
export function formatDollars(cents: number): string {
  return `$${Math.round(cents / 100).toLocaleString("en-US")}`;
}

/** The parenthetical that follows a yearly amount, e.g. "about $399 a month,
 *  covering up to 3 locations" or "about $599 a month, for your 5 locations".
 *  A null/undefined count is an operator who signed up before location
 *  pricing: their subscription is the base price for every location, so
 *  they keep the wording they agreed to. */
export function annualPriceParenthetical(locationCount: number | null | undefined): string {
  const monthly = formatDollars(annualPriceCentsFor(locationCount) / 12);
  if (locationCount == null) return `about ${monthly} a month, every location included`;
  const extras = extraLocationsFor(locationCount);
  return extras > 0
    ? `about ${monthly} a month, for your ${BASE_INCLUDED_LOCATIONS + extras} locations`
    : `about ${monthly} a month, covering up to ${BASE_INCLUDED_LOCATIONS} locations`;
}

/** Customer-facing price phrase used by every email and the wizard, e.g.
 *  "$4,788 a year (about $399 a month), covering up to 3 locations" or
 *  "$7,188 a year (about $599 a month) for your 5 locations". */
export function annualPricePhrase(locationCount: number | null | undefined): string {
  const cents = annualPriceCentsFor(locationCount);
  const monthly = formatDollars(cents / 12);
  if (locationCount == null) return `${formatDollars(cents)} a year (about ${monthly} a month), every location included`;
  const extras = extraLocationsFor(locationCount);
  return extras > 0
    ? `${formatDollars(cents)} a year (about ${monthly} a month) for your ${BASE_INCLUDED_LOCATIONS + extras} locations`
    : `${formatDollars(cents)} a year (about ${monthly} a month), covering up to ${BASE_INCLUDED_LOCATIONS} locations`;
}
