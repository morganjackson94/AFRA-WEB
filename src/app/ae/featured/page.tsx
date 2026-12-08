import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { featuredStatus } from "../../../lib/featured";
import { prisma } from "../../../lib/prisma";
import { currentAe } from "../actions";
import { FeaturedLinkForm } from "./FeaturedLinkForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Featured Post approvals · AFRA", robots: { index: false, follow: false } };

const STATUS_LABEL = { approved: "Approved", waiting: "Waiting", expired: "Expired" } as const;

// Reps make the owner's approval link here after the clear yes on Call 1,
// and can see which owners have approved. Approved rows are the legal record
// that the restaurant accepted the Featured Post terms.
export default async function FeaturedApprovalsPage() {
  const aeId = await currentAe();
  if (!aeId) redirect("/ae/login?next=/ae/featured");

  const recent = await prisma.featuredApproval.findMany({ orderBy: { createdAt: "desc" }, take: 25 });

  return (
    <>
      <FeaturedLinkForm aeId={aeId} />
      <section className="mx-auto max-w-[480px] px-6 pb-16 text-ink">
        <h2 className="t-label text-ink-soft">Recent links</h2>
        {recent.length === 0 ? (
          <p className="mt-3 text-[15px] text-ink-soft">None yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line rounded-2xl border border-line">
            {recent.map((a) => {
              const status = featuredStatus(a);
              return (
                <li key={a.id} className="flex items-center gap-4 px-4 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {a.restaurantName} · {a.keyword}
                    </span>
                    <span className="block truncate text-[13.5px] text-ink-soft">
                      {status === "approved"
                        ? `${a.approverName} (${a.approverRole}), ${a.approvedAt!.toLocaleDateString("en-US", { timeZone: "America/Chicago" })}`
                        : `Sent to ${a.sentToPhone} by ${a.createdBy}`}
                    </span>
                  </span>
                  <span
                    className={`flex-none rounded-full px-3 py-1 text-[13px] font-medium ${
                      status === "approved" ? "bg-ink text-cream" : "border border-line-strong"
                    }`}
                  >
                    {STATUS_LABEL[status]}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
