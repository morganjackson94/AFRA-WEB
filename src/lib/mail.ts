// Outbound email seam. Same honesty pattern as channel.ts/calendar.ts: a real
// send when RESEND_API_KEY is configured (a single fetch call — no SDK needed),
// and an explicit console-logged stub otherwise so local dev/testing works
// without an email provider. The stub NEVER pretends to have sent anything.

import { annualPriceCentsFor, annualPriceParenthetical, annualPricePhrase, formatDollars } from "./pricing";
import { CONTACT_EMAIL } from "./constants";

export type SendResult = { sent: boolean; stub?: boolean };

const FROM = process.env.MAIL_FROM ?? "AFRA <login@afravisibility.com>";

async function sendViaResend(
  args: { to: string; subject: string; html: string; text: string; replyTo?: string },
): Promise<SendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.log(`[mail:STUB] would send "${args.subject}" to ${args.to}:\n${args.text}`);
    return { sent: false, stub: true };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: FROM,
      to: args.to,
      subject: args.subject,
      html: args.html,
      text: args.text,
      ...(args.replyTo ? { reply_to: args.replyTo } : {}),
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error(`[mail:ERROR] Resend send failed (${res.status}): ${body}`);
    return { sent: false };
  }
  console.log(`[mail:SENT] "${args.subject}" to ${args.to}`);
  return { sent: true };
}

/** Send the magic-link login email. Falls back to a console-logged link in dev. */
export async function sendMagicLinkEmail(args: { to: string; verifyUrl: string }): Promise<SendResult> {
  const subject = "Log in to AFRA";
  const text = `Tap to log in: ${args.verifyUrl}\n\nThis link expires in 15 minutes and only works once. If you didn't request it, ignore this email.`;
  const html = `
    <p>Tap to log in:</p>
    <p><a href="${args.verifyUrl}">${args.verifyUrl}</a></p>
    <p style="color:#888;font-size:13px">This link expires in 15 minutes and only works once. If you didn't request it, ignore this email.</p>
  `;
  return sendViaResend({ to: args.to, subject, html, text });
}

/**
 * The post-payment welcome email — sent from confirmFoundingPayment()
 * (activation.ts) after a genuine confirmation. This is the ONLY place a web
 * signup gets their onboarding call booked (see bookingUrl below); nothing
 * else in the product does this for them. States the $149 setup fee was
 * actually charged today (it was — see SETUP_FEE_CENTS, src/lib/billing.ts)
 * and the trial terms for what comes after. Same white-glove framing as the
 * dashboard's own awaiting-setup banner (src/app/dashboard/page.tsx). Approved
 * wording lives in docs/CLAIMS.md — this must stay in sync with it.
 */
export async function sendWelcomeAwaitingSetupEmail(
  args: { to: string; dashboardUrl: string; bookingUrl: string; locationCount?: number | null },
): Promise<SendResult> {
  const subject = "You're in. Book your ten minutes.";
  const text = `Hi there,

You're in. Welcome to AFRA.

$149 was charged today for your setup. Nothing else is charged until we've screened 20 candidates for you. If we can't get you 20 in the first 30 days, we refund the $149 and cancel, and you owe nothing. Once you have your 20, it's ${annualPricePhrase(args.locationCount)}.

We're building your setup now. One thing to do: book your ten-minute call.

${args.bookingUrl}

On that call you connect your Instagram (you log into Facebook and click yes) and watch a test candidate land in your spreadsheet. That's the whole call.

Before then, make sure your Instagram is a Business or Creator account connected to a Facebook Page. It won't connect otherwise.

Your dashboard: ${args.dashboardUrl}
Sign in with this email, no password. It'll look quiet until your screener is live.

If something's broken on our end on that call, the $149 comes back.

Reply any time. This comes straight to me.

Morgan
AFRA Visibility
Dallas, TX`;

  const html = `
    <p>Hi there,</p>
    <p>You're in. Welcome to AFRA.</p>
    <p>$149 was charged today for your setup. Nothing else is charged until we've screened 20 candidates for you. If we can't get you 20 in the first 30 days, we refund the $149 and cancel, and you owe nothing. Once you have your 20, it's ${annualPricePhrase(args.locationCount)}.</p>
    <p><strong>We're building your setup now. One thing to do: book your ten-minute call.</strong></p>
    <p><a href="${args.bookingUrl}">${args.bookingUrl}</a></p>
    <p>On that call you connect your Instagram (you log into Facebook and click yes) and watch a test candidate land in your spreadsheet. That's the whole call.</p>
    <p>Before then, make sure your Instagram is a Business or Creator account connected to a Facebook Page. It won't connect otherwise.</p>
    <p>Your dashboard: <a href="${args.dashboardUrl}">${args.dashboardUrl}</a><br/>Sign in with this email, no password. It'll look quiet until your screener is live.</p>
    <p>If something's broken on our end on that call, the $149 comes back.</p>
    <p>Reply any time. This comes straight to me.</p>
    <p>Morgan<br/>AFRA Visibility<br/>Dallas, TX</p>
  `;

  return sendViaResend({ to: args.to, subject, html, text, replyTo: CONTACT_EMAIL });
}

/**
 * "You're live" email, variant A (normal reach) — sent from connectChannel()
 * (activation.ts) on a genuine transition to "connected", for an operator
 * whose followerBand isn't in LOW_REACH_FOLLOWER_BANDS (qualification.ts).
 */
export async function sendYoureLiveEmail(
  args: { to: string; dashboardUrl: string },
): Promise<SendResult> {
  const subject = "You're live. Here's how applicants find you.";
  const text = `Hi there,

Your Instagram is connected. Applicants can reach you now.

Here's the mechanic: when someone comments or messages the keyword on your hiring post, AFRA replies instantly, screens them against your criteria, and qualified candidates book straight into your calendar.

Post your hiring post, then watch your dashboard for candidates coming in.

${args.dashboardUrl}

Sign in with this email address any time. One-time link, no password.

Morgan
AFRA Visibility
Dallas, TX`;

  const html = `
    <p>Hi there,</p>
    <p>Your Instagram is connected. Applicants can reach you now.</p>
    <p>Here's the mechanic: when someone comments or messages the keyword on your hiring post, AFRA replies instantly, screens them against your criteria, and qualified candidates book straight into your calendar.</p>
    <p>Post your hiring post, then watch your dashboard for candidates coming in.</p>
    <p><a href="${args.dashboardUrl}">${args.dashboardUrl}</a></p>
    <p>Sign in with this email address any time. One-time link, no password.</p>
    <p>Morgan<br/>AFRA Visibility<br/>Dallas, TX</p>
  `;

  return sendViaResend({ to: args.to, subject, html, text, replyTo: CONTACT_EMAIL });
}

/**
 * "You're live" email, variant B (low reach) — same trigger as variant A, for
 * an operator whose followerBand IS in LOW_REACH_FOLLOWER_BANDS. Adds the
 * three real, existing traffic mechanics (QR/bio-link/keyword-everywhere —
 * all already live in the dashboard, nothing fabricated) plus a concierge
 * offer. reachFlag is concierge-only context (qualification.ts) — never
 * framed to the operator as a rejection, only as extra help.
 */
export async function sendYoureLiveLowReachEmail(
  args: { to: string; dashboardUrl: string },
): Promise<SendResult> {
  const subject = "You're live. Let's make sure applicants find you.";
  const text = `Hi there,

Your Instagram is connected. Applicants can reach you now.

Here's the mechanic: when someone comments or messages the keyword on your hiring post, AFRA replies instantly, screens them against your criteria, and qualified candidates book straight into your calendar.

With a smaller following, the fastest ways to get applicants in front of that mechanic are:

1. Print the QR code from your dashboard and put it up in-store.
2. Put your hiring link in your Instagram bio.
3. Add the keyword comment prompt to every post, not just the hiring one.

Reply to this email and I'll help you set any of this up, personally.

${args.dashboardUrl}

Sign in with this email address any time. One-time link, no password.

Morgan
AFRA Visibility
Dallas, TX`;

  const html = `
    <p>Hi there,</p>
    <p>Your Instagram is connected. Applicants can reach you now.</p>
    <p>Here's the mechanic: when someone comments or messages the keyword on your hiring post, AFRA replies instantly, screens them against your criteria, and qualified candidates book straight into your calendar.</p>
    <p>With a smaller following, the fastest ways to get applicants in front of that mechanic are:</p>
    <ol>
      <li>Print the QR code from your dashboard and put it up in-store.</li>
      <li>Put your hiring link in your Instagram bio.</li>
      <li>Add the keyword comment prompt to every post, not just the hiring one.</li>
    </ol>
    <p>Reply to this email and I'll help you set any of this up, personally.</p>
    <p><a href="${args.dashboardUrl}">${args.dashboardUrl}</a></p>
    <p>Sign in with this email address any time. One-time link, no password.</p>
    <p>Morgan<br/>AFRA Visibility<br/>Dallas, TX</p>
  `;

  return sendViaResend({ to: args.to, subject, html, text, replyTo: CONTACT_EMAIL });
}

/**
 * Day-20 check-in — a scheduled honesty check, usually mid-trial (see /api/jobs/run-scheduled-emails). Deliberately short: two
 * paragraphs, no upsell, no automation claims.
 */
export async function sendCheckinEmail(
  args: { to: string; dashboardUrl: string },
): Promise<SendResult> {
  const subject = "Three weeks in. How's it going?";
  const text = `Hi there,

You're about three weeks in. How's it going, and how many candidates have you screened so far? If anything isn't working the way you expected, reply to this email and I'll personally sort it out.

Your dashboard is always here: ${args.dashboardUrl} (sign in with this email address, one-time link, no password).

Morgan
AFRA Visibility
Dallas, TX`;

  const html = `
    <p>Hi there,</p>
    <p>You're about three weeks in. How's it going, and how many candidates have you screened so far? If anything isn't working the way you expected, reply to this email and I'll personally sort it out.</p>
    <p>Your dashboard is always here: <a href="${args.dashboardUrl}">${args.dashboardUrl}</a> (sign in with this email address, one-time link, no password).</p>
    <p>Morgan<br/>AFRA Visibility<br/>Dallas, TX</p>
  `;

  return sendViaResend({ to: args.to, subject, html, text, replyTo: CONTACT_EMAIL });
}

/**
 * Sent once, by sendTrialEndedEmailOnce (activation.ts), the moment
 * applyStripeStatus detects the operator's subscription has left "trialing"
 * — 3 days after the 20th screened candidate (or, for accounts that signed
 * up before the 30-day guarantee, when their 60-day trial ran out). The operator has just had their first real
 * charge; this is the honest "billing has started" moment, not a surprise.
 */
export async function sendTrialEndedEmail(
  args: { to: string; dashboardUrl: string; locationCount?: number | null },
): Promise<SendResult> {
  const subject = `Your trial's ended. You're on ${formatDollars(annualPriceCentsFor(args.locationCount))}/year.`;
  const text = `Hi there,

Your trial has ended. You're now on your AFRA plan, ${formatDollars(annualPriceCentsFor(args.locationCount))} a year (${annualPriceParenthetical(args.locationCount)}), billed to the card on file.

You can cancel any time from your dashboard: ${args.dashboardUrl} (sign in with this email address, one-time link, no password). Canceling stops future renewals; it doesn't refund the year already charged.

Reply any time. This comes straight to me.

Morgan
AFRA Visibility
Dallas, TX`;

  const html = `
    <p>Hi there,</p>
    <p>Your trial has ended. You're now on your AFRA plan, ${formatDollars(annualPriceCentsFor(args.locationCount))} a year (${annualPriceParenthetical(args.locationCount)}), billed to the card on file.</p>
    <p>You can cancel any time from your dashboard: <a href="${args.dashboardUrl}">${args.dashboardUrl}</a> (sign in with this email address, one-time link, no password). Canceling stops future renewals; it doesn't refund the year already charged.</p>
    <p>Reply any time. This comes straight to me.</p>
    <p>Morgan<br/>AFRA Visibility<br/>Dallas, TX</p>
  `;

  return sendViaResend({ to: args.to, subject, html, text, replyTo: CONTACT_EMAIL });
}

/**
 * LEGACY: only for accounts that signed up before the 30-day guarantee and are
 * still on the old 60-day trial (guaranteeEndsAt null). Sent once, by
 * /api/jobs/run-scheduled-emails, LEGACY_TRIAL_ENDING_SOON_DAYS_BEFORE days
 * before day 60. Exists
 * because Stripe's own customer.subscription.trial_will_end fires a fixed 3
 * days out and isn't configurable — inadequate notice for a $4,788 charge.
 * daysRemaining is computed fresh at send time rather than hardcoded to
 * TRIAL_ENDING_SOON_DAYS_BEFORE, so the copy stays accurate even if the job
 * runs a day or two late (a missed cron run, not a bug) and actually finds
 * fewer days left than the job's own trigger window.
 */
export async function sendTrialEndingSoonEmail(
  args: { to: string; dashboardUrl: string; trialEndDate: string; daysRemaining: number; locationCount?: number | null },
): Promise<SendResult> {
  const whenPhrase = args.daysRemaining === 1 ? "Tomorrow" : `In ${args.daysRemaining} days`;
  const subject = args.daysRemaining === 1 ? "Your trial ends tomorrow" : `Your trial ends in ${args.daysRemaining} days`;
  const text = `Hi there,

${whenPhrase}, on ${args.trialEndDate}, your trial ends and we'll charge ${formatDollars(annualPriceCentsFor(args.locationCount))} for the year to the card on file, unless you cancel before then. (If you reach 20 screened candidates first, it ends 3 days after that instead, and we'll email you the new date.)

If everything's working the way you want, there's nothing to do. If it's not, or you're not sure, reply to this email or cancel from your dashboard before ${args.trialEndDate} and you won't be charged the ${formatDollars(annualPriceCentsFor(args.locationCount))}.

Your dashboard: ${args.dashboardUrl} (sign in with this email address, one-time link, no password).

Reply any time. This comes straight to me.

Morgan
AFRA Visibility
Dallas, TX`;

  const html = `
    <p>Hi there,</p>
    <p>${whenPhrase}, on ${args.trialEndDate}, your trial ends and we'll charge ${formatDollars(annualPriceCentsFor(args.locationCount))} for the year to the card on file, unless you cancel before then. (If you reach 20 screened candidates first, it ends 3 days after that instead, and we'll email you the new date.)</p>
    <p>If everything's working the way you want, there's nothing to do. If it's not, or you're not sure, reply to this email or cancel from your dashboard before ${args.trialEndDate} and you won't be charged the ${formatDollars(annualPriceCentsFor(args.locationCount))}.</p>
    <p>Your dashboard: <a href="${args.dashboardUrl}">${args.dashboardUrl}</a> (sign in with this email address, one-time link, no password).</p>
    <p>Reply any time. This comes straight to me.</p>
    <p>Morgan<br/>AFRA Visibility<br/>Dallas, TX</p>
  `;

  return sendViaResend({ to: args.to, subject, html, text, replyTo: CONTACT_EMAIL });
}

/**
 * The heads-up at TRIAL_CAP_WARNING_AT screened candidates (see
 * sendTrialCapWarningOnce, activation.ts). Sent once, only while trialing and
 * still under the cap. Says what happens at the cap without a date — the
 * date doesn't exist until the cap is actually reached.
 */
export async function sendTrialCapWarningEmail(
  args: { to: string; dashboardUrl: string; used: number; cap: number; noticeDays: number; locationCount?: number | null },
): Promise<SendResult> {
  const subject = `You've screened ${args.used} of your ${args.cap} trial candidates`;
  const text = `Hi there,

A heads-up: AFRA has screened ${args.used} candidates for you so far. When you reach ${args.cap}, your trial ends ${args.noticeDays} days later and we'll charge ${formatDollars(annualPriceCentsFor(args.locationCount))} for the year (${annualPriceParenthetical(args.locationCount)}) to the card on file. We'll email you the exact date the moment you hit ${args.cap}. (If you don't reach ${args.cap} within 30 days of signing up, we refund your $149 and cancel instead, and you owe nothing.)

If everything's working the way you want, there's nothing to do. If it's not, cancel from your dashboard before your trial ends and you won't be charged the ${formatDollars(annualPriceCentsFor(args.locationCount))}.

Your dashboard: ${args.dashboardUrl} (sign in with this email address, one-time link, no password).

Reply any time. This comes straight to me.

Morgan
AFRA Visibility
Dallas, TX`;

  const html = `
    <p>Hi there,</p>
    <p>A heads-up: AFRA has screened ${args.used} candidates for you so far. When you reach ${args.cap}, your trial ends ${args.noticeDays} days later and we'll charge ${formatDollars(annualPriceCentsFor(args.locationCount))} for the year (${annualPriceParenthetical(args.locationCount)}) to the card on file. We'll email you the exact date the moment you hit ${args.cap}. (If you don't reach ${args.cap} within 30 days of signing up, we refund your $149 and cancel instead, and you owe nothing.)</p>
    <p>If everything's working the way you want, there's nothing to do. If it's not, cancel from your dashboard before your trial ends and you won't be charged the ${formatDollars(annualPriceCentsFor(args.locationCount))}.</p>
    <p>Your dashboard: <a href="${args.dashboardUrl}">${args.dashboardUrl}</a> (sign in with this email address, one-time link, no password).</p>
    <p>Reply any time. This comes straight to me.</p>
    <p>Morgan<br/>AFRA Visibility<br/>Dallas, TX</p>
  `;

  return sendViaResend({ to: args.to, subject, html, text, replyTo: CONTACT_EMAIL });
}

/**
 * Sent once when the operator reaches FREE_CANDIDATE_CAP screened candidates
 * and the trial is shortened to TRIAL_CAP_NOTICE_HOURS out (see
 * sendTrialEndNoticeOnce, activation.ts). trialEndDate is the trial_end
 * actually set on the Stripe subscription — the moment the $4,788 charges.
 * cancelUrl lands on the dashboard's billing section (?to=billing).
 */
export async function sendTrialEndNoticeEmail(
  args: { to: string; cancelUrl: string; trialEndDate: string; daysRemaining: number; cap: number; locationCount?: number | null },
): Promise<SendResult> {
  const whenPhrase = args.daysRemaining === 1 ? "tomorrow" : `in ${args.daysRemaining} days`;
  const subject = args.daysRemaining === 1 ? "Your trial ends tomorrow" : `Your trial ends in ${args.daysRemaining} days`;
  const text = `Hi there,

AFRA has now screened ${args.cap} candidates for you, so your trial ends ${whenPhrase}, on ${args.trialEndDate}. That's when we'll charge ${formatDollars(annualPriceCentsFor(args.locationCount))} for the year (${annualPriceParenthetical(args.locationCount)}) to the card on file.

If you want to keep going, there's nothing to do. If you don't, cancel before ${args.trialEndDate} and you won't be charged the ${formatDollars(annualPriceCentsFor(args.locationCount))}:

Cancel or manage billing: ${args.cancelUrl} (sign in with this email address, one-time link, no password).

Reply any time. This comes straight to me.

Morgan
AFRA Visibility
Dallas, TX`;

  const html = `
    <p>Hi there,</p>
    <p>AFRA has now screened ${args.cap} candidates for you, so your trial ends ${whenPhrase}, on <strong>${args.trialEndDate}</strong>. That's when we'll charge ${formatDollars(annualPriceCentsFor(args.locationCount))} for the year (${annualPriceParenthetical(args.locationCount)}) to the card on file.</p>
    <p>If you want to keep going, there's nothing to do. If you don't, cancel before ${args.trialEndDate} and you won't be charged the ${formatDollars(annualPriceCentsFor(args.locationCount))}.</p>
    <p><a href="${args.cancelUrl}">Cancel or manage billing</a> (sign in with this email address, one-time link, no password).</p>
    <p>Reply any time. This comes straight to me.</p>
    <p>Morgan<br/>AFRA Visibility<br/>Dallas, TX</p>
  `;

  return sendViaResend({ to: args.to, subject, html, text, replyTo: CONTACT_EMAIL });
}

/**
 * Annual renewal notice, RENEWAL_NOTICE_DAYS_BEFORE days before each automatic
 * renewal (see runRenewalNoticeJob). States the date, amount, card-on-file
 * charge, and how to cancel. Pricing wording verbatim from docs/CLAIMS.md.
 */
export async function sendRenewalNoticeEmail(
  args: { to: string; dashboardUrl: string; renewalDate: string; daysRemaining: number; locationCount?: number | null },
): Promise<SendResult> {
  const subject = `Your AFRA subscription renews on ${args.renewalDate}`;
  const text = `Hi there,

A heads-up: on ${args.renewalDate} (in ${args.daysRemaining} days), your AFRA subscription renews automatically and we'll charge ${formatDollars(annualPriceCentsFor(args.locationCount))} for the next year (${annualPriceParenthetical(args.locationCount)}) to the card on file.

If you want to keep going, there's nothing to do. If you don't, cancel from your dashboard before ${args.renewalDate}. You'll keep full access until then and won't be charged again.

Your dashboard: ${args.dashboardUrl} (sign in with this email address, one-time link, no password).

Reply any time. This comes straight to me.

Morgan
AFRA Visibility
Dallas, TX`;

  const html = `
    <p>Hi there,</p>
    <p>A heads-up: on ${args.renewalDate} (in ${args.daysRemaining} days), your AFRA subscription renews automatically and we'll charge ${formatDollars(annualPriceCentsFor(args.locationCount))} for the next year (${annualPriceParenthetical(args.locationCount)}) to the card on file.</p>
    <p>If you want to keep going, there's nothing to do. If you don't, cancel from your dashboard before ${args.renewalDate}. You'll keep full access until then and won't be charged again.</p>
    <p>Your dashboard: <a href="${args.dashboardUrl}">${args.dashboardUrl}</a> (sign in with this email address, one-time link, no password).</p>
    <p>Reply any time. This comes straight to me.</p>
    <p>Morgan<br/>AFRA Visibility<br/>Dallas, TX</p>
  `;

  return sendViaResend({ to: args.to, subject, html, text, replyTo: CONTACT_EMAIL });
}

/** Escape for interpolating operator-entered text into the handoff email's HTML. */
function esc(v: string): string {
  return v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/**
 * Internal handoff to the Fulfillment Rep — sent from confirmFoundingPayment()
 * (activation.ts) when a payment is genuinely confirmed. Everything the Rep
 * needs to build the operator's ManyChat without retyping anything: the three
 * values for the copied Master Flow's first step, the keyword, the caption,
 * and a link to the setup checker. Goes to FULFILLMENT_EMAIL (falls back to
 * CONTACT_EMAIL). Never sent to the operator.
 */
/**
 * The 30-day guarantee was honored (see honorGuarantee, activation.ts): the
 * operator didn't reach 20 screened candidates in 30 days, so the $149 (and
 * anything else charged) was refunded and the subscription canceled.
 */
export async function sendGuaranteeRefundEmail(
  args: { to: string; screened: number; cap: number; refundedCents: number },
): Promise<SendResult> {
  const amount = `$${(args.refundedCents / 100).toFixed(2).replace(/\.00$/, "")}`;
  const subject = "We've refunded your $149.";
  const text = `Hi there,

We promised ${args.cap} screened candidates in your first 30 days. We got you ${args.screened}, so we kept our word: we've refunded ${amount} to your card and canceled your AFRA subscription. Nothing else will be charged.

Refunds usually show up on your statement in 5 to 10 business days.

If you'd like to try again later, just reply. This comes straight to me.

Morgan
AFRA Visibility
Dallas, TX`;
  const html = `
    <p>Hi there,</p>
    <p>We promised ${args.cap} screened candidates in your first 30 days. We got you ${args.screened}, so we kept our word: we've refunded ${amount} to your card and canceled your AFRA subscription. Nothing else will be charged.</p>
    <p>Refunds usually show up on your statement in 5 to 10 business days.</p>
    <p>If you'd like to try again later, just reply. This comes straight to me.</p>
    <p>Morgan<br/>AFRA Visibility<br/>Dallas, TX</p>
  `;
  return sendViaResend({ to: args.to, subject, html, text, replyTo: CONTACT_EMAIL });
}

export async function sendHandoffEmail(args: {
  to?: string;
  businessName: string;
  operatorEmail: string;
  handle: string | null;
  sourceAe: string | null;
  locationsLabel: string;
  state: string | null;
  roles: { title: string; pay: string | null }[];
  dealBreakers: string[];
  followersLabel: string;
  lowReach: boolean;
  hiringLabel: string;
  calendar: string | null;
  bookingLinkUrl: string | null;
  locationIds: string[];
  manychatBlanks: { businessName: string; bookingLink: string; locationId: string };
  keyword: string;
  caption: string;
  checkerUrl: string;
}): Promise<SendResult> {
  const to = args.to ?? process.env.FULFILLMENT_EMAIL ?? CONTACT_EMAIL;
  const missingLink = !args.bookingLinkUrl;
  const subject = `New client to set up: ${args.businessName}${missingLink ? " (booking link missing)" : ""}`;
  const roles = args.roles.map((r) => (r.pay ? `${r.title} (${r.pay})` : r.title)).join(", ") || "None";
  const lines: [string, string][] = [
    ["Business", args.businessName],
    ["Email", args.operatorEmail],
    ["Instagram", args.handle ?? "Missing"],
    ["Closed by", args.sourceAe ?? "Self-serve (no AE)"],
    ["Locations", `${args.locationsLabel}${args.state ? `, ${args.state}` : ""}`],
    ["Roles", roles],
    ["Deal-breakers", args.dealBreakers.join(", ") || "None"],
    ["Followers", `${args.followersLabel}${args.lowReach ? " (LOW REACH: agree an in-store QR or link-in-bio plan)" : ""}`],
    ["Hires", args.hiringLabel],
    ["Calendar", args.calendar ?? "Not picked"],
    ["Booking link", args.bookingLinkUrl ?? "MISSING: get it before you build"],
    ["Location IDs", args.locationIds.join(", ")],
  ];
  const blanks = `Business name: ${args.manychatBlanks.businessName}\nBooking link:  ${args.manychatBlanks.bookingLink}\nLocation ID:   ${args.manychatBlanks.locationId}`;

  const text = `They paid the $149. Build their setup before the 10-minute call.

${lines.map(([k, v]) => `${k}: ${v}`).join("\n")}

PASTE INTO THE FIRST STEP OF THEIR COPY OF "AFRA Master Flow v1":
${blanks}

Keyword: ${args.keyword}

Caption to text them on the call:
${args.caption}

Setup checker (open it on the call; every line must be green before you finish):
${args.checkerUrl}

The important one: the webhook step. If it's skipped, everything still looks fine to them, but we never see their candidates and never bill them.`;

  const html = `
    <p>They paid the $149. Build their setup before the 10-minute call.</p>
    ${missingLink ? `<p style="color:#b42318"><strong>Booking link is missing.</strong> Get it before you build.</p>` : ""}
    <table cellpadding="4" style="border-collapse:collapse;font-size:14px">
      ${lines.map(([k, v]) => `<tr><td style="color:#666;padding-right:12px">${esc(k)}</td><td>${esc(v)}</td></tr>`).join("")}
    </table>
    <p><strong>Paste into the first step of their copy of "AFRA Master Flow v1":</strong></p>
    <pre style="background:#f4f4f6;padding:12px;border-radius:8px;font-size:13px">${esc(blanks)}</pre>
    <p><strong>Keyword:</strong> ${esc(args.keyword)}</p>
    <p><strong>Caption to text them on the call:</strong><br/>${esc(args.caption)}</p>
    <p><a href="${esc(args.checkerUrl)}">Open the setup checker</a>. Every line must be green before you finish the call.</p>
    <p style="color:#666;font-size:13px">The important one: the webhook step. If it's skipped, everything still looks fine to them, but we never see their candidates and never bill them.</p>
  `;
  return sendViaResend({ to, subject, html, text });
}

/**
 * A free-hiring-post request from the homepage form (src/app/freePostActions.ts).
 * Goes to the founder's inbox; Reply goes straight to the requester.
 */
export async function sendFreePostRequestEmail(args: {
  restaurant: string;
  instagram: string;
  email: string;
  locationCount?: number;
  to?: string;
}): Promise<SendResult> {
  const to = args.to ?? process.env.FULFILLMENT_EMAIL ?? CONTACT_EMAIL;
  const below = args.locationCount !== undefined && args.locationCount < 3;
  // Below the ICP floor: recorded, not fulfilled by default. Only worth a post
  // if they'd qualify as a high-trust exception (10k+ followers).
  const subject = `${below ? "[Below 3 locations] " : ""}Free hiring post: ${args.restaurant}`;
  const ig = `https://instagram.com/${args.instagram}`;
  const locLine = args.locationCount !== undefined ? `\nLocations: ${args.locationCount}${below ? " (below the 3+ floor; only fulfill if 10k+ followers)" : ""}` : "";
  const text = `New free hiring post request.\n\nRestaurant: ${args.restaurant}\nInstagram: @${args.instagram} (${ig})\nEmail: ${args.email}${locLine}\n\nReply to this email to answer them directly.`;
  const html = `
    <p>New free hiring post request.</p>
    <p><strong>Restaurant:</strong> ${esc(args.restaurant)}<br/>
    ${args.locationCount !== undefined ? `<strong>Locations:</strong> ${args.locationCount}${below ? " (below the 3+ floor; only fulfill if 10k+ followers)" : ""}<br/>` : ""}
    <strong>Instagram:</strong> <a href="${esc(ig)}">@${esc(args.instagram)}</a><br/>
    <strong>Email:</strong> ${esc(args.email)}</p>
    <p style="color:#888;font-size:13px">Reply to this email to answer them directly.</p>
  `;
  return sendViaResend({ to, subject, html, text, replyTo: args.email });
}

/** Tells the founder an owner just approved a Featured Post, so it can go up. */
export async function sendFeaturedApprovedEmail(args: {
  restaurantName: string;
  keyword: string;
  approverName: string;
  approverRole: string;
  approvedAt: Date;
  createdBy: string;
  to?: string;
}): Promise<SendResult> {
  const to = args.to ?? process.env.FULFILLMENT_EMAIL ?? CONTACT_EMAIL;
  const when = args.approvedAt.toLocaleString("en-US", { timeZone: "America/Chicago", dateStyle: "medium", timeStyle: "short" });
  const subject = `Approved: Featured Post for ${args.restaurantName} (${args.keyword})`;
  const text = `${args.approverName} (${args.approverRole}) approved the Featured Post for ${args.restaurantName} on ${when} Central.\n\nDM word: ${args.keyword}\nRep: ${args.createdBy}\n\nNext: turn on the ${args.keyword} keyword automation in ManyChat, post it, then text the owner that it's live.`;
  const html = `
    <p><strong>${esc(args.approverName)}</strong> (${esc(args.approverRole)}) approved the Featured Post for <strong>${esc(args.restaurantName)}</strong> on ${esc(when)} Central.</p>
    <p>DM word: <strong>${esc(args.keyword)}</strong><br/>Rep: ${esc(args.createdBy)}</p>
    <p>Next: turn on the ${esc(args.keyword)} keyword automation in ManyChat, post it, then text the owner that it's live.</p>
  `;
  return sendViaResend({ to, subject, html, text });
}
