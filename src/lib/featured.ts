import { randomInt } from "crypto";

// Featured Posts: a free post of a restaurant's opening on AFRA's own
// Instagram. The owner approves each one on /approve/<code>, which records
// who approved, when and which terms they saw (FeaturedApproval). Applicant
// data for these posts lives in the hireafra@gmail.com Google Sheets, not in
// this database; see the "AFRA Featured Screening Flow: build spec" doc.

/** Bump when content/legal/featured-terms.md changes, so each approval
 *  records the version the owner actually saw. */
export const FEATURED_TERMS_VERSION = "2026-12-08-draft";

/** How long an unapproved link keeps working. */
export const FEATURED_LINK_DAYS = 14;

/** The only must-haves the screening flow can ask (the eight standard
 *  knockout questions in screeningQuestions.ts), in the flow's order. */
export const FEATURED_MUST_HAVES = [
  "Weekends",
  "Evenings",
  "6+ months experience",
  "Transportation",
  "Opening shifts",
  "Closing shifts",
  "Food handler card",
  "3+ months",
] as const;

// Same unambiguous alphabet as setup codes (no 0/O, 1/I/L), longer: this code
// is the only thing standing between a stranger and approving a post.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 10;

export function generateFeaturedCode(): string {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return code;
}

/** Normalizes a code typed or pasted from a link; null if it can't be one. */
export function parseFeaturedCode(raw: string): string | null {
  const code = raw.trim().toUpperCase();
  if (code.length !== CODE_LENGTH) return null;
  for (const ch of code) if (!ALPHABET.includes(ch)) return null;
  return code;
}

/** "ROSA" style DM word: letters and digits only, 3 to 15 characters. */
export function cleanKeyword(raw: string): string | null {
  const k = raw.trim().toUpperCase();
  return /^[A-Z0-9]{3,15}$/.test(k) ? k : null;
}

/** US numbers only: returns "214-555-0142" or null. */
export function cleanUsPhone(raw: string): string | null {
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) digits = digits.slice(1);
  if (digits.length !== 10) return null;
  return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
}

export type FeaturedStatus = "approved" | "expired" | "waiting";

export function featuredStatus(a: { approvedAt: Date | null; expiresAt: Date }, now = new Date()): FeaturedStatus {
  if (a.approvedAt) return "approved";
  return a.expiresAt.getTime() <= now.getTime() ? "expired" : "waiting";
}
