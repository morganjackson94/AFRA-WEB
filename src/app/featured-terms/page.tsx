import type { Metadata } from "next";
import { LegalPageShell } from "../../components/LegalPageShell";
import { getLegalDocContent } from "../../lib/legalDocs";

export const metadata: Metadata = {
  title: "Featured Post Terms — AFRA",
};

// Linked from /approve/<code>, where a restaurant owner approves a Featured Post.
export default function FeaturedTermsPage() {
  return <LegalPageShell content={getLegalDocContent("featuredTerms")} />;
}
