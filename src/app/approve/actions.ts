"use server";

import { headers } from "next/headers";
import { FEATURED_TERMS_VERSION, featuredStatus, parseFeaturedCode } from "../../lib/featured";
import { sendFeaturedApprovedEmail } from "../../lib/mail";
import { prisma } from "../../lib/prisma";

export type ApproveState = {
  ok?: true;
  error?: string;
  values?: { approverName: string; approverRole: string };
};

const oneLine = (v: FormDataEntryValue | null, max: number) =>
  String(v ?? "").trim().replace(/\s+/g, " ").slice(0, max);

// The owner's one tap. Records who approved, their role, that they confirmed
// authority (including name and logo), the terms version on the page, and
// the request's IP and browser, as the record that they accepted the
// Featured Post terms. Approving twice is harmless: the first record stands.
export async function approveFeaturedAction(_prev: ApproveState, formData: FormData): Promise<ApproveState> {
  const code = parseFeaturedCode(String(formData.get("code") ?? ""));
  if (!code) return { error: "This link doesn't look right. Text the person who sent it." };

  const values = {
    approverName: oneLine(formData.get("approverName"), 80),
    approverRole: oneLine(formData.get("approverRole"), 60),
  };
  if (values.approverName.length < 2) return { error: "Add your name.", values };
  if (values.approverRole.length < 2) return { error: "Add your role, like Owner or General manager.", values };
  if (formData.get("authority") !== "on") {
    return { error: "Tick the box to confirm you can approve this for the restaurant.", values };
  }

  const approval = await prisma.featuredApproval.findUnique({ where: { code } });
  if (!approval) return { error: "This link doesn't look right. Text the person who sent it." };
  const status = featuredStatus(approval);
  if (status === "approved") return { ok: true };
  if (status === "expired") return { error: "This link has expired. Text the person who sent it for a new one." };

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
  const approvedAt = new Date();
  // updateMany with approvedAt: null so two taps at once can't both write.
  const { count } = await prisma.featuredApproval.updateMany({
    where: { id: approval.id, approvedAt: null },
    data: {
      approvedAt,
      approverName: values.approverName,
      approverRole: values.approverRole,
      authorityConfirmed: true,
      termsVersion: FEATURED_TERMS_VERSION,
      approverIp: ip,
      approverUserAgent: h.get("user-agent")?.slice(0, 400) ?? null,
    },
  });

  if (count === 1) {
    await sendFeaturedApprovedEmail({
      restaurantName: approval.restaurantName,
      keyword: approval.keyword,
      approverName: values.approverName,
      approverRole: values.approverRole,
      approvedAt,
      createdBy: approval.createdBy,
    }).catch((err) => console.error("[featured] approval email failed:", err));
  }
  return { ok: true };
}
