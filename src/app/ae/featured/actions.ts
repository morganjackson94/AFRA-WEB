"use server";

import {
  cleanKeyword,
  cleanUsPhone,
  FEATURED_LINK_DAYS,
  FEATURED_MUST_HAVES,
  generateFeaturedCode,
} from "../../../lib/featured";
import { prisma } from "../../../lib/prisma";
import { appBaseUrl } from "../../../lib/session";
import { currentAe } from "../actions";

export type FeaturedLinkValues = {
  restaurantName: string;
  keyword: string;
  roles: string;
  mustHaves: string[];
  previewUrl: string;
  sheetUrl: string;
  ownerFirstName: string;
  phone: string;
};

export type FeaturedLinkState =
  | { ok?: undefined; error?: string; values?: FeaturedLinkValues }
  | {
      ok: true;
      code: string;
      link: string;
      phone: string;
      restaurantName: string;
      keyword: string;
      roles: string;
      previewUrl: string;
      sheetUrl: string;
      ownerFirstName: string;
      aeId: string;
    };

const oneLine = (v: FormDataEntryValue | null, max: number) =>
  String(v ?? "").trim().replace(/\s+/g, " ").slice(0, max);

function httpsUrl(raw: string): string | null {
  if (!raw) return "";
  try {
    const u = new URL(raw);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

// A rep makes one approval link per Featured Post, after the owner's clear
// yes on Call 1. The link goes to the owner by text with the post preview and
// their Sheet; nothing is posted until they approve on /approve/<code>.
export async function createFeaturedLinkAction(_prev: FeaturedLinkState, formData: FormData): Promise<FeaturedLinkState> {
  const aeId = await currentAe();
  if (!aeId) return { error: "You've been signed out. Reload the page and sign in again." };

  const values: FeaturedLinkValues = {
    restaurantName: oneLine(formData.get("restaurantName"), 120),
    keyword: oneLine(formData.get("keyword"), 30),
    roles: String(formData.get("roles") ?? "")
      .split("\n")
      .map((l) => l.trim().replace(/\s+/g, " "))
      .filter(Boolean)
      .slice(0, 8)
      .join("\n")
      .slice(0, 600),
    mustHaves: formData
      .getAll("mustHaves")
      .map(String)
      .filter((m) => (FEATURED_MUST_HAVES as readonly string[]).includes(m)),
    previewUrl: oneLine(formData.get("previewUrl"), 500),
    sheetUrl: oneLine(formData.get("sheetUrl"), 500),
    ownerFirstName: oneLine(formData.get("ownerFirstName"), 40),
    phone: oneLine(formData.get("phone"), 30),
  };

  if (values.restaurantName.length < 2) return { error: "Add the restaurant's name.", values };
  const keyword = cleanKeyword(values.keyword);
  if (!keyword) return { error: "The DM word needs 3 to 15 letters or numbers, like ROSA.", values };
  if (!values.roles) return { error: "Add at least one role.", values };
  const phone = cleanUsPhone(values.phone);
  if (!phone) return { error: "Add the owner's 10-digit cell number.", values };
  const previewUrl = httpsUrl(values.previewUrl);
  if (previewUrl === null) return { error: "The preview link has to start with https://.", values };
  const sheetUrl = httpsUrl(values.sheetUrl);
  if (sheetUrl === null) return { error: "The Sheet link has to start with https://.", values };

  // Each DM word can belong to one live or pending post at a time, or
  // ManyChat would send two restaurants' applicants down the same path.
  const now = new Date();
  const clash = await prisma.featuredApproval.findFirst({
    where: { keyword, OR: [{ approvedAt: { not: null } }, { expiresAt: { gt: now } }] },
    select: { restaurantName: true },
  });
  if (clash) return { error: `${keyword} is already used for ${clash.restaurantName}. Pick another word.`, values };

  const expiresAt = new Date(now.getTime() + FEATURED_LINK_DAYS * 24 * 60 * 60 * 1000);
  let code = "";
  for (let attempt = 0; attempt < 3 && !code; attempt++) {
    const candidate = generateFeaturedCode();
    try {
      await prisma.featuredApproval.create({
        data: {
          code: candidate,
          keyword,
          restaurantName: values.restaurantName,
          roles: values.roles,
          mustHaves: values.mustHaves.join(", "),
          previewUrl: previewUrl || null,
          sentToPhone: phone,
          createdBy: aeId,
          expiresAt,
        },
      });
      code = candidate;
    } catch (err) {
      if (attempt === 2) {
        console.error("[featured] create failed:", err);
        return { error: "Couldn't save that. Try again in a minute.", values };
      }
    }
  }

  return {
    ok: true,
    code,
    link: `${appBaseUrl().replace(/\/+$/, "")}/approve/${code}`,
    phone,
    restaurantName: values.restaurantName,
    keyword,
    roles: values.roles,
    previewUrl: previewUrl || "",
    sheetUrl: sheetUrl || "",
    ownerFirstName: values.ownerFirstName,
    aeId,
  };
}
