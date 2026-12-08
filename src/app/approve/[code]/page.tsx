import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { featuredStatus, parseFeaturedCode } from "../../../lib/featured";
import { prisma } from "../../../lib/prisma";
import { ApproveForm } from "./ApproveForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Approve your Featured Post · AFRA",
  robots: { index: false, follow: false },
};

// Reached from the text a rep sends after Call 1. Opened on a phone, often
// inside the Messages in-app browser, so: one column, big tap targets, no
// site navigation. The code in the URL is the only key.
export default async function ApprovePage({ params }: { params: Promise<{ code: string }> }) {
  const { code: raw } = await params;
  const code = parseFeaturedCode(raw);
  if (!code) notFound();
  const approval = await prisma.featuredApproval.findUnique({ where: { code } });
  if (!approval) notFound();

  const status = featuredStatus(approval);
  const roles = approval.roles.split("\n").filter(Boolean);
  const mustHaves = approval.mustHaves.split(",").map((m) => m.trim()).filter(Boolean);

  return (
    <main className="mx-auto min-h-screen max-w-[480px] px-6 py-10 text-ink">
      <p className="t-label text-ink-soft">AFRA · Featured Post</p>

      {status === "approved" ? (
        <Approved restaurantName={approval.restaurantName} when={approval.approvedAt!} name={approval.approverName ?? ""} />
      ) : status === "expired" ? (
        <>
          <h1 className="t-title mt-3">This link has expired</h1>
          <p className="mt-4 text-[17px] leading-relaxed">
            Text the person who sent it, and they&apos;ll send you a new one for {approval.restaurantName}.
          </p>
        </>
      ) : (
        <>
          <h1 className="t-title mt-3">Approve your post for {approval.restaurantName}</h1>

          <section className="mt-8 rounded-2xl border border-line-strong bg-card px-5 py-5">
            <h2 className="t-label text-ink-soft">Now hiring</h2>
            <ul className="mt-2 space-y-1 text-[17px]">
              {roles.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            {mustHaves.length > 0 && (
              <>
                <h2 className="t-label mt-5 text-ink-soft">Applicants are asked about</h2>
                <p className="mt-2 text-[16px]">{mustHaves.join(" · ")}</p>
              </>
            )}
            {approval.previewUrl && (
              <a
                href={approval.previewUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-5 inline-block text-[16px] font-medium underline underline-offset-4"
              >
                See the post preview
              </a>
            )}
          </section>

          <section className="mt-8">
            <h2 className="text-[18px] font-semibold">What happens</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-[16px] leading-relaxed">
              <li>We post your opening on AFRA&apos;s Instagram (@afravisibility), with your restaurant&apos;s name and logo.</li>
              <li>People who want the job message us, and we ask them your questions.</li>
              <li>The ones who meet your must-haves go in your Google Sheet. Their details are only for this hire.</li>
            </ol>
            <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
              It&apos;s free, and nothing goes on your account. Want it taken down? Text us, and it comes down the same day.
            </p>
          </section>

          <ApproveForm code={code} restaurantName={approval.restaurantName} />
        </>
      )}
    </main>
  );
}

function Approved({ restaurantName, when, name }: { restaurantName: string; when: Date; name: string }) {
  const at = when.toLocaleString("en-US", { timeZone: "America/Chicago", dateStyle: "medium", timeStyle: "short" });
  return (
    <>
      <h1 className="t-title mt-3">Approved</h1>
      <p className="mt-4 text-[17px] leading-relaxed">
        {name ? `${name} approved` : "Approved"} the Featured Post for {restaurantName} on {at} Central. We&apos;ll text you
        when it&apos;s live.
      </p>
    </>
  );
}
