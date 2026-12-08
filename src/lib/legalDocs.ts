import { readFileSync } from "node:fs";
import { join } from "node:path";

// Single source of truth for the three attorney-drafted legal documents.
// Content lives in /content/legal/*.md (edited once there after attorney
// review) — never duplicate this copy inline in a component. Read at request
// time (files are tiny; no need for a build step or CMS).

export const LEGAL_DOC_IDS = ["terms", "privacy", "candidateNotice", "featuredTerms"] as const;
export type LegalDocId = (typeof LEGAL_DOC_IDS)[number];

const LEGAL_DOC_FILES: Record<LegalDocId, string> = {
  terms: "terms.md",
  privacy: "privacy.md",
  candidateNotice: "candidate-notice.md",
  // Draft until attorney sign-off; versioned separately (FEATURED_TERMS_VERSION
  // in src/lib/featured.ts) and recorded on each FeaturedApproval.
  featuredTerms: "featured-terms.md",
};

export const LEGAL_DOC_TITLES: Record<LegalDocId, string> = {
  terms: "Terms of Service",
  privacy: "Privacy Policy",
  candidateNotice: "Candidate Data Notice",
  featuredTerms: "Featured Post Terms",
};

// The latest legal "Effective Date" (Terms, December 1, 2026: location-based
// pricing; before that November 16, 2026: 30-day guarantee). The three documents' dates can differ; this is the newest. Bump
// this (and re-check it still matches all three files) whenever the legal
// docs are revised, so recorded consent (Operator.tosVersion) stays
// distinguishable from what a later revision says.
export const LEGAL_DOC_VERSION = "2026-12-01";

/** Reads a legal document's markdown source. Server-only (uses fs). */
export function getLegalDocContent(id: LegalDocId): string {
  const path = join(process.cwd(), "content", "legal", LEGAL_DOC_FILES[id]);
  return readFileSync(path, "utf-8");
}
