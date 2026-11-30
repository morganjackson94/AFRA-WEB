import type { Metadata } from "next";
import Image from "next/image";
import { DemoModal } from "./DemoModal";
import { BackgroundSlideshow } from "../components/BackgroundSlideshow";
import { CountUp } from "../components/CountUp";
import { BookCallButton } from "../components/BookCallButton";
import { CTA } from "../components/CTA";
import { FaqItem } from "../components/FaqItem";
import { Bolt, Check, Filter, Instagram } from "../components/Icons";
import { LandingViewTracker } from "../components/LandingViewTracker";
import { LegalLinks } from "../components/LegalLinks";
import { Magnetic } from "../components/Magnetic";
import { RaceNarrative } from "../components/RaceNarrative";
import { StepsSketch } from "../components/StepsSketch";
import { Reveal } from "../components/Reveal";
import { Stagger } from "../components/Stagger";
import {
  ANNUAL_PRICE_CENTS,
  FREE_CANDIDATE_CAP,
  SETUP_FEE_CENTS,
  GUARANTEE_DAYS,
  TRIAL_CAP_NOTICE_HOURS,
} from "../lib/billing";
import { CONTACT_EMAIL } from "../lib/constants";
import { getLegalDocContent } from "../lib/legalDocs";

const SECTION = "mx-auto max-w-[1120px] px-6";
// Major-section rhythm: a warm hairline divider + generous vertical air.
const SECTION_DIVIDED = `${SECTION} border-t border-line py-24 md:py-32`;

// Standing annual price (see docs/CLAIMS.md, entry dated 2026-09 reversing
// the prior ban on annual framing). $399/mo was a real subscription too — a
// genuine free trial (nothing more until FREE_CANDIDATE_CAP screened
// candidates; GUARANTEE_DAYS refund if not reached) needs a subscription, not a one-time charge,
// regardless of interval — so switching the interval to annual doesn't
// disturb the trial mechanism at all. Approved framing keeps the monthly
// figure as an anchor: "$4,788/year — about $399/month" — so both are
// derived here, never hand-typed at call sites.
const PRICING = {
  priceAnnual: `$${(ANNUAL_PRICE_CENTS / 100).toLocaleString("en-US")}`, // $4,788
  priceMonthlyEquivalent: `$${Math.round(ANNUAL_PRICE_CENTS / 12 / 100)}`, // $399
  setupFee: `$${SETUP_FEE_CENTS / 100}`, // $149
  freeCandidateCap: FREE_CANDIDATE_CAP,
  guaranteeDays: GUARANTEE_DAYS, // 30
  capNoticeDays: Math.round(TRIAL_CAP_NOTICE_HOURS / 24), // 3
};

// The founder's own sales-call calendar — distinct from Operator.
// bookingLinkUrl (each operator's own candidate-interview booking link, set
// during onboarding). Renders nothing when unset rather than a dead link.
// Deliberately a quiet text link, never competing with the primary CTA.
const SALES_CALL_URL = process.env.SALES_CALL_URL;

function BookACallLink({ className = "" }: { className?: string }) {
  const url = SALES_CALL_URL;
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={`text-[14.5px] font-medium text-ink-soft underline decoration-line-strong underline-offset-4 transition-colors duration-150 hover:text-ink ${className}`}
    >
      Book a call with us
    </a>
  );
}

// Bento cells below render these four; the image cell carries the booking
// feature (the most visual of the four), the rest are text cells with
// deliberately varied grounds so the grid has rhythm, not four twins.
const FEATURES = {
  replies: {
    icon: Bolt,
    title: "Instant replies",
    body: "Answer every applicant the moment they message, day or night. Reliable, so no one waits.",
  },
  screening: {
    icon: Filter,
    title: "Smart screening",
    body: "A few questions sort the serious applicants from the maybes.",
  },
  instagram: {
    icon: Instagram,
    title: "Runs on your Instagram",
    body: "Applicants message the account they already follow. You see every candidate and their answers in one dashboard.",
  },
  booking: {
    title: "Candidates book their own interview",
    body: "They pick a time you're actually free. It lands on your calendar.",
  },
};

// The single real result from sandoitchi's pilot, approved by sandoitchi for
// public use by name — do not fabricate or alter these numbers; if more proof
// arrives later it becomes its own honest addition, not more content jammed in
// here. Source + methodology: docs/CLAIMS.md. Copy is approved verbatim. Never
// described as "qualified", never rendered as a percentage, and no retention
// claims ("stayed", "retained") in public copy. Every line ending in "*" needs
// FOOTNOTE on the same page.
// November 2026: Houston figures (docs/CLAIMS.md, Proof row), replacing the
// Dallas pilot's 58/4/3. Leads with hires, the strongest number.
const PROOF = {
  stat: 7,
  sub: "sandoitchi, Houston. 38 applicants. $0 in ads.",
  short: "sandoitchi: 7 hires from one post and a story, the first in 5 days. $0 in ads.",
  caption: "The post. sandoitchi, Houston, October 23.",
};

// The stat strip under the hero (acquisition.com-style proof bar). Sourced
// from sandoitchi's live hiring Sheet and its cell edit history
// (docs/CLAIMS.md, "Stat strip"): 165 people across every campaign tab, 14 of
// Houston's 38 in the post's first 24 hours, the first "Hired? = Y" logged 5
// days after the post went up, 7 hires in total. No dates: they go stale.
const PROOF_STRIP = [
  { n: "165", l: "applicants sourced for sandoitchi" },
  { n: "14", l: "applied in the first 24 hours" },
  { n: "5 days", l: "from post to first hire" },
  { n: "7", l: "hires from one post, $0 in ads" },
];

// Free value: what the sandoitchi campaigns showed, as four short lessons an
// operator can use with or without AFRA. Numbers are Houston's (same Sheet).
const PLAYBOOK = [
  {
    h: "Be ready on day one.",
    p: "14 of 38 Houston applicants came in the first 24 hours, 28 in the first week. The post's first day is when your best applicants are looking.",
  },
  {
    h: "Ask for a comment, not a link.",
    p: "“Comment JOBS” keeps the applicant inside Instagram. A link in bio sends them to a form on another site, and that's where people drop off.",
  },
  {
    h: "Screen in three questions.",
    p: "Experience, the role they want, and one real service question. Their answers tell you more than a resume, and they take two minutes on a phone.",
  },
  {
    h: "End with a booked time.",
    p: "The conversation should finish with an interview on your calendar, not “we'll be in touch.” Every day of back-and-forth is a day they can take another job.",
  },
];

// The free offer from the sales script (docs/CLAIMS.md, "Free hiring post"):
// a ready-to-post Instagram hiring post with their logo, within 48 hours,
// 10 a week. No signup path for it yet, so it starts as an email.
const FREE_POST_MAILTO = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Free hiring post")}&body=${encodeURIComponent("Restaurant:\nInstagram handle:\nRoles you're hiring for:\n")}`;

// Cost anchor — sits directly beside the annual price (docs/CLAIMS.md).
const COST_ANCHOR = {
  head: "Pays for itself at five hires.*",
  body: "Every open shift gets covered at overtime. AFRA fills it in days, not weeks.",
};

const FOOTNOTE =
  "*Est. from time-to-fill and overtime at $20/hr, per NRA and Black Box 2025 benchmarks. Results vary.";

const SITE_TITLE = "AFRA | Stop losing good applicants";

export const metadata: Metadata = {
  description: PROOF.short,
  openGraph: { title: SITE_TITLE, description: PROOF.short },
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: PROOF.short },
};

const STEPS = [
  { n: "01", h: "Connect your Instagram", p: "It's where applicants already message you. Nothing new for them to download." },
  { n: "02", h: "We answer & screen instantly", p: "Every applicant gets a reply in seconds and a few smart questions, automatically." },
  { n: "03", h: "Candidates book their interview", p: "Good applicants book a time themselves. No phone tag, no chasing." },
];

// Switching-cost objection handling, placed inside the mechanism section
// (not a new one) since it lands right after someone learns how the
// three steps work. A structural claim about what AFRA does, not a claim
// about live operator volume — see docs/CLAIMS.md's delivery-status note.
const STEPS_NOTE =
  "AFRA doesn't ask you to change how you hire. It runs on the Instagram you already use and puts screened candidates straight into the process you already have.";

const FAQ: { q: string; a: string | string[] }[] = [
  { q: "Do I need to run ads?", a: "No. It works with the Instagram posts you already make: comment-to-apply, link in bio, or a QR in your window." },
  { q: "How fast can I actually fill a shift?", a: "As fast as good applicants reply. AFRA answers them instantly, and candidates can book their interview the same day, so you're not waiting days to fill the floor." },
  { q: "What if it doesn't work for me?", a: "Nothing more is charged until we've screened 20 candidates for you. If we can't get you 20 in your first 30 days, we refund the $149 and cancel, and you owe nothing. You can also cancel any time before your 20th; nothing further is owed beyond the $149 setup fee." },
  { q: "How does follow-up work?", a: "AFRA replies to every applicant instantly and runs your screening questions on its own. It doesn't send reminders or chase candidates for you. To follow up with someone, message them in the same Instagram chat, where the whole conversation already is." },
  { q: "How long does setup take?", a: "Setup takes about a minute: connect Instagram, pick your role and calendar. You're live within 7 days." },
  { q: "How do applicants start the conversation?", a: "They comment or message a keyword on your hiring post. We set it up for you, so there's nothing to configure. If you want a specific word, just ask and we'll change it." },
  { q: "I run several locations. How does that work?", a: "Your plan covers all of them. Each location gets its own hiring link and its own pipeline, so applicants land in the right place." },
  { q: "Do I need to connect this to my POS or scheduling system?", a: "No. AFRA works alongside whatever you already use. Candidates and interviews live in your dashboard and your calendar. There is nothing to integrate." },
  { q: "What counts as a candidate?", a: "Someone who completes your screening and passes it. Applicants who don't meet your bar don't count toward your 20." },
  { q: "What happens after my trial?", a: "Three days after your 20th screened candidate, billing starts at $4,788/year (about $399/month) on the card you added at signup. You can cancel any time. Canceling during the trial means nothing further is owed beyond the $149 setup fee charged at signup. Canceling after means you're not renewed the following year, and you keep access through the year you paid for." },
  { q: "How does billing work?", a: "A one-time $149 setup fee is charged at signup. Once your trial ends, it's $4,788/year (about $399/month), covering every location, billed to the card on file each year until you cancel. One flat rate, no per-location fees. Cancel any time from your dashboard. After the trial, canceling stops the next renewal but doesn't refund the year already paid for, and you keep access through the end of that year." },
  {
    q: "What exactly do I get?",
    a: [
      "Instant replies to every applicant, day or night",
      "Automatic screening, so you only see people worth your time",
      "Candidates book their interview straight into your calendar",
      "One simple dashboard for every location",
      "Personal setup. We build and connect your flow for you.",
      "Nothing more charged until 20 screened candidates",
    ],
  },
];

export default function LandingPage() {
  return (
    // overflow-x-clip lets the enlarged hero phone bleed into the right gutter
    // without producing a horizontal scrollbar. `clip` (not `hidden`) doesn't
    // create a scroll container, so the sticky nav keeps working.
    <div className="bg-bg text-ink overflow-x-clip">
      <LandingViewTracker />
      {/* Offer bar — the free hiring post, the one offer that asks nothing. */}
      <a
        href={FREE_POST_MAILTO}
        className="block bg-accent px-6 py-2.5 text-center text-[13.5px] font-medium text-accent-ink transition-opacity hover:opacity-90"
      >
        <span className="font-semibold">Free:</span> we&apos;ll make your Instagram hiring post, with your logo, in 48 hours.{" "}
        <span className="underline underline-offset-4">Get yours →</span>
      </a>
      {/* Nav */}
      <nav className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur">
        <div className={`${SECTION} flex items-center justify-between py-4`}>
          <Image
            src="/afra-logo-mark.png"
            alt="AFRA"
            width={809}
            height={230}
            priority
            sizes="100px"
            // The logo asset is a cream mark cut for the old dark ground;
            // invert() lands it at a near-navy on paper. Interim until a
            // navy cut of the mark exists as its own asset.
            className="h-7 w-auto invert"
          />
          <CTA id="nav" tone="outline" />
        </div>
      </nav>

      {/* Hero — full-width poster headline (two lines, never more: the scale
          is planned around the line count, per the hero-scale discipline),
          then an asymmetric row: subtext + CTAs left, real product video
          right. Max 4 text elements (headline, subtext, CTAs): guarantee and
          setup reassurance live in pricing and the FAQ, not under the
          buttons. */}
      <header className={`${SECTION} pb-16 pt-12 md:pb-20 md:pt-20`}>
        <Reveal hero delay={120}>
          {/* Scale is capped (not the global t-display max) so this exact
              headline holds two balanced lines at every desktop width. */}
          <h1 className="t-display mb-10 max-w-[24ch] text-[clamp(3rem,6.5vw,5.25rem)] md:mb-14">
            Answer applicants <span className="text-accent">before they apply elsewhere.</span>
          </h1>
        </Reveal>
        <div className="grid grid-cols-1 items-start gap-12 md:grid-cols-[1fr_0.9fr] md:gap-16">
          <div className="md:pt-6">
            <Reveal delay={280}>
              <p className="mb-9 max-w-[38ch] text-[18px] leading-relaxed text-ink-soft">
                Answer every applicant in seconds. Candidates book their interview straight into
                your calendar.
              </p>
            </Reveal>
            <Reveal delay={420}>
              <div className="flex flex-wrap items-center gap-3">
                <Magnetic>
                  <CTA id="hero" size="lg" />
                </Magnetic>
                <DemoModal variant="ghost" />
              </div>
              <BookACallLink className="mt-5 block" />
            </Reveal>
          </div>

          {/* Real product screenshot — a transparent (RGBA) phone cutout. No
              box: it floats, with a drop-shadow hugging the phone silhouette,
              bleeding into the right gutter (root's overflow-x-clip hides the
              spillover). */}
          <Reveal delay={240}>
            <video
              src="/hero-phone3.mp4"
              poster="/hero-phone.webp"
              autoPlay
              loop
              muted
              playsInline
              aria-label="AFRA screening a job applicant by chat."
              className="mx-auto h-auto w-full max-w-[420px] rounded-[2.5rem] lg:mx-0 lg:max-w-none lg:w-[560px] [filter:drop-shadow(0_30px_50px_rgba(38,38,63,0.22))]"
            />
          </Reveal>
        </div>
      </header>

      {/* Proof strip — four sourced Houston numbers, big and plain, right
          under the promise (the acquisition.com move: claim, then numbers). */}
      <section className="border-t border-line">
        <div className={`${SECTION} py-10 md:py-12`}>
          <Stagger className="grid grid-cols-2 gap-y-8 md:grid-cols-4" step={90}>
            {PROOF_STRIP.map((s) => (
              <div key={s.l} className="border-l-2 border-accent pl-5">
                <p className="font-display text-[clamp(2.4rem,4.4vw,3.4rem)] font-medium leading-none tracking-[-0.02em] text-ink">{s.n}</p>
                <p className="mt-2 text-[13px] font-medium uppercase tracking-[0.08em] text-ink-soft">{s.l}</p>
              </div>
            ))}
          </Stagger>
        </div>
      </section>

      {/* Free offer — straight under the numbers, so the first thing after the
          proof is something they can have for nothing. */}
      <section className="border-t border-line bg-cream">
        <div className={`${SECTION} grid grid-cols-1 items-center gap-8 py-12 md:grid-cols-[1.4fr_1fr] md:py-14`}>
          <Reveal>
            <p className="t-label mb-3 text-accent">Free · 10 a week</p>
            <h2 className="t-title max-w-[20ch]">We&apos;ll make your next hiring post.</h2>
            <p className="mt-4 max-w-[46ch] text-[16px] leading-relaxed text-ink-soft">
              Your logo, your roles, ready to post on Instagram in 48 hours. Built like the post that got
              sandoitchi 38 applicants.
            </p>
          </Reveal>
          <Reveal delay={120}>
            <div className="flex flex-col items-start gap-3 md:items-end">
              <a
                href={FREE_POST_MAILTO}
                className="inline-flex items-center justify-center rounded-full bg-ink px-7 py-4 text-[16px] font-medium text-bg transition-opacity duration-150 hover:opacity-90"
              >
                Get my free post →
              </a>
              <p className="text-[13px] text-ink-soft">No card needed.</p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Problem — the page's one pinned, scroll-told moment: the race story
          in three beats. Everything else on the page scrolls normally. */}
      <section className="border-t border-line pb-16 md:pb-24">
        <RaceNarrative />

      </section>

      {/* VSL */}
      <section className={SECTION_DIVIDED}>
        <Stagger step={110}>
          <h2 className="t-title mb-10 max-w-[28ch]">This is your new screener.</h2>
          <div>
            <DemoModal variant="poster" />
          </div>
        </Stagger>
      </section>

      {/* How it works — oversized numerals anchor hairline rows while the
          café line-art draws itself in a sticky column alongside, stroke by
          stroke, at scroll pace: the drawing completes as the setup story
          does. A real sequence, so the numbers carry information. */}
      <StepsSketch title="Three steps. Then it runs itself." steps={STEPS} note={STEPS_NOTE} />

      {/* Proof — image-led asymmetric split: the real Houston hiring post on one side,
          the one sourced number counting up on the other. Amber stays
          reserved for that numeral — the single accent this view carries. */}
      <section className={SECTION_DIVIDED}>
        <Reveal>
          {/* Numeral treatment signals this is the first entry in an ongoing
              proof series, not the only one that will ever exist — structure
              only, no invented case studies 02/03. */}
          <p className="t-label mb-5">Case study No. 01</p>
          <h2 className="t-title mb-12 max-w-[20ch]">What happened at sandoitchi.</h2>
        </Reveal>
        <Stagger className="grid grid-cols-1 items-start gap-10 md:grid-cols-[0.85fr_1.15fr] md:gap-14" step={120}>
          <figure>
            <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-line">
              <Image
                src="/sandoitchi-houston-post-v2.jpg"
                alt="sandoitchi's Houston hiring post on Instagram, with 100 comments, 6 reposts and 56 shares"
                fill
                sizes="(max-width: 768px) 100vw, 420px"
                className="object-cover"
              />
            </div>
            <figcaption className="mt-3 text-[13.5px] text-faint">{PROOF.caption}</figcaption>
          </figure>

          <div className="md:pt-2">
            {/* The hires count keeps the counting amber numeral as the view's one accent. */}
            <p className="font-display text-[clamp(2.25rem,4.6vw,3.5rem)] font-medium leading-[1.06] tracking-[-0.01em] text-ink [text-wrap:balance]">
              <CountUp to={PROOF.stat} className="text-accent" /> hires from one post. The first in five days.
            </p>
            <p className="mt-5 max-w-[38ch] text-[17px] leading-relaxed text-ink-soft">{PROOF.sub}</p>

            {/* The applicant's side — a FACTUAL description of the product
                experience. Never format this as a quotation or attribute it
                to a person. Copy deliberately answers the operator concern
                (from operator conversations, 2026-08): they want a reference
                point on each candidate's experience, so this leads with the
                answers they receive, not "no resume" as a perk. Claim-safe:
                candidates' screening answers really do land in the dashboard
                (docs/CLAIMS.md, screening capability). */}
            <div className="mt-10 rounded-2xl border border-line bg-card px-7 pb-8 pt-6">
              <span className="mb-4 grid size-10 place-items-center rounded-xl bg-cream text-ink">
                <Instagram className="size-5" />
              </span>
              <h3 className="t-heading">Two minutes for them. A clear picture for you.</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
                Applicants answer your screening questions in the app they already have open, and
                every answer lands with them in your dashboard. Their experience, availability, and
                dealbreakers, in their own words, before the interview.
              </p>
            </div>
          </div>
        </Stagger>
      </section>

      {/* Playbook — free value: four lessons from the sandoitchi campaigns. */}
      <section className={SECTION_DIVIDED}>
        <Reveal>
          <p className="t-label mb-5">Free playbook</p>
          <h2 className="t-title mb-12 max-w-[22ch]">What 165 applicants taught us about hiring on Instagram.</h2>
        </Reveal>
        <Stagger className="grid grid-cols-1 gap-x-10 gap-y-10 md:grid-cols-2" step={90}>
          {PLAYBOOK.map((l, i) => (
            <div key={l.h} className="grid grid-cols-[auto_1fr] gap-5 border-t border-line pt-6">
              <span className="font-display text-[2.25rem] font-medium leading-none text-accent">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <h3 className="t-heading">{l.h}</h3>
                <p className="mt-2.5 max-w-[46ch] text-[15px] leading-relaxed text-ink-soft">{l.p}</p>
              </div>
            </div>
          ))}
        </Stagger>
      </section>

      {/* Features — asymmetric bento (2+1 / 1+2), grounds deliberately varied
          so the grid has rhythm: amber-tinted lead cell, plain card, inset
          cream, and a real-photo cell for the booking feature. */}
      <section className={SECTION_DIVIDED}>
        <Reveal>
          <h2 className="t-title mb-4 max-w-[22ch]">Simple, on the Instagram you already use.</h2>
        </Reveal>
        <Reveal>
          <p className="mb-10 max-w-[52ch] text-[15px] leading-relaxed text-ink-soft">
            Instant replies, automatic screening, and candidates booking their own interviews, all in
            one dashboard.
          </p>
        </Reveal>
        <Stagger className="grid grid-cols-1 gap-4 md:grid-cols-3" step={100}>
          {/* Lead cell — amber-tinted, spans 2. */}
          <div className="rounded-2xl border border-[rgba(196,118,40,0.35)] bg-accent-soft p-8 md:col-span-2">
            <span className="mb-5 grid size-11 place-items-center rounded-xl bg-accent text-accent-ink">
              <FEATURES.replies.icon className="size-5" />
            </span>
            <h3 className="t-heading">{FEATURES.replies.title}</h3>
            <p className="mt-3 max-w-[44ch] text-[15px] leading-relaxed text-ink-soft">{FEATURES.replies.body}</p>
          </div>

          <div className="rounded-2xl border border-line bg-card p-8">
            <span className="mb-5 grid size-11 place-items-center rounded-xl bg-cream text-ink">
              <FEATURES.screening.icon className="size-5" />
            </span>
            <h3 className="text-[18px] font-semibold">{FEATURES.screening.title}</h3>
            <p className="mt-2.5 text-[14.5px] leading-relaxed text-ink-soft">{FEATURES.screening.body}</p>
          </div>

          <div className="rounded-2xl border border-line bg-cream p-8">
            <span className="mb-5 grid size-11 place-items-center rounded-xl bg-card text-ink">
              <FEATURES.instagram.icon className="size-5" />
            </span>
            <h3 className="text-[18px] font-semibold">{FEATURES.instagram.title}</h3>
            <p className="mt-2.5 text-[14.5px] leading-relaxed text-ink-soft">{FEATURES.instagram.body}</p>
          </div>

          {/* Photo cell — real image under a paper wash (the Hermès move:
              pale scrim, dark text) so ink text stays AA over the photo. */}
          <div className="relative min-h-[240px] overflow-hidden rounded-2xl border border-line md:col-span-2">
            <Image
              src="/bg2.jpg"
              alt=""
              fill
              sizes="(max-width: 768px) 100vw, 720px"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[rgba(252,247,241,0.96)] via-[rgba(252,247,241,0.62)] to-[rgba(252,247,241,0.15)]" />
            <div className="relative flex h-full flex-col justify-end p-8">
              <h3 className="t-heading text-ink">{FEATURES.booking.title}</h3>
              <p className="mt-2.5 max-w-[44ch] text-[14.5px] leading-relaxed text-ink-soft">{FEATURES.booking.body}</p>
            </div>
          </div>
        </Stagger>
        <Reveal>
          <p className="mt-8 text-[15px] font-medium text-ink">
            It&apos;s not just candidates booking interviews. It&apos;s people who actually show up.
          </p>
        </Reveal>
      </section>

      {/* Pricing — one centered column that states the deal before the
          button: what's charged today, when anything else starts, then the
          one action. The annual price lives in the terms line under the
          button, never as the last display number above it. Wording per
          docs/CLAIMS.md (annual first, monthly figure only as its anchor;
          no "free trial" — the $149 is charged on day one). */}
      <section className={SECTION_DIVIDED}>
        <Reveal>
          {/* Horizontal: the three billing moments as numbers, left to right,
              then the guarantee and the one action. Wording per docs/CLAIMS.md
              (the $149 charged at signup is stated under its number; the
              annual price leads, the monthly figure is only its anchor). */}
          <div className="overflow-hidden rounded-[24px] border border-line-strong bg-card">
            <div className="flex flex-wrap items-baseline justify-between gap-3 px-6 pt-7 sm:px-10 sm:pt-9">
              <h2 className="t-title">Pricing</h2>
              <p className="text-[14.5px] text-ink-soft">One price for every location you run.</p>
            </div>
            <div className="mt-7 grid grid-cols-1 border-t border-line md:grid-cols-3">
              {[
                { k: "Today", n: PRICING.setupFee, d: "Setup, charged at signup." },
                { k: `Until ${PRICING.freeCandidateCap} screened`, n: "$0", d: `Nothing more until your ${PRICING.freeCandidateCap}th screened candidate.` },
                {
                  k: "After that",
                  n: `${PRICING.priceAnnual}/yr`,
                  d: `About ${PRICING.priceMonthlyEquivalent}/month. Starts ${PRICING.capNoticeDays} days after your ${PRICING.freeCandidateCap}th.`,
                },
              ].map((c, i) => (
                <div key={c.k} className={`px-6 py-7 sm:px-10 ${i > 0 ? "border-t border-line md:border-l md:border-t-0" : ""}`}>
                  <p className="t-label mb-3">{c.k}</p>
                  <p className="font-display text-[clamp(2.4rem,4vw,3.2rem)] font-medium leading-none tracking-[-0.02em] text-ink">{c.n}</p>
                  <p className="mt-3 text-[14px] leading-snug text-ink-soft">{c.d}</p>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 items-center gap-6 border-t border-line bg-accent-soft px-6 py-7 sm:px-10 md:grid-cols-[1fr_auto]">
              <div>
                <p className="flex items-start gap-2.5 text-[15.5px] font-medium text-ink">
                  <Check className="mt-0.5 size-[18px] flex-none" />
                  {`No ${PRICING.freeCandidateCap} screened candidates in ${PRICING.guaranteeDays} days? We refund the ${PRICING.setupFee}.`}
                </p>
                <p className="mt-1.5 pl-[28px] text-[14px] text-ink-soft">{COST_ANCHOR.head} sandoitchi made 7.</p>
              </div>
              <div className="flex flex-col items-stretch gap-2 md:min-w-[260px]">
                <CTA id="pricing" size="lg" full label={`Start setup · ${PRICING.setupFee}`} />
                <p className="text-center text-[12.5px] text-ink-soft">Card required. Cancel any time.</p>
                {SALES_CALL_URL && <BookCallButton url={SALES_CALL_URL} />}
              </div>
            </div>
          </div>
          {/* One footnote for the page's "*" lines (proof + cost anchor). */}
          <p className="mt-5 text-[12.5px] leading-snug text-faint">{FOOTNOTE}</p>
        </Reveal>
      </section>

      {/* FAQ */}
      <section className={SECTION_DIVIDED}>
        <Stagger className="flex flex-col gap-3" step={90}>
          <h2 className="t-title mb-6 max-w-[14ch]">The short answers.</h2>
          {FAQ.map((f) => (
            <FaqItem key={f.q} q={f.q} a={f.a} />
          ))}
        </Stagger>
      </section>

      {/* Final CTA — full-bleed photo slideshow behind a periwinkle scrim */}
      <section className="relative overflow-hidden border-t border-line py-28 text-center md:py-40">
        <BackgroundSlideshow images={["/bg1.jpg", "/bg2.jpg", "/bg3.jpg", "/bg4.jpg"]} />
        <div className={`${SECTION} relative`}>
          <Stagger step={110}>
            <h2 className="t-display mx-auto max-w-[14ch]">Stop losing applicants.</h2>
            <div className="mt-10">
              <Magnetic>
                <CTA id="final" size="lg" />
              </Magnetic>
            </div>
          </Stagger>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-line">
        <div className={`${SECTION} flex flex-wrap items-center justify-between gap-y-3 gap-x-6 py-8 text-[13.5px] text-faint`}>
          <div className="flex items-center gap-3">
            <LegalLinks termsContent={getLegalDocContent("terms")} privacyContent={getLegalDocContent("privacy")} />
            <span aria-hidden="true" className="text-line-strong">·</span>
            <a href={`mailto:${CONTACT_EMAIL}`} className="transition-colors duration-200 hover:text-ink">
              Contact us
            </a>
          </div>
          <div>© 2026 · Made for operators</div>
        </div>
      </footer>
    </div>
  );
}
