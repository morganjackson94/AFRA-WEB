"use server";

import { normalizeEmail } from "../lib/constants";
import { isBelowIcpFloor, parseLocationCount } from "../lib/icp";
import { sendFreePostRequestEmail } from "../lib/mail";
import { prisma } from "../lib/prisma";

// The homepage's one form: a free hiring post request. Four fields, stored as
// a Lead (reason "free_post", restaurant + handle + location count in `detail`
// as JSON, so no migration) and emailed to the founder with Reply-To set to
// the requester. Free posts are for the ICP (3+ locations, src/lib/icp.ts):
// a below-floor request is still recorded and flagged in the email, but the
// requester is told plainly it's for groups of 3+ rather than promised a post.
// A hidden "website" field catches form-filling bots: if it has a value we
// report success and store nothing.

export type FreePostState = {
  ok?: true;
  email?: string;
  belowFloor?: boolean;
  error?: string;
  values?: { restaurant: string; instagram: string; email: string; locations: string };
};

const HANDLE = /^[A-Za-z0-9._]{1,30}$/;

// "@sando", "instagram.com/sando/", "https://www.instagram.com/sando?igsh=…" → "sando"
function cleanHandle(raw: string): string {
  let s = raw.trim();
  const m = s.match(/instagram\.com\/([^/?#\s]+)/i);
  if (m) s = m[1];
  return s.replace(/^@+/, "").replace(/\/+$/, "");
}

export async function requestFreePostAction(_prev: FreePostState, formData: FormData): Promise<FreePostState> {
  const restaurant = String(formData.get("restaurant") ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
  const instagram = cleanHandle(String(formData.get("instagram") ?? ""));
  const emailRaw = String(formData.get("email") ?? "");
  const locationsRaw = String(formData.get("locations") ?? "");
  const values = { restaurant, instagram: String(formData.get("instagram") ?? ""), email: emailRaw, locations: locationsRaw };

  if (String(formData.get("website") ?? "")) return { ok: true, email: emailRaw };

  if (restaurant.length < 2) return { error: "Add your restaurant's name.", values };
  if (!HANDLE.test(instagram)) return { error: "That Instagram handle doesn't look right. Try @yourrestaurant.", values };
  const email = normalizeEmail(emailRaw);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "That email doesn't look right.", values };
  const locationCount = parseLocationCount(locationsRaw);
  if (!locationCount) return { error: "Add how many locations you run.", values };
  const belowFloor = isBelowIcpFloor(locationCount);

  try {
    await prisma.lead.create({ data: { email, reason: "free_post", detail: JSON.stringify({ restaurant, instagram, locationCount }) } });
  } catch (err) {
    console.error("[freePost] lead save failed:", err);
  }
  const sent = await sendFreePostRequestEmail({ restaurant, instagram, email, locationCount }).catch((err) => {
    console.error("[freePost] notify failed:", err);
    return { sent: false };
  });
  if (!sent.sent) console.error(`[freePost] notification not sent for ${email} (${restaurant}); Lead row is the record.`);
  return { ok: true, email, belowFloor };
}
