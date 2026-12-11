# AFRA Claims — canonical source of truth

Every customer-facing claim (landing page, wizard, checkout, dashboard, legal docs, ad creative,
transactional email) must match this table word-for-word or be a faithful shortening. Nothing may
contradict it. **Update this file first** when a claim needs to change — then propagate to the surfaces
below, not the other way around. Approved as of the July 2026 claims-audit pass (Phase 1 report + Phase
2 sign-off). **Repriced in August 2026**: the one-time $4,788/yr annual charge (itself an earlier August 2026
repricing) was replaced with a real $399/mo subscription and a genuine free trial — the upfront-cost
objection was the single most consistent piece of prospect feedback, and a subscription is what makes a
trial possible at all (a one-time charge has nothing to "trial"). **Repriced again, September 2026**: the
$399/mo subscription's interval changed to annual — $4,788/yr, recurring (not the one-time charge this
file previously banned; see the reversed retired-claims entry below). Reasoning: CAC-payback economics on
a monthly commitment didn't work; a subscription (any interval) is still what makes the trial mechanism
possible, so the trial terms (`FREE_CANDIDATE_CAP`/`TRIAL_DAYS_BACKSTOP`) are completely unchanged by this
pass. There are no paying customers on the monthly interval at the time of this change, so this is a
clean cutover, not a migration.

## InstaHire screening model + risk-free first month (December 9, 2026) — supersedes "screened against your criteria"

**Why:** the sandoitchi InstaHire flows that produced AFRA's proof never screened anyone out. They answered
every applicant, asked a few questions, took contact details with consent, and put everyone who finished in
the Sheet; the restaurant contacted them all. Automatic knockouts and a work-authorization question added
legal risk (software deciding who's out) and weren't part of what worked. Every operator provisioned from now
on runs the InstaHire model (`Operator.screeningModel = "instahire"`, set in `provision()`): no
work-authorization question, the operator's picks from the fixed list are extra questions only, and everyone
who finishes the chat counts toward the 20. Earlier operators stay on `"knockouts"` until switched by hand, so
their billing doesn't change without notice.

**Approved wording (sales script, verbatim):** "You put down $149 to set it up. Nothing else charges until 20
people have finished applying and are in your Sheet. If you don't get 20 finished applications in the first 30
days, you get every dollar back. Once you have your 20, it's $4,788 for the year, which covers up to three
locations, plus $1,200 a year for each location after that."

**Short form (opener):** "Set it up today. If you don't get 20 finished applications in 30 days, you get every
dollar back." Say the $149 and the annual price before they pay (see Billing disclosure).

- **"Finished application"** = completed the chat (answered the questions and gave contact details). Never
  say AFRA screens people out, picks the best, or decides who's a fit: the restaurant decides who to call.
- **Terms:** §5(c) counts candidates who "complete and pass your screening." Under the InstaHire model nobody
  fails, so that is everyone who completes; the legal text needs no change. Under the knockouts model, keep
  saying "screened" and the older wording below.
- **Not on the site:** prices and the guarantee stay in the sales conversation (Nov 30, 2026 decision). The
  site's free hiring post is the "not ready yet" offer: we make the post, they post it.

## Location-based pricing + the 3-location floor (December 1, 2026) — supersedes "one price for every location"

**Why:** flat pricing overcharged the operators who fit worst (one or two units, who hire rarely, close often
and churn structurally) and undercharged the ones who fit best (groups with turnover at several locations
every month). AFRA now sells to restaurant groups with **3 or more locations** and prices by location count.

**Approved wording (sales script, verbatim):** "You put down $149 to set it up. Nothing else charges until
we've put 20 screened applicants in your Sheet. If we can't get you 20 in the first 30 days, we refund the
$149, and you owe nothing. Once you have your 20, it's $4,788 for the year, which covers up to three locations,
plus $1,200 a year for each location after that."

- **Price:** base $4,788/year (about $399/month) covers up to 3 locations (`ANNUAL_PRICE_CENTS`,
  `BASE_INCLUDED_LOCATIONS` in `src/lib/pricing.ts`). Each extra location is $1,200/year (about $100/month,
  `EXTRA_LOCATION_ANNUAL_CENTS`), billed as a second recurring line item on the same subscription, so it
  trials, renews and is refunded by the guarantee exactly like the base price.
- **Floor:** below 3 locations, self-serve checkout is closed (wizard step 1). An AE can close one only as a
  high-trust exception: 10k+ Instagram followers, at most 1 in 5 of that AE's closes, flagged
  `Operator.icpException`, not commission-eligible (`src/lib/icp.ts`). Exceptions pay the base price.
- **Free hiring post:** for groups with 3+ locations. Below-floor requests are recorded and flagged, not
  promised a post.
- **Existing customers** (signed up before December 1, 2026; `Operator.locationCount` is null) keep the flat
  $4,788/year for every location. Every surface that shows their price says "every location included".
- Guarantee, trial and setup fee are unchanged.

## The 30-day guarantee (November 16, 2026) — supersedes the 60-day backstop

**Approved wording (sales script, verbatim):** "You put down $149 to set it up. Nothing else charges until
we've put 20 screened applicants in your Sheet. If we can't get you 20 in the first 30 days, we refund the
$149, and you owe nothing. Once you have your 20, it's $4,788 for the year. One price for every location."

What changed, for every signup confirmed on or after this release:
- **No 60-day clock.** The subscription only ever starts from the candidate cap: 72 hours after the 20th
  screened candidate (unchanged mechanism, `scheduleTrialEndForCandidateCap`).
- **Day 30 without 20:** the $149 (and anything else charged) is refunded and the subscription is canceled
  immediately (`honorGuarantee`, `src/lib/activation.ts`; run daily by `/api/jobs/reconcile-trials`). The
  operator gets one email ("We've refunded your $149.").
- `GUARANTEE_DAYS` (30) sets `Operator.guaranteeEndsAt` at checkout confirmation.
  `TRIAL_DAYS_BACKSTOP` is now `GUARANTEE_DAYS + 3` (33): Stripe's own trial only exists as a safety net
  behind the daily job. If Stripe ever ends a trial first, `applyStripeStatus` refunds and cancels anyway.
- **Canceling yourself before day 30** still doesn't refund the $149. The refund is for AFRA not delivering
  20, not a cancel-for-any-reason guarantee. Never call it a "money-back guarantee" without that scope.
  The dashboard's cancel screen says so before they cancel: while the refund is still ahead, it tells
  them waiting gets the $149 back automatically and canceling now doesn't (`guaranteeRefundStillAhead`).
- **Legacy operators** (signed up before this release, `guaranteeEndsAt` null) keep their original 60-day
  trial and the 7-day "trial ending soon" email; nothing about their subscription is changed.
- **Phone signups:** the Stripe Payment Link (`plink_1UEFYvDG3GjLuRJ6pvuZuArC`) still has a 60-day trial
  configured in the Stripe dashboard. It must be updated (33 days) or retired, and a phone signup's
  `guaranteeEndsAt` only gets set if it lands through `confirmFoundingPayment`.

## Trial end timing (October 6, 2026)

*November 2026: the "or at 60 days" parts below apply to legacy signups only — see the 30-day guarantee
above.*

**The subscription starts 72 hours after the 20th screened candidate, or at 60 days, whichever comes
first.** Reaching the cap no longer ends the trial on the spot: `scheduleTrialEndForCandidateCap`
(`src/lib/activation.ts`) moves the Stripe subscription's `trial_end` to `TRIAL_CAP_NOTICE_HOURS` (72)
after the 20th candidate and emails the date, the $4,788 amount and a cancel link. It only ever shortens a
trial — if the 60-day backstop is sooner, that date stands. Short-form marketing copy ("nothing more until
20 screened candidates or 60 days") stays accurate: nothing is charged before either point, and the 72
hours are notice time on top. Any surface that states *when* the charge happens must say 72 hours / 3 days
after the 20th, not "at" the 20th.

Lifecycle emails around it (each once per operator, claim-before-send):
- **15 of 20 heads-up** — `sendTrialCapWarningEmail()` at `TRIAL_CAP_WARNING_AT` (15). Claim:
  `trialCapWarningEmailSentAt`; never sent once the cap is reached.
- **Trial ends in 3 days** — `sendTrialEndNoticeEmail()` at the cap. Claim: `trialEndNoticeEmailSentAt`.
  States the exact charge time in Central time. Skipped only when the cap didn't move the date and the
  7-day email already announced it.
- **7-day "trial ending soon"** — unchanged, except it no longer sends once the cap is reached
  (`trialCapReachedAt` set), since its day-60 date would be stale.
- **Stripe's hosted trial reminder** (Dashboard → Settings → Billing → Subscriptions and emails, if
  enabled) is live-mode only and generic; it states the same `trial_end`, so it can repeat but not
  contradict. The app doesn't consume `customer.subscription.trial_will_end`.

## Audit methodology note (September 2026) — read before the next claims audit

The July 2026 claims-audit pass checked every customer-facing number against this table and found no
mismatches. It still missed a live, false billing statement on the operator dashboard (`"Booked
interviews land here. They're what you're billed on."`, `src/app/dashboard/page.tsx`) — found only later,
by accident, while auditing something else. The number wasn't wrong (there was no number in that
sentence). The *mechanism* it described was wrong: it told the operator billing is metered by bookings,
when billing is a flat $4,788/year regardless of bookings or candidates.

That's a different question than the one the July audit asked. "Does the number match this table" finds
a wrong price. It does not find a sentence that's numberless but still makes a false claim about how
money works — per-booking, per-candidate, per-anything-metered, when the real mechanism is flat. Before
this was caught, the product had described its own pricing three incompatible ways across three
different surfaces: sales material describing per-qualified-candidate, this dashboard line describing
per-booked-interview, and Stripe actually charging flat annual — and the live one, on the page a paying
operator sees every time they log in, was the wrong one.

**The next audit should ask both questions per claim**, not just the first:
1. Does the number match the canonical claims table?
2. What does this sentence claim about *how* money works — metered, flat, per-outcome, per-time — and
   does that mechanism match what `src/lib/billing.ts` and the live Stripe subscription actually do?

Fixed September 2026 — see the canonical claims table below for the corrected wording.

## Canonical claims

| Claim | Approved wording | Notes |
|---|---|---|
| Price | $4,788/year (about $399/month) covers up to 3 locations, plus $1,200/year (about $100/month) for each extra location. In an operator-specific surface, state their total: "$7,188 a year (about $599 a month) for your 5 locations". | December 1, 2026: replaces "every location included" for new signups (see the location-based pricing section; pre-December customers keep that wording). `annualPricePhrase()` / `annualPriceParenthetical()` in `src/lib/pricing.ts` produce every customer-facing version. Recurring. Standard, ongoing pricing — not an introductory or limited-time rate. The monthly figure is kept as an anchor alongside the real (annual) price and interval — never state the monthly figure alone, since that's not what the card is actually charged. |
| Setup fee | $149, charged today, at checkout | September 2026: AFRA can't float the ManyChat Pro cost (~$39/mo) that's due before an operator's own subscription generates revenue, so both signup paths now charge this identically at checkout — phone (Stripe Payment Link `plink_1UEFYvDG3GjLuRJ6pvuZuArC`) and web (`createFoundingCheckout`, `SETUP_FEE_CENTS` in `src/lib/billing.ts`). Not part of the trial mechanism — it's charged immediately regardless of trial status. The welcome email (`sendWelcomeAwaitingSetupEmail`) states it'll be refunded if AFRA's own setup is at fault on the onboarding call — a founder-discretion remedy for a specific failure, not a blanket refund policy; don't generalize it into "money-back" language elsewhere. |
| Billing disclosure | Any copy that mentions the trial or the price must disclose the $149 setup fee charged at signup. Where a surface states when the subscription starts: 3 days after the 20th screened candidate. Where a surface states the guarantee: if we can't get you 20 screened candidates in the first 30 days, we refund the $149 and cancel. | November 2026: the "or at 60 days" clause is retired for new signups (see the 30-day guarantee section). Facts as implemented (October 2026), see "Billing disclosure — facts from code" below. Never say or imply nothing is charged at signup ("no setup fee," "nothing charged until the trial ends," "card never touched," "$0 today"). |
| The trial | $149 to set up. Nothing more until 20 screened candidates. No 20 in your first 30 days: we refund the $149. (Exact timing, where a surface states when the charge happens: 3 days after the 20th screened candidate.) | November 16, 2026: replaces "or 60 days" (legacy signups keep it). **October 7, 2026:** customer-facing copy no longer calls the trial "free" (the $149 is charged on day one); the Terms still use the defined term "Free Trial" (§5(c)), which is legal text, not marketing. A card is required to start (Stripe's default for subscription-mode Checkout). The $149 setup fee above is charged immediately; the $4,788/yr subscription itself charges nothing further until the trial ends. `FREE_CANDIDATE_CAP` / `TRIAL_DAYS_BACKSTOP` in `src/lib/billing.ts` — unchanged by the September 2026 interval change; the trial mechanism doesn't depend on the subscription's interval. "Screened" means passed your screening (`Candidate.stage` reaching `"screened"` or beyond) — a candidate who doesn't pass never counts against the free 20. **October 6, 2026:** the subscription starts 72 hours after the 20th screened candidate (or at 60 days) — see "Trial end timing". |
| Cancel anytime | You can cancel any time. During the trial, nothing further is owed beyond the $149 setup fee already charged at signup (refunded automatically only if we haven't reached 20 screened candidates by day 30). After the trial, canceling stops the next renewal but does not end early or refund the year already paid for — you keep access through the end of that year. | Self-serve, from the dashboard (`cancelSubscriptionAction`, behind a confirm step that states the consequence) — a real Stripe cancellation, not a support-ticket process. Mechanism (`cancelBilling`, `src/lib/activation.ts`): an `active` subscription is set to `cancel_at_period_end` (access continues, `Operator.subscriptionCancelAt` shows the end date); `trialing`/`past_due` cancel immediately. Before September 14, 2026 every cancel was immediate, which made this row false for paid operators. The "stop paying immediately" reading was accurate under the monthly interval; it is NOT accurate under annual and must not be implied. The $149 setup fee (added after this section was last written) is separately non-refundable except the founder-discretion remedy described in the Setup fee row above — don't let "nothing is owed" language imply the setup fee itself was never charged. `content/legal/terms.md` §5(b), §6 and §7(c) corrected for the setup fee September 14, 2026 (`LEGAL_DOC_VERSION` 2026-09-14). |
| ~~Structural pricing advantage (landing page)~~ | ~~"One flat rate: no per-location fees, no per-seat charges. Most platforms charge per location; AFRA doesn't."~~ **Retired December 1, 2026**: false under location-based pricing. | Punctuation updated in the August 2026 redesign pass (em-dash removed site-wide from customer-facing copy; substance unchanged). Static, location-agnostic — the landing page doesn't know an operator's location count yet. Describes the flat-vs-per-location *structure*, never a fabricated savings dollar amount or a named-competitor comparison. |
| ~~Per-location reflection (wizard, post location-count)~~ | ~~"Across your {bucket} locations, that's as low as ~${X}/location/month"~~ **Retired December 1, 2026**: replaced on wizard step 4 by the operator's exact total and "$4,788 covers your first 3 locations, plus $1,200/year for each of the other N." | Personalized, decided 2026-08-01. `X` = `perLocationMonthlyDollars()` in `src/lib/qualification.ts`, which as of the September 2026 annual repricing divides `ANNUAL_PRICE_CENTS` by 12 *before* dividing by location count — this stays a MONTHLY-equivalent per-location figure even though the underlying price is annual (do not remove the /12; that's the exact bug this note exists to prevent). Computed off each location bucket's *upper* bound (honest floor — the true per-location cost for anyone in that bucket is at or below `X`). Suppressed entirely for the 1-2 location bucket, where the framing is weakest. Never fired on the landing page (no location count known there) — wizard step 4 only. |
| Renewal | Recurring annual subscription, billed to the card on file until canceled | Standard subscription renewal — no separate renewal conversation. Retired: the old one-time-charge "we'll reach out before your year is up" language and its backing TODO in `billing.ts` — a subscription (annual or otherwise) is the renewal mechanism, Stripe renews it natively. We email a reminder about 30 days before each annual renewal (renewal notice, below). See `content/legal/terms.md` §7(a). |
| Time to live | Setup takes about a minute. You're live within 7 days. | See "7-day promise" below |
| 7-day promise | If you're not live within 7 days, we'll help you get there | No longer backed by a money-back guarantee (retired below) — the trial itself is the risk reversal for the $4,788/yr subscription, which charges nothing regardless of the 7-day timeline (the $149 setup fee is separate — see the Setup fee row above, charged at signup either way). Do not restore "or you don't pay" wording; it implied a guarantee mechanism that no longer exists. |
| Core outcome | Every applicant gets an answer in seconds and your questions; everyone who finishes lands in your Sheet, and you decide who to call. (Knockouts-model operators only: "screened against your criteria".) | AFRA never books an interview itself — no calendar integration exists (confirmed in the Phase 1 audit: `UnbuiltCalendarProvider` throws, the live ManyChat flow has no scheduling node). The candidate books, using the operator's own booking link — required at onboarding step 7 specifically so this claim is true for every operator. |
| Screening capability | InstaHire model (all new operators): applicants answer the operator's questions; nobody is screened out, and every finished application reaches the operator. Do not claim screening out, scoring, ranking, grading, or "top candidates." | `Operator.screeningModel` (`screenOutSlugs`, `src/lib/screeningQuestions.ts`): under "instahire" no answer disqualifies and no work-authorization question is asked. Knockouts-model operators keep automated, operator-specific knockouts (`evaluateDisqualification`). Competency answers are stored as raw free text and read manually. No AI grading exists in this repo. |
| Brand name | sandoitchi — always lowercase, including at the start of a sentence, in headings, metadata, alt text, and internal docs | sandoitchi's own styling. Never capitalize it; `git grep -n "S[a]ndoitchi"` should return nothing. |
| Proof | **7 hires from one post. The first in five days.** / sandoitchi, Houston. 38 applicants. $0 in ads. / "sandoitchi has hired this way since 2025, in Dallas and Houston." — short form (stat strips, badges, meta/OG description): "sandoitchi: 7 hires from one post and a story, the first in 5 days. $0 in ads." | November 2026: replaces the Dallas pilot figures (58 applicants, 4 hires, 3 days) to match the sales script. sandoitchi approved being named publicly with the Houston figures (November 16, 2026). Raw figures — never "qualified," never a percentage, no retention claims. See sourcing note below. |
| Cost anchor | **Pays for itself at five hires.*** / Every open shift gets covered at overtime. AFRA fills it in days, not weeks. | Approved verbatim (October 2026). Sits directly beside the $4,788/year price on the landing page's pricing card. Not added to billing, legal, dashboard, email, or checkout surfaces. |
| Footnote | *Est. from time-to-fill and overtime at $20/hr, per NRA and Black Box 2025 benchmarks. Results vary. | Required once, in small muted text, on any page that shows a line ending in "*" (the ~$4,000 value and the five-hires anchor are both estimates). |
| Delivery status | Describe what AFRA does structurally (screens applicants, feeds candidates into your existing process). Never state or imply that the self-serve platform currently has real operators running through it live, or that a real candidate has gone end-to-end via a live Instagram DM through a real ManyChat flow. | As of September 2026, the delivery chain is proven only as far as: a curl request to `/api/manychat/webhook` correctly creates/rejects a `Candidate`. No operator has ever connected a real, confirmed ManyChat flow end-to-end (`ChannelConnection.status` has never reached `"connected"` for any real operator). The sandoitchi proof numbers (58 applicants/4 hires/3 days; 58% completion/10 qualified in 7 days) are from the original *manual* pilot, true and usable as-is, and are a separate claim from "the current platform is live" — don't let copy blend the two. Structural/mechanism claims ("it runs on the Instagram you already use," "candidates get screened") are fine since that's what the code does when exercised; volume or liveness claims about the current customer base are not, until this changes. |

## Retired claims (do not resurrect without a new pricing decision)

- ~~"Follow up in one tap" / "One-tap reminders" / "One-tap follow-up reminders" / "follow-up is one tap"
  (landing hero, feature card, section heading, pricing and FAQ lists) and the dashboard's "one-tap
  reminders finishes in your dashboard"~~ **Retired, September 2026.** No follow-up or reminder feature
  exists: `src/lib/nudge.ts` is a logging stub, and there is no ManyChat saved reply. Operators follow up
  by messaging the candidate in the same Instagram chat themselves. Don't claim reminders, one-tap
  follow-up, or fewer no-shows until sending is actually built.

- ~~"Booked interviews land here. They're what you're billed on." (`src/app/dashboard/page.tsx`, operator
  dashboard, both the active and quiet pipeline views)~~ **Retired, September 2026 — see the audit
  methodology note above.** Live on every paying operator's dashboard, and false: billing is flat
  $4,788/year, unrelated to booking count. Replaced with wording that states the actual mechanism:
  bookings land here for tracking, and separately, billing is flat annual with the 20-candidate/60-day
  free trial. Do not reintroduce any "billed on"/"billed per" framing tied to bookings, candidates, or
  any other countable outcome — there is no metered pricing anywhere in this product.

**September 2026 update — reversing a prior entry, not silently editing it:** the August 2026 version of
this file banned annual framing outright ("the price is a recurring $399/month"). That guardrail was
correct for what it was written to prevent at the time — the *one-time* $4,788/yr charge, which had no
trial mechanism. It does not apply to what exists now: a genuinely *recurring* $4,788/yr subscription,
which supports the trial exactly the same way the $399/mo subscription did. The line below is struck
through and replaced, not deleted, so the next person reading this sees a decision, not drift.

- ~~"$4,788/year" / "billed once" / "per year" / any annual framing — the price is a recurring
  $399/month~~ **Reversed, September 2026.** The price is now $4,788/year, recurring — annual framing is
  the current, correct claim (see canonical claims table above). What remains genuinely retired: "billed
  once" and any language implying a one-time, non-renewing charge — that was true of the pre-August-2026
  model and has never been true of either subscription version since.
- Stating the monthly figure ($399/mo) *alone*, without the real annual price and interval — the anchor
  framing ("$4,788/year — about $399/month") is required precisely so nobody reads the monthly number as
  what their card is actually charged.
- "30-day money-back guarantee" (unscoped) / "paid from day one" — still retired as worded. The November
  2026 guarantee is narrower: it refunds the $149 setup fee only if AFRA hasn't reached 20 screened
  candidates in 30 days. State it that way, never as a general money-back promise.
- "we'll reach out before your year is up" / any renewal-notice-call framing — a subscription renews
  itself; there is no annual renewal conversation to have
- "$1,990 first year" / any two-tier price, "10 founding operators" / "first 10 only" / any spot count,
  "July 31, 2026" / any deadline, "25% standing discount" / "founding rate locked" / any grandfathered
  renewal price (all pre-date the August 2026 repricing, still retired)
- "Founding Operator" as a customer-facing label or identity (dashboard, welcome page, confirmation
  email) — operators are simply AFRA customers now, no cohort badge

The seat-cap mechanism itself (`FOUNDING_SPOTS_TOTAL`, `countActiveFoundingOperators()` in
`src/lib/activation.ts`, the checkout-time gate in `src/app/onboarding/actions.ts`) **still exists in
code** as an internal operational safety valve — it is silent now, not a marketing claim, and should
never resurface as customer-facing copy. If it fires, the decline message is generic capacity/waitlist
language, not a founding-cohort reference. Likewise `createFoundingCheckout`/`startFoundingCheckout`/
`confirmFoundingPayment`/`plan: "founding_annual"` remain pre-existing internal identifiers, unchanged —
not customer-facing, not renamed as part of this repricing (same precedent as the August 2026 pass).

## Billing disclosure — facts from code (not customer-facing)

Verified October 2026 against the code; copy must describe exactly this.

- **Setup fee:** $149 (`SETUP_FEE_CENTS`, `src/lib/billing.ts:29`), a second, non-recurring line item on
  the subscription-mode Checkout Session (`createFoundingCheckout`, `src/lib/billing.ts:349-367`), so it
  is charged immediately at checkout, independent of the trial.
- **Trial / first subscription charge:** the $4,788/yr subscription (`ANNUAL_PRICE_CENTS`,
  `src/lib/billing.ts:18`) is created with `trial_period_days: 60` (`TRIAL_DAYS_BACKSTOP`,
  `src/lib/billing.ts:42,381`). Reaching the 20th screened candidate (`FREE_CANDIDATE_CAP`,
  `src/lib/billing.ts:41`) moves `trial_end` to 72 hours later (`TRIAL_CAP_NOTICE_HOURS`,
  `src/lib/billing.ts:46`; `scheduleTrialEndForCandidateCap`, `src/lib/activation.ts:648-687`), never
  later than the 60-day backstop. The first subscription charge happens at whichever comes first.
- **Card:** required at signup. Subscription-mode Checkout collects a payment method by default
  (`src/lib/billing.ts:325-328`); `trial_settings.missing_payment_method: "cancel"` is only a fallback
  (`src/lib/billing.ts:382-386`).
- **Cancellation:** during the trial, cancel is immediate and the subscription is never charged; after it
  has charged, cancel is at period end with access through the paid year (`atPeriodEnd =
  billingStatus === "active"`, `src/lib/activation.ts:403`; `cancelSubscription`,
  `src/lib/billing.ts:256-263`).
- **Refunds (November 2026):** the guarantee refund is implemented: `honorGuarantee`
  (`src/lib/activation.ts`) refunds every succeeded charge on the customer (`refundAllCharges`,
  `src/lib/billing.ts`, idempotency-keyed per charge) and cancels the subscription, once per operator
  (`guaranteeRefundedAt` claim). Terms §5(b)/§5(c) describe it. Otherwise the setup fee is still not
  refunded by canceling, and §7(c) still allows no partial refund after the subscription charges.

## Proof stat — sourcing note (not customer-facing)

- **Current figure (November 2026):** sandoitchi, Houston, TX — one location. 38 applicants and 7 hires
  over about two weeks (Oct 23 – Nov 9, 2026), from one organic Instagram post and story, $0 ad spend.
  Source: the location's hiring Google Sheet and its cell edit history ("Reached Out?" / "Hired?").
  Public naming with these figures approved by sandoitchi, November 16, 2026.
- **Stat strip (November 30, 2026, rev. 2), from the live "Sando Hiring Dashboard" and its cell edit history
  (Sheets > right-click > Show edit history), read November 30:**
  - **165 applicants sourced for sandoitchi**: unique people across every campaign tab (Response_DTX_2025 31,
    Response_Denver_2026 69, Response_TEMP_2026 22, Response_Houston_2026 39, Response_Dallas_2026 5 = 166, minus 1
    person in both TEMP and DTX). 170 applications before de-duplicating. Excludes the "Example", "Test Tester",
    "Hello Hi", "Just just" and test@me.com rows.
  - **14 applied in the first 24 hours**: Houston "Applied Date", counted from the first application (Oct 23, 17:05).
    28 in the first 7 days, 35 in the first 14.
  - **5 days from post to first hire**: the first two Houston "Hired?" cells were set to Y on Oct 28 (5:28 PM, 5:40 PM),
    5.0 days after the first application. Hire log, in order: Oct 28, Oct 28, Oct 29, Oct 29, Nov 10, Nov 10, Nov 11.
    Median 5.0 days from an applicant's application to their hire being logged.
  - **Correction, "7 hires in two weeks"**: the edit history shows 4 hires logged by day 6 and all 7 by day 19
    (Nov 11). Two of the last three were logged in one batch on Nov 10, 8:50 PM, alongside reach-outs, so the hires may
    have happened earlier, but the log can't show it. The homepage and OG image now say "7 hires from one post. The
    first in 5 days." The re-voiced VSL (November 30, voice "Fraser") says "seven hires, the first one just five days
    in" and its stat card reads "hires, the first in 5 days". The sales script (afra-start), the practice page and
    `canon3.py` were updated Dec 1 to "7 hires from one post and a story, the first one five days in." No asset
    says "two weeks" any more.
  - The edit history records when the manager updated the Sheet, which is no earlier than the event itself. "Reached
    Out?" was mostly filled in batches (Oct 26, Oct 28, Nov 2, Nov 8, Nov 10); median 2.2 days from application.
    That number is internal only, never public.
- **Evergreen proof (December 10, 2026).** The site states only figures that stay true as sandoitchi keeps posting,
  so a new post never needs a site update:
  - **"150+ applicants sourced for sandoitchi"** (stat strip, playbook heading) is a floor under the 165 unique people
    counted above. Replaces the exact "165". Raise the floor only on purpose, never to a live count.
  - **"sandoitchi has hired this way since 2025, in Dallas and Houston."** Sheet tabs: Response_DTX_2025
    (Dallas, Aug–Oct 2025), Response_TEMP_2026 (Dallas, State Fair, Aug–Sep 2026), Response_Houston_2026 (Houston,
    two posts: Oct 23 and Dec 8, 2026). Response_Denver_2026 (Denver, Mar 2026) counts toward the 150+ applicants,
    but Denver is left out of the public line by Morgan's choice (December 10).
  - "7 hires from one post", "the first in five days" and "14 in the first 24 hours" describe the first Houston post
    only, so later posts don't change them.
  - Not public: the second Houston post (from Dec 8) brought 10 applicants and 1 hire in its first two days, read
    December 10. Kept here for sales conversations, not on the site.
- **Previous figure (retired from the site):** sandoitchi, Dallas, TX — 58 applicants, 4 front-of-house
  hires, 3 days, from a single Instagram story, $0 ad spend. Approved October 2026.
- **Value estimates:** "~$4,000 in value" and "pays for itself at five hires" ($4,788/yr) are estimates
  from time-to-fill and overtime at $20/hr per NRA and Black Box 2025 benchmarks, as supplied with the
  approved copy. Always footnoted on-page.
- **Retention:** no retention claims in public copy ("stayed," "retained," counts, percentages). The
  underlying figure is sales-only and is not recorded in this public repo.
- **Measurement:** as reported to the implementer during the claims-audit brief (July 2026). No independent
  date range or raw data export was available at the time this file was written — if a more precise
  date range or backing data becomes available, add it here rather than in any customer-facing copy.
- **"Google Sheet", never "dashboard" (December 10, 2026):** every homepage line that said candidates land "in your
  dashboard" now says "Google Sheet", matching the product and the sales script.
- Implemented in `src/app/page.tsx`'s `PROOF`, `COST_ANCHOR` and `FOOTNOTE` constants — the `PROOF`
  comment repeats the "do not fabricate or alter these numbers" rule.

## Lifecycle emails

Four transactional emails, all in `src/lib/mail.ts`, all Resend-with-console-stub (same seam as every
other outbound email), all carrying a magic-link straight into the dashboard (reuses
`createLoginToken()` from `src/lib/auth.ts`, the same token issuance `sendReadyToConnectEmail` uses).
None claim auto-renewal or autonomous follow-up. If the price, trial, or renewal wording in this file
changes, all four must be updated in the same pass.

Superseded: `sendFoundingPurchaseConfirmationEmail()` (single variant, one-time-charge era) was replaced
outright by the welcome email below — it sent exactly the moment the welcome email now sends, so running
both would double-send. The function and its backing field (`Operator.purchaseConfirmationEmailSentAt`)
were removed from the send path; the DB column stays (additive-only migration policy) but is no longer
written.

**Welcome** — `sendWelcomeAwaitingSetupEmail()`, sent from `confirmFoundingPayment()`
(`src/lib/activation.ts`) on the verified-webhook path (`checkout.session.completed`). States the $149
setup fee was actually charged today (see the Setup fee claims row above) and the $4,788/yr trial terms
(20 free screened candidates, 60-day cap) for what comes after. This is the only place a web signup's
onboarding call gets booked (`bookingUrl` — `OPERATOR_ONBOARDING_CALL_URL`, `src/lib/constants.ts`) —
mirrors the dashboard's own awaiting-setup banner. `sendWelcomeAssignedEmail()`, the flow-pool-assigned
variant, was deleted along with the pool (never stocked, permanently unreachable — see
`manychatPool.ts`'s removal). Idempotent via `welcomeEmailSentAt`.

**You're live** — `sendYoureLiveEmail()` / `sendYoureLiveLowReachEmail()`, sent from `connectChannel()`
(`src/lib/activation.ts`) on the channel's first genuine transition to `"connected"` — fires from the
shared orchestrator, not any one caller, so it fires identically regardless of which path triggers the
connect. Low-reach variant (`Operator.reachFlag`, see `src/lib/qualification.ts`) adds the three real,
already-live traffic mechanics (dashboard QR code, bio link, keyword-on-every-post) plus a concierge
offer — `reachFlag` stays concierge-only context, never a rejection. Idempotent via `liveEmailSentAt`.

**Day-20 check-in** — `sendCheckinEmail()`, sent by the `/api/jobs/run-scheduled-emails` job (Vercel
Cron, daily) for every operator whose `checkinEmailDueAt` (set at checkout confirmation, confirmation
date + 20 days) has passed and who hasn't received it yet. Filtered to `billingStatus` in `("trialing",
"active")` — day 20 lands almost always mid-trial under the trial model (it runs up to 60 days), so
"trialing" must be included, not just "active." Idempotent via `checkinEmailSentAt`.

**Trial ended** (new) — `sendTrialEndedEmail()`, sent by `applyStripeStatus()` (`src/lib/activation.ts`)
the moment an operator's subscription leaves `"trialing"` — the single shared reconciliation point for
BOTH ways a trial can end (the candidate cap, 72 hours after the 20th via `scheduleTrialEndForCandidateCap` — see "Trial end timing" above — or Stripe's
own 60-day backstop, `trial_period_days` on the subscription — no app code triggers that one). States
plainly that billing has started at $4,788/year (about $399/month); never a surprise. Idempotent via
`trialEndedEmailSentAt`.

**Trial ending soon** (shipped, September 2026) — `sendTrialEndingSoonEmail()`, sent by
`/api/jobs/run-scheduled-emails` via a second, independent find/claim/send loop
(`runTrialEndingSoonJob`) `TRIAL_ENDING_SOON_DAYS_BEFORE` (7) days before the trial's 60-day backstop.
Motivation: Stripe's own `customer.subscription.trial_will_end` webhook fires a fixed 3 days before
trial end — inadequate notice for a $4,788 charge — and isn't configurable to fire earlier. Computes the
trial-end date via `billing.ts`'s `trialBackstopDate()`, the SAME function `describeBilling()` uses for
dashboard display — one source of truth, not two that can drift. `daysRemaining` is computed fresh at
send time (not hardcoded to 7), so the copy stays accurate even if the job runs a day or two late.
Idempotent via `trialEndingSoonEmailSentAt` (same claim-before-send idiom as `trialEndedEmailSentAt`).
Filtered to `billingStatus: "trialing"` and `trialCapReachedAt: null`, which deliberately excludes an
operator who reached the candidate cap (they get the 3-day notice with the real date instead), and an
operator who already canceled — neither has anything left to
warn about. `replyTo` set to `CONTACT_EMAIL`, same as every other lifecycle email — see "From address"
note below.

**Renewal notice** (September 2026) — `sendRenewalNoticeEmail()`, sent by `/api/jobs/run-scheduled-emails`
(`runRenewalNoticeJob`) `RENEWAL_NOTICE_DAYS_BEFORE` (30) days before each automatic annual renewal. Backs
the Terms §7(a) reminder commitment and state auto-renewal notice rules (15-45 days for yearly terms in some
states; confirm with counsel). The renewal date is `Operator.subscriptionRenewsAt`, synced from Stripe's
current period end in `applyStripeStatus`; it's null while trialing or once a cancel is scheduled, so those
operators never get it. Idempotent per renewal via `renewalNoticeSentForRenewsAt` (stores which renewal date
was noticed), so each year's renewal gets exactly one notice. States date, $4,788 amount with the monthly
anchor, card-on-file charge, and how to cancel.

All six repeat the trial/pricing terms verbatim from this file where they mention them. Approved
final copy — see git history for the exact text; don't paraphrase further without re-checking against
this table.

**From address:** every lifecycle email's visible `From:` header is `MAIL_FROM` (or the
`login@afravisibility.com` default), but every one of them sets `reply_to` to `CONTACT_EMAIL`
(`morgan@afravisibility.com`, `src/lib/constants.ts`) — so "Reply any time. This comes straight to me."
is genuinely true regardless of what the From header shows. Verified in code, not independently verified
that `morgan@afravisibility.com` itself is an actively monitored inbox — that's an operational fact, not
a code fact.

## ToS backing

Every marketing claim with a real commitment behind it has a corresponding Terms of Service clause:

| Claim | ToS clause |
|---|---|
| $149 setup fee, charged at checkout, not refunded by canceling | §5(b), §6, §7(c) |
| No 20 screened candidates in 30 days: $149 refunded and canceled | §5(b), §5(c) |
| Nothing more until 20 screened candidates (subscription starts 3 days after the 20th) | §5(c) |
| Cancel any time, no subscription charge during the trial | §5, §6, §7 |
| $4,788/year covers up to 3 locations, +$1,200/year per extra location, recurring until canceled (pre-December 2026 accounts: flat $4,788 for every location) | §5(a), §7 |
| Self-serve cancellation; canceling after the trial keeps access through the paid year | §7(c) |

If a future marketing claim doesn't have a corresponding clause here, that's a flag to add one before
shipping the claim — not to ship the claim without one.

## Out of scope for this file

- Canva ad creative and Meta campaign primary text — updated separately; match wording to this table,
  not the reverse. **Known stale, and now confusing rather than just outdated**: the current carousel
  decks and campaign copy show "$4,788/yr" from the pre-August-2026 one-time-charge era — that dollar
  figure now happens to match the current price again (September 2026 repricing), but the *mechanism* in
  that old ad copy (one-time charge, "paid from day one," no trial) does not match what's actually sold
  today (recurring annual subscription, 20-candidate/60-day free trial). Do not assume old "$4,788/yr" ad
  material is safe to reuse just because the number matches — check the surrounding claims, not just the
  price. Older material ($1,990/"10 founding operators") is stale on both the number and the mechanism.
  Fix before any future ad spend — an ad promising terms that don't match the page is the exact failure
  mode this file exists to prevent.
- Pricing strategy itself (that the standing price is $4,788/year, framed with the $399/month anchor,
  with a 20-candidate/60-day trial) — decided, not open for revisiting here.
- The Meta trial→paid conversion pixel event (the real revenue signal, as opposed to `StartTrial` at
  signup) is a deliberately descoped fast-follow — see the doc comment on `getCheckoutSessionAmount` in
  `src/lib/billing.ts` for why and what the eventual fix looks like.

## VSL and free offer (approved November 30, 2026)

Approved by the founder for the public VSL (`public/afra-vsl-2027.mp4`, homepage player and `/watch`):

- **"100 comments on the post"**: from sandoitchi's Houston post as shown in `sandoitchi-houston-post-v2.jpg`.
- **"2 in 3 hospitality applicants quit before they finish"**: third-party, credited on screen (Pin, "Applicant
  drop-off rates," April 2026: 68% of hospitality applications abandoned). Industry-wide, never blended with
  sandoitchi's own numbers.
- **"We put your post in front of local job seekers. You never pay for the ads."**: the current offer. AFRA pays
  for the boost; never state a budget or cap.
- **"Answered in 4 seconds"**: an example figure inside the demo, always under its "example only" label.

**Free hiring post** (offer bar and the band under the stat strip): "we'll make your Instagram hiring post, with your logo, in
48 hours" and "We make 10 a week." Same offer and limits as the sales script. Requests come through the
three-field form on the homepage (`#free-post`: restaurant, Instagram handle, email), saved as a `Lead` with
reason `free_post` and emailed to FULFILLMENT_EMAIL (or CONTACT_EMAIL) with Reply-To set to the requester. The
confirmation promises an email within 48 hours, and a schedule if that week's 10 are taken.

**Free playbook** (homepage, after the case study): four lessons. Its numbers are the Houston ones above (14 in the
first 24 hours, 28 in the first week). Advice, not claims about AFRA's performance.

## Pricing off the homepage (November 30, 2026)

The founder moved pricing to the sales call: the homepage and /watch no longer show the $149 setup fee, the annual
price, the trial or the guarantee, and their call to action is the free hiring post (`FreePostLink`, cta_click
elementId `free_post_<placement>`, which scrolls to the request form). The FAQ answers "How much does AFRA cost?" with "We go over pricing on a short
call… Your price depends on how many locations you run." (December 1, 2026; was "One price covers every
location you run.") With no price on the page, the Billing disclosure and cost-anchor
rules have nothing to attach to there; they still apply wherever a price appears (onboarding, checkout, the sales
call, email). The "Pays for itself at five hires.*" line and its footnote left with the pricing card.

Free post showcase: the middle image is sandoitchi's real Houston post (approved client, public by name). The two side
images are generated samples for made-up restaurants ("Lupita's Tacos", "Hollow Oak Coffee") and the caption says so.
Never swap in a real non-client brand: non-client makeovers stay in private outreach.

## Accent (November 30, 2026)

Amber is the video's accent, so the site dropped it: primary buttons are the navy ink with cream text, and emphasis
is the sand marker (`.hl`, `--color-highlight`) behind words. Text is never sand-colored.

