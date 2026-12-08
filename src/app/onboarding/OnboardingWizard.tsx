"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import {
  type LeadState,
  loadOnboardingDraftAction,
  logWizardFunnelEventAction,
  type OnboardingState,
  saveOnboardingDraftAction,
  startOnboardingAction,
  submitQualificationLeadAction,
} from "./actions";
import { ArrowLeft, Calendar, Check, ChevronDown, Instagram, Lock, Microsoft, X } from "../../components/Icons";
import { LegalLinks } from "../../components/LegalLinks";
import { matchedRestrictedJurisdictions } from "../../lib/jurisdiction";
import {
  computeReachFlag,
  FOLLOWER_BANDS,
  HIRING_FREQUENCIES,
  LOCATION_BUCKETS,
  US_STATES,
} from "../../lib/qualification";
import { countRangeForBucket, parseLocationCount } from "../../lib/icp";
import {
  ANNUAL_PRICE_CENTS,
  annualPriceCentsFor,
  annualPriceParenthetical,
  BASE_INCLUDED_LOCATIONS,
  EXTRA_LOCATION_ANNUAL_CENTS,
  extraLocationsFor,
  formatDollars,
  ICP_MIN_LOCATIONS,
  MAX_LOCATIONS,
} from "../../lib/pricing";
import { Reveal } from "../../components/Reveal";
import { trackMetaCustomEvent, trackMetaEvent } from "../../lib/metaPixel";
import { getQuestionSetForRole } from "../../lib/screeningQuestions";
import {
  type Attribution,
  captureAttribution,
  getOrCreateSessionId,
  hasFiredOnce,
  markFiredOnce,
  sendFunnelBeacon,
} from "../../lib/sessionAttribution";
import { validateOtherRoleText } from "../../lib/textSanitize";
import { DISQUALIFIERS, ROLE_TITLES } from "../../lib/onboardingOptions";
import { SectionLabel } from "../../components/SectionLabel";

const SESSION_STARTED_KEY = "afraWizardSessionStartedFired";

// THRESHOLD MODE — the deliberate dramatic step-through before the dashboard.
// Same single periwinkle world as the rest of the app (#2D2D4A ground, warm
// cream text, candlelit amber accent), serif display + letter-spaced labels.
//
// 7-step redesign: every question pulls double duty — qualify the buyer AND
// configure their account. Cheap questions first, the highest-friction
// free-text question (step 5b) immediately before price is shown, price
// visible before that question. Progressive save (OnboardingDraft, keyed by
// email) mirrors the accumulated answers after every step so an abandoned
// session is recoverable — it is NOT the source of truth for the live
// submission, which still flows through this component's own React state at
// the final step, same as the old 4-step version always did.

const ROLES: readonly string[] = ROLE_TITLES;
const OTHER_ROLE = "__other__";
const ROLE_OPTIONS = [...ROLES.map((r) => ({ value: r, label: r })), { value: OTHER_ROLE, label: "Other" }];

const CALENDARS: { id: string; label: string; Icon: typeof Calendar }[] = [
  { id: "google", label: "Google Calendar", Icon: Calendar },
  { id: "microsoft", label: "Microsoft 365", Icon: Microsoft },
  { id: "other", label: "Other calendar", Icon: Calendar },
];
const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
] as const;

const TOTAL = 7;
const INITIAL: OnboardingState = {};
const LEAD_INITIAL: LeadState = {};

// Funnel-diagnostic step names, index 0 = step 1 (see logStepCompleted below).
const STEP_NAMES = [
  "locations",
  "market",
  "roles",
  "price_checkpoint",
  "disqualifiers",
  "social_handles",
  "checkout",
];

const inputClass =
  "w-full rounded-xl border border-threshold-line bg-threshold-soft px-3.5 py-3.5 text-[16px] text-threshold-ink placeholder:text-threshold-ink-soft/60 focus:border-threshold-ink focus:outline-2 focus:outline-threshold-ink";

/** Present when the operator arrived through an AE's pre-filled setup link
 *  (/go/<code>, see src/lib/aePrefill.ts): the wizard opens on a review
 *  screen with the AE's answers instead of step 1. */
export type WizardPrefill = {
  answers: Record<string, unknown>;
  aeRef: string | null;
  /** They came back from Stripe without paying. */
  canceled: boolean;
};

export function OnboardingWizard({
  termsContent,
  privacyContent,
  prefill = null,
}: {
  termsContent: string;
  privacyContent: string;
  prefill?: WizardPrefill | null;
}) {
  const prefillRef = useRef(prefill);
  const [step, setStep] = useState(prefill ? TOTAL : 1);
  // Review mode (AE pre-filled link): one summary screen, Edit per section.
  // returnToReview: an Edit is in progress — that step's Continue goes back
  // to the review screen instead of on to the next step.
  const [reviewing, setReviewing] = useState(prefill !== null);
  const [returnToReview, setReturnToReview] = useState(false);
  const [prefillApplied, setPrefillApplied] = useState(prefill === null);
  // The beat before step one: a zero-input welcome screen — one button,
  // nothing to type — so a cold visitor's first act is a free tap, not a
  // form. Deliberately NOT a numbered step: the progress dots stay unlit
  // until step 1 actually begins, and the funnel's "started" event still
  // fires on mount (landing), so the step-1 completion rate keeps measuring
  // the same thing it always did.
  const [showIntro, setShowIntro] = useState(prefill === null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [resumeChecked, setResumeChecked] = useState(false);
  const [resumedBanner, setResumedBanner] = useState(false);

  // Step 1
  const [email, setEmail] = useState("");
  const [locationsBucket, setLocationsBucket] = useState("");
  // Exact count, asked right after the bucket tap. Sets the price (base plan
  // covers BASE_INCLUDED_LOCATIONS, then per extra location) and the ICP floor.
  const [locationCount, setLocationCount] = useState("");
  // Step 2
  const [primaryState, setPrimaryState] = useState("");
  // Tri-state, not boolean: null = "hasn't answered yet". Only matters when
  // NY is selected (NYC is the one place state-level resolution isn't
  // enough) — forcing an explicit answer closes the loophole where an
  // unanswered follow-up would silently default to "not NYC".
  const [hasNycLocation, setHasNycLocation] = useState<boolean | null>(null);
  const [restricted, setRestricted] = useState(false);
  // Step 3
  const [roles, setRoles] = useState<string[]>([]);
  const [otherRoleText, setOtherRoleText] = useState("");
  const [pay, setPay] = useState("");
  // Step 5
  const [disqualifiers, setDisqualifiers] = useState<string[]>([]);
  const [badHireText, setBadHireText] = useState("");
  // Step 6
  const [handle, setHandle] = useState("");
  const [facebookHandle, setFacebookHandle] = useState("");
  const [followerBand, setFollowerBand] = useState("");
  const [hiringFrequency, setHiringFrequency] = useState("");
  // Step 7
  const [calendarChoice, setCalendarChoice] = useState("");
  const [bookingLinkUrl, setBookingLinkUrl] = useState("");
  const [tosAccepted, setTosAccepted] = useState(false);

  const [state, formAction, pending] = useActionState(startOnboardingAction, INITIAL);
  const [leadState, leadFormAction, leadPending] = useActionState(submitQualificationLeadAction, LEAD_INITIAL);

  // Funnel diagnostic (see WizardFunnelEvent in schema.prisma). wizardSessionId
  // is the SAME id the homepage generates (see sessionAttribution.ts) —
  // shared across landing -> wizard -> checkout, not regenerated here, so a
  // reload mid-wizard or a hop from / reuses it rather than fragmenting one
  // visit into two sessions. Silent background telemetry only: no UI, and
  // every call site below is fire-and-forget (never awaited), so a slow or
  // failed write can't delay step transitions or checkout.
  const wizardSessionIdRef = useRef("");
  const attributionRef = useRef<Attribution>({});
  const mountEffectRanRef = useRef(false);
  const lastFieldRef = useRef<string>("none");
  const pendingRef = useRef(false);
  const stepRef = useRef(1);
  const showIntroRef = useRef(prefill === null);
  const abandonFiredRef = useRef(false);

  useEffect(() => {
    if (mountEffectRanRef.current) return;
    mountEffectRanRef.current = true;
    const id = getOrCreateSessionId();
    // AE-closed deals are tagged so the funnel report separates them from
    // ad and organic traffic (utm_source=ae, campaign = which AE).
    const pf = prefillRef.current;
    const attribution: Attribution = pf
      ? { utmSource: "ae", utmMedium: "phone", utmCampaign: pf.aeRef ?? undefined, landingPath: "/go" }
      : captureAttribution();
    wizardSessionIdRef.current = id;
    attributionRef.current = attribution;

    // page_view fires every mount, reloads included — that repetition is
    // itself a signal (several pings in a few seconds reads as prefetch/bot,
    // not a re-engaged visitor). session_started fires exactly once per
    // sessionStorage-backed session, so funnel percentages built on it don't
    // get corrupted by reloads the way the old single "started" event did.
    trackMetaCustomEvent("WizardPageView", { step: 1 }, `${id}-pageview-${Date.now()}`);
    void logWizardFunnelEventAction(id, "page_view", 1, undefined, undefined, attribution);
    if (!hasFiredOnce(SESSION_STARTED_KEY)) {
      markFiredOnce(SESSION_STARTED_KEY);
      trackMetaCustomEvent("WizardStarted", { step: 1 }, `${id}-started`);
      void logWizardFunnelEventAction(id, "session_started", 1, undefined, undefined, attribution);
    }
  }, []);

  const emailRef = useRef("");
  useEffect(() => {
    pendingRef.current = pending;
  }, [pending]);
  useEffect(() => {
    stepRef.current = step;
  }, [step]);
  useEffect(() => {
    showIntroRef.current = showIntro;
  }, [showIntro]);
  useEffect(() => {
    emailRef.current = email;
  }, [email]);

  // Abandonment signal: fires once, on real exit, with whatever field was
  // last touched — not just the last step completed, which is the thing
  // last turn's analysis couldn't see (where inside an incomplete step
  // someone stopped). pagehide (not beforeunload/visibilitychange alone) is
  // the trigger: it fires reliably on an actual close/navigate-away,
  // including on mobile Safari where beforeunload is unreliable, and — unlike
  // visibilitychange — does NOT fire on a mere tab-switch or backgrounding,
  // which would otherwise produce false abandonment pings for someone who
  // alt-tabbed away and came right back. beforeunload is also wired as a
  // desktop-browser belt-and-suspenders fallback; abandonFiredRef stops
  // either from double-firing if both trigger. Guarded on pendingRef so the
  // real "Finish setup" submission (which also unloads the page, to Stripe)
  // is never mistaken for abandonment — a false abandonment event on the one
  // path that actually converts would be worse than missing one.
  useEffect(() => {
    function fireAbandonment() {
      if (abandonFiredRef.current || pendingRef.current) return;
      const id = wizardSessionIdRef.current;
      if (!id) return;
      abandonFiredRef.current = true;
      sendFunnelBeacon({
        sessionId: id,
        eventType: "abandoned",
        step: showIntroRef.current ? 0 : stepRef.current,
        email: emailRef.current.trim() || undefined,
        elementId: lastFieldRef.current,
        attribution: attributionRef.current,
      });
    }
    window.addEventListener("pagehide", fireAbandonment);
    window.addEventListener("beforeunload", fireAbandonment);
    return () => {
      window.removeEventListener("pagehide", fireAbandonment);
      window.removeEventListener("beforeunload", fireAbandonment);
    };
  }, []);

  function logStepCompleted(completedStep: number) {
    const id = wizardSessionIdRef.current;
    if (!id) return;
    const stepName = STEP_NAMES[completedStep - 1];
    trackMetaCustomEvent("WizardStepCompleted", { step: completedStep, stepName }, `${id}-step${completedStep}`);
    void logWizardFunnelEventAction(
      id,
      "step_completed",
      completedStep,
      email.trim() || undefined,
      undefined,
      attributionRef.current,
    );
  }

  // Fired the moment the pre-step-1 intro screen is dismissed — distinguishes
  // "loaded and left" (only page_view/session_started, no intro_completed)
  // from "read the intro, tapped Start, then bailed on the first question"
  // (intro_completed present, but no step_completed for step 1). Those were
  // previously indistinguishable.
  function logIntroCompleted() {
    const id = wizardSessionIdRef.current;
    if (!id) return;
    void logWizardFunnelEventAction(id, "intro_completed", 0, undefined, undefined, attributionRef.current);
  }

  const nycNeedsAnswer = primaryState === "NY" && hasNycLocation === null;
  const isLowReach = computeReachFlag(followerBand);
  // ICP floor (src/lib/icp.ts). Below it, self-serve checkout is closed and
  // step 1 collects an email as a lead (reason "below_icp_floor") instead.
  // The only way through is an AE's pre-filled link carrying a
  // server-validated, capped high-trust exception.
  const prefillException = prefill?.answers.icpException === true;
  const belowFloor = locationsBucket === "1-2" && !prefillException;
  const countRange = countRangeForBucket(locationsBucket);
  const parsedCount = parseLocationCount(locationCount);
  const countValid =
    parsedCount !== null &&
    countRange !== null &&
    parsedCount >= countRange.min &&
    (countRange.max === null || parsedCount <= countRange.max);
  const otherValidation = roles.includes(OTHER_ROLE) ? validateOtherRoleText(otherRoleText) : null;
  const finalRoleTitles = [
    ...roles.filter((r) => r !== OTHER_ROLE),
    ...(otherValidation && otherValidation.ok ? [otherValidation.value] : []),
  ];

  function buildAnswers() {
    return {
      locationsBucket,
      locationCount: parsedCount,
      primaryState,
      hasNycLocation,
      roles,
      otherRoleText,
      pay,
      disqualifiers,
      badHireText,
      handle,
      facebookHandle,
      followerBand,
      hiringFrequency,
      calendarChoice,
      bookingLinkUrl,
      tosAccepted,
    };
  }

  function applyDraftAnswers(a: Record<string, unknown>) {
    if (typeof a.locationsBucket === "string") setLocationsBucket(a.locationsBucket);
    if (typeof a.locationCount === "number") setLocationCount(String(a.locationCount));
    if (typeof a.primaryState === "string") setPrimaryState(a.primaryState);
    if (typeof a.hasNycLocation === "boolean") setHasNycLocation(a.hasNycLocation);
    if (Array.isArray(a.roles)) setRoles(a.roles as string[]);
    if (typeof a.otherRoleText === "string") setOtherRoleText(a.otherRoleText);
    if (typeof a.pay === "string") setPay(a.pay);
    if (Array.isArray(a.disqualifiers)) setDisqualifiers(a.disqualifiers as string[]);
    if (typeof a.badHireText === "string") setBadHireText(a.badHireText);
    if (typeof a.handle === "string") setHandle(a.handle);
    if (typeof a.facebookHandle === "string") setFacebookHandle(a.facebookHandle);
    if (typeof a.followerBand === "string") setFollowerBand(a.followerBand);
    if (typeof a.hiringFrequency === "string") setHiringFrequency(a.hiringFrequency);
    if (typeof a.calendarChoice === "string") setCalendarChoice(a.calendarChoice);
    if (typeof a.bookingLinkUrl === "string") setBookingLinkUrl(a.bookingLinkUrl);
    if (typeof a.tosAccepted === "boolean") setTosAccepted(a.tosAccepted);
  }

  // AE pre-filled link: load the AE's answers once, on mount.
  useEffect(() => {
    const pf = prefillRef.current;
    if (!pf) return;
    const a = pf.answers;
    if (typeof a.email === "string") setEmail(a.email);
    applyDraftAnswers(a);
    setResumeChecked(true); // the draft IS the resume; don't re-check on blur
    setPrefillApplied(true);
  }, []);

  function editStep(n: number) {
    setRestricted(false);
    setReviewing(false);
    setReturnToReview(true);
    setStep(n);
  }

  // Resume-on-mount: fires once, on the step-1 email field losing focus.
  // Pre-purchase, low-stakes data — no auth needed, same trust level as Lead
  // capture. Re-entering the same email is the whole "login."
  async function checkForResume() {
    if (resumeChecked || !email.trim().includes("@")) return;
    setResumeChecked(true);
    const draft = await loadOnboardingDraftAction(email.trim());
    if (draft) {
      applyDraftAnswers(draft.answers);
      setStep(draft.step);
      setResumedBanner(true);
    }
  }

  // Persist after every step (resilience mirror, not the source of truth for
  // the live submission — see the file header comment). Step 2's save also
  // re-runs the jurisdiction hard-gate server-side, earlier than the old
  // flow did (that already ran pre-payment, just at the last step) — this
  // means someone in a restricted state finds out before answering 5 more
  // questions, not just before paying.
  async function goNext() {
    setSavingDraft(true);
    const result = await saveOnboardingDraftAction(email.trim(), step, buildAnswers());
    setSavingDraft(false);
    if (step === 2 && result.restricted) {
      setRestricted(true);
      return;
    }
    logStepCompleted(step);
    if (returnToReview) {
      setReturnToReview(false);
      setReviewing(true);
      return;
    }
    setStep((s) => s + 1);
  }

  const canContinue =
    step === 1
      ? email.trim().includes("@") && locationsBucket !== "" && !belowFloor && countValid
      : step === 2
        ? primaryState !== "" && !nycNeedsAnswer
        : step === 3
          ? finalRoleTitles.length > 0
          : step === 4
            ? true
            : step === 5
              ? true
              : step === 6
                ? handle.trim() !== ""
                : returnToReview
                  ? calendarChoice !== "" // booking link optional on the AE path; terms are on review
                  : calendarChoice !== "" && bookingLinkUrl.trim() !== "" && tosAccepted;
  const canPay = prefillApplied && calendarChoice !== "" && tosAccepted && finalRoleTitles.length > 0 && handle.trim() !== "";

  return (
    // Flex column so the footer sits BELOW the content (no fixed-overlap bug).
    <form
      action={formAction}
      className="flex min-h-screen flex-col bg-threshold text-threshold-ink"
      // Delegated, capture-phase: tracks "last field touched" for the
      // abandonment signal without wiring a handler onto every individual
      // input/button — any descendant carrying data-field updates the ref
      // when clicked or changed. Read-only bookkeeping, never blocks or
      // alters the click/change itself.
      onChangeCapture={(e) => {
        const el = (e.target as HTMLElement).closest("[data-field]");
        if (el) lastFieldRef.current = el.getAttribute("data-field") ?? "none";
      }}
      onClickCapture={(e) => {
        const el = (e.target as HTMLElement).closest("[data-field]");
        if (el) lastFieldRef.current = el.getAttribute("data-field") ?? "none";
      }}
    >
      {/* Hidden canonical values submitted on finish */}
      <input type="hidden" name="plan" value="founding" />
      <input type="hidden" name="instagramHandle" value={handle} />
      <input type="hidden" name="facebookHandle" value={facebookHandle} />
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="roles" value={JSON.stringify(finalRoleTitles)} />
      <input type="hidden" name="pay" value={pay} />
      <input type="hidden" name="calendarChoice" value={calendarChoice} />
      <input type="hidden" name="bookingLinkUrl" value={bookingLinkUrl} />
      <input type="hidden" name="locationsBucket" value={locationsBucket} />
      <input type="hidden" name="locationCount" value={parsedCount ?? ""} />
      <input type="hidden" name="primaryState" value={primaryState} />
      <input type="hidden" name="hasNycLocation" value={hasNycLocation ? "true" : "false"} />
      <input type="hidden" name="disqualifiers" value={JSON.stringify(disqualifiers)} />
      <input type="hidden" name="badHireText" value={badHireText} />
      {/* Restricted always exits via the step-2 panel now — the other two
          legacy Lead reasons (0 locations / over capacity) no longer exist
          in this flow (see qualification.ts). */}
      <input type="hidden" name="reason" value={restricted ? "restricted_jurisdiction" : belowFloor ? "below_icp_floor" : ""} />
      <input
        type="hidden"
        name="detail"
        value={
          belowFloor && !restricted
            ? "1-2 locations"
            : matchedRestrictedJurisdictions(primaryState ? [primaryState] : [], hasNycLocation === true)
                .map((j) => `${j.state} (${j.law})`)
                .join(", ")
        }
      />
      <input type="hidden" name="tosAccepted" value={tosAccepted ? "true" : "false"} />
      <input type="hidden" name="followerBand" value={followerBand} />
      <input type="hidden" name="hiringFrequency" value={hiringFrequency} />

      {/* Top bar: back · dots · close */}
      <div className="sticky top-0 z-10 flex items-center gap-3.5 bg-threshold px-5 py-4">
        <button
          type="button"
          onClick={() => {
            setRestricted(false);
            if (returnToReview) {
              setReturnToReview(false);
              setReviewing(true);
              return;
            }
            setStep((s) => Math.max(1, s - 1));
          }}
          className={`grid size-9 place-items-center rounded-lg text-threshold-ink-soft hover:bg-threshold-soft hover:text-threshold-ink ${showIntro || reviewing || (step === 1 && !returnToReview) ? "invisible" : ""}`}
          aria-label="Back"
        >
          <ArrowLeft className="size-5" />
        </button>
        <div className="flex flex-1 items-center justify-center gap-1.5">
          {/* During the intro beat no dot is lit — the journey hasn't started. */}
          {Array.from({ length: TOTAL }, (_, i) => i + 1).map((i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all duration-500 ease-editorial ${
                !showIntro && i === step
                  ? "w-6 bg-threshold-ink"
                  : !showIntro && i < step
                    ? "w-1.5 bg-threshold-ink/40"
                    : "w-1.5 bg-threshold-line"
              }`}
            />
          ))}
        </div>
        <Link
          href="/"
          className="grid size-9 place-items-center rounded-lg text-threshold-ink-soft hover:bg-threshold-soft hover:text-threshold-ink"
          aria-label="Close"
        >
          <X className="size-5" />
        </Link>
      </div>

      {/* Content — flex-1 pushes the footer to the bottom; tall steps just scroll.
          key={step} remounts on step change so the staggered reveal re-runs. */}
      <div key={showIntro ? "intro" : reviewing ? "review" : `${step}-${restricted}`} className="mx-auto w-full max-w-[460px] flex-1 px-6 pb-10 pt-12">
        {/* The beat before step one — zero inputs, one button (in the footer).
            Question count is exact: of the 7 screens, six ask questions
            (locations, market, roles, dealbreakers, socials, interview
            calendar) and one shows the price. Keep this copy in sync if
            steps are ever added or removed. */}
        {showIntro ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <Reveal delay={0}>
              <p className="t-label text-threshold-ink-soft">Before we start</p>
            </Reveal>
            <Reveal hero delay={90}>
              <h2 className="t-title mt-6 text-threshold-ink">
                Let&apos;s see if AFRA fits how you hire.
              </h2>
            </Reveal>
            <Reveal delay={220}>
              <p className="mt-5 max-w-[34ch] text-[16px] leading-relaxed text-threshold-ink-soft">
                Six quick questions and a straight look at the price.
              </p>
            </Reveal>
          </div>
        ) : reviewing ? (
          <div>
            <Reveal delay={0}>
              <SectionLabel index="✓" tone="dark">Review</SectionLabel>
            </Reveal>
            <Reveal hero delay={90}>
              <h2 className="t-title mt-6 mb-4 text-threshold-ink">Check your details.</h2>
            </Reveal>
            <Reveal delay={200}>
              <p className="mb-6 text-[16px] leading-relaxed text-threshold-ink-soft">
                Your AFRA rep filled these in with you. Fix anything that&apos;s wrong, then pay to get set up.
              </p>
            </Reveal>
            {prefill?.canceled && (
              <p className="mb-6 rounded-xl border border-threshold-line bg-threshold-soft px-3.5 py-3 text-sm text-threshold-ink">
                Your payment wasn&apos;t finished, so nothing was charged. You can try again below.
              </p>
            )}
            <Reveal delay={260}>
              <div className="divide-y divide-threshold-line rounded-2xl border border-threshold-line">
                <ReviewRow
                  label="Locations"
                  value={`${parsedCount ?? labelFor(LOCATION_BUCKETS, locationsBucket)} · ${email || "No email"}`}
                  onEdit={() => editStep(1)}
                />
                <ReviewRow
                  label="Where"
                  value={`${labelFor(US_STATES, primaryState)}${primaryState === "NY" && hasNycLocation ? " (NYC)" : ""}`}
                  onEdit={() => editStep(2)}
                />
                <ReviewRow
                  label="Roles"
                  value={`${finalRoleTitles.join(", ") || "None picked"}${pay ? ` · ${pay}` : ""}`}
                  onEdit={() => editStep(3)}
                />
                <ReviewRow
                  label="Extra questions"
                  value={
                    disqualifiers.length
                      ? disqualifiers.map((d) => labelFor(DISQUALIFIERS, d)).join(", ")
                      : "None"
                  }
                  onEdit={() => editStep(5)}
                />
                <ReviewRow
                  label="Instagram"
                  value={`${handle || "Missing"} · ${labelFor(FOLLOWER_BANDS, followerBand)} followers · hires ${labelFor(HIRING_FREQUENCIES, hiringFrequency).toLowerCase()}`}
                  onEdit={() => editStep(6)}
                />
                <ReviewRow
                  label="Interviews"
                  value={`${CALENDARS.find((c) => c.id === calendarChoice)?.label ?? "No calendar picked"} · ${
                    bookingLinkUrl.trim() || "Booking link: add it on your setup call"
                  }`}
                  onEdit={() => editStep(7)}
                />
              </div>
            </Reveal>
            <Reveal delay={320}>
              <label className="mt-6 flex items-start gap-3 text-[13.5px] leading-relaxed text-threshold-ink-soft">
                <input
                  type="checkbox"
                  data-field="tosAccepted"
                  checked={tosAccepted}
                  onChange={(e) => setTosAccepted(e.target.checked)}
                  className="mt-0.5 size-4 flex-none rounded border-threshold-line bg-threshold-soft accent-ink"
                />
                <span>
                  I agree to the{" "}
                  <LegalLinks termsContent={termsContent} privacyContent={privacyContent} variant="consent" />.
                </span>
              </label>
            </Reveal>
          </div>
        ) : /* Step 2's restricted exit overrides everything else at that step. */
        step === 2 && restricted ? (
          <div>
            <Reveal delay={0}>
              <SectionLabel index="02" tone="dark">Market</SectionLabel>
            </Reveal>
            <Reveal hero delay={90}>
              <h2 className="t-title mt-6 mb-4 text-threshold-ink">Not available in your area yet</h2>
            </Reveal>
            <Reveal delay={200}>
              <div className="rounded-2xl border border-threshold-line bg-threshold-soft p-6">
                {leadState.submitted ? (
                  <>
                    <p className="font-medium text-threshold-ink">Thanks for stopping by.</p>
                    <p className="mt-1.5 text-sm text-threshold-ink-soft">We&apos;ll reach out if that changes.</p>
                  </>
                ) : (
                  <>
                    <p className="text-[15px] leading-relaxed text-threshold-ink">
                      New York City, Illinois, and Colorado have specific legal requirements for automated hiring
                      tools that we don&apos;t support yet. We can&apos;t offer AFRA for locations there right now.
                    </p>
                    <p className="mt-3 text-sm text-threshold-ink-soft">
                      Leave your info and we&apos;ll reach out when that changes.
                    </p>
                    <div className="mt-4">
                      <Field label="Email">
                        <input
                          type="email"
                          data-field="email"
                          className={inputClass}
                          placeholder="you@venue.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                        />
                      </Field>
                    </div>
                    {leadState.error && <p className="mt-2 text-sm text-red-300">{leadState.error}</p>}
                  </>
                )}
              </div>
            </Reveal>
          </div>
        ) : (
          <>
            {/* Step 1 — Locations first (one tap, nothing to type), email
                reveals only after a bucket is picked. Same two required
                fields as before (see canContinue) — just reordered so the
                first thing a cold visitor does is a free tap, not a form. */}
            {step === 1 && (
              <div>
                <Reveal delay={0}>
                  <SectionLabel index="01" tone="dark">Start</SectionLabel>
                </Reveal>
                <Reveal hero delay={90}>
                  <h2 className="t-title mt-6 mb-4 text-threshold-ink">How many locations do you run?</h2>
                </Reveal>
                <Reveal delay={200}>
                  <p className="mb-8 text-[16px] leading-relaxed text-threshold-ink-soft">
                    Just tap one. We&apos;ll tailor everything from here.
                  </p>
                </Reveal>
                <Reveal delay={300}>
                  <div>
                    <SectionLabel tone="dark" className="mb-3">Locations</SectionLabel>
                    <PillGroup field="locationsBucket" options={LOCATION_BUCKETS} selected={locationsBucket} onSelect={setLocationsBucket} />
                  </div>
                </Reveal>
                {belowFloor && (
                  <Reveal delay={80}>
                    <div className="mt-8 rounded-2xl border border-threshold-line bg-threshold-soft p-6">
                      {leadState.submitted ? (
                        <>
                          <p className="font-medium text-threshold-ink">Thanks, we got it.</p>
                          <p className="mt-1.5 text-sm text-threshold-ink-soft">
                            We&apos;ll take a look and reach out if it&apos;s a fit.
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="text-[15px] leading-relaxed text-threshold-ink">
                            {`AFRA is built for restaurant groups with ${ICP_MIN_LOCATIONS} or more locations, so we can't set you up here. If your Instagram has a big following (10k+), leave your email and we'll take a look.`}
                          </p>
                          <div className="mt-4">
                            <Field label="Your email">
                              <input
                                type="email"
                                data-field="email"
                                className={inputClass}
                                placeholder="you@venue.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                              />
                            </Field>
                          </div>
                          {leadState.error && <p className="mt-2 text-sm text-red-300">{leadState.error}</p>}
                        </>
                      )}
                    </div>
                  </Reveal>
                )}
                {locationsBucket !== "" && !belowFloor && countRange && (
                  <Reveal delay={60}>
                    <div className="mt-8">
                      <Field label="Exactly how many?">
                        <input
                          type="number"
                          data-field="locationCount"
                          inputMode="numeric"
                          min={countRange.min}
                          max={countRange.max ?? MAX_LOCATIONS}
                          step={1}
                          className={inputClass}
                          placeholder={String(countRange.min)}
                          value={locationCount}
                          onChange={(e) => setLocationCount(e.target.value)}
                        />
                      </Field>
                      {locationCount !== "" && !countValid && (
                        <p className="mt-2 text-[13px] text-threshold-ink-soft">
                          {countRange.max === null
                            ? `Enter a number from ${countRange.min} to ${MAX_LOCATIONS}.`
                            : `Enter a number from ${countRange.min} to ${countRange.max}, or pick a different range.`}
                        </p>
                      )}
                    </div>
                  </Reveal>
                )}
                {locationsBucket !== "" && !belowFloor && (
                  <Reveal delay={80}>
                    <div className="mt-8">
                      <Field label="Where should we send your setup?">
                        <input
                          type="email"
                          data-field="email"
                          className={inputClass}
                          placeholder="you@venue.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          onBlur={() => void checkForResume()}
                          autoFocus
                          required
                        />
                      </Field>
                      <p className="mt-2 text-[13px] text-threshold-ink-soft">
                        Just your login and results. No spam.
                      </p>
                      {resumedBanner && (
                        <p className="mt-2 text-[13px] text-threshold-ink-soft">
                          Welcome back — we restored your progress from before.
                        </p>
                      )}
                    </div>
                  </Reveal>
                )}
              </div>
            )}

            {/* Step 2 — Primary market (geofence gate) */}
            {step === 2 && (
              <div>
                <Reveal delay={0}>
                  <SectionLabel index="02" tone="dark">Market</SectionLabel>
                </Reveal>
                <Reveal hero delay={90}>
                  <h2 className="t-title mt-6 mb-4 text-threshold-ink">Where do you operate?</h2>
                </Reveal>
                <Reveal delay={200}>
                  <p className="mb-8 text-[16px] leading-relaxed text-threshold-ink-soft">
                    Pick the state most of your locations are in.
                  </p>
                </Reveal>
                <Reveal delay={300}>
                  <PillGroup field="primaryState" options={US_STATES} selected={primaryState} onSelect={setPrimaryState} />
                  {primaryState === "NY" && (
                    <div className="mt-4">
                      <SectionLabel tone="dark" className="mb-3">Any locations in New York City itself?</SectionLabel>
                      <PillGroup
                        field="hasNycLocation"
                        options={YES_NO}
                        selected={hasNycLocation === null ? "" : hasNycLocation ? "yes" : "no"}
                        onSelect={(v) => setHasNycLocation(v === "yes")}
                      />
                    </div>
                  )}
                </Reveal>
              </div>
            )}

            {/* Step 3 — Roles */}
            {step === 3 && (
              <div>
                <Reveal delay={0}>
                  <SectionLabel index="03" tone="dark">Roles</SectionLabel>
                </Reveal>
                <Reveal hero delay={90}>
                  <h2 className="t-title mt-6 mb-4 text-threshold-ink">Which roles are you hiring for?</h2>
                </Reveal>
                <Reveal delay={200}>
                  <p className="mb-8 text-[16px] leading-relaxed text-threshold-ink-soft">
                    Pick at least one. We already wrote the screening questions for each.
                  </p>
                </Reveal>
                <Reveal delay={300}>
                  <MultiPillGroup
                    field="roles"
                    options={ROLE_OPTIONS}
                    selected={roles}
                    onToggle={(v) =>
                      setRoles((prev) => (prev.includes(v) ? prev.filter((r) => r !== v) : [...prev, v]))
                    }
                  />
                  {roles.includes(OTHER_ROLE) && (
                    <div className="mt-4">
                      <Field label={`Role title (max ${24} characters)`}>
                        <input
                          data-field="otherRoleText"
                          className={inputClass}
                          placeholder="e.g. Expo"
                          value={otherRoleText}
                          onChange={(e) => setOtherRoleText(e.target.value)}
                          maxLength={24}
                        />
                      </Field>
                      {otherValidation && !otherValidation.ok && otherRoleText.trim() !== "" && (
                        <p className="mt-1.5 text-[13px] text-red-300">{otherValidation.error}</p>
                      )}
                    </div>
                  )}
                </Reveal>
                <Reveal delay={360}>
                  <div className="mt-4">
                    <QuestionsPreview roleTitle={finalRoleTitles[0] ?? ""} />
                  </div>
                </Reveal>
                <Reveal delay={420}>
                  <div className="mt-7">
                    <Field label="Typical pay, all roles (optional)">
                      <input
                        data-field="pay"
                        className={inputClass}
                        placeholder="$16-18 / hr"
                        value={pay}
                        onChange={(e) => setPay(e.target.value)}
                      />
                    </Field>
                  </div>
                </Reveal>
              </div>
            )}

            {/* Step 4 — Price checkpoint, before the highest-friction question */}
            {step === 4 && (
              <div>
                <Reveal delay={0}>
                  <SectionLabel index="04" tone="dark">Price</SectionLabel>
                </Reveal>
                <Reveal hero delay={90}>
                  <h2 className="t-title mt-6 mb-4 text-threshold-ink">
                    {`$149 to get set up, then ${formatDollars(annualPriceCentsFor(parsedCount))}/year, ${annualPriceParenthetical(parsedCount)}`}
                  </h2>
                </Reveal>
                <Reveal delay={200}>
                  <p className="mb-8 text-[16px] leading-relaxed text-threshold-ink-soft">
                    The $149 is charged at checkout and covers your build. After that it&apos;s your yearly
                    plan, starting 3 days after your 20th screened candidate. No 20 in your first 30 days, and we refund the $149. A few
                    more questions and you&apos;re done.
                  </p>
                </Reveal>
                {extraLocationsFor(parsedCount) > 0 && (
                  <Reveal delay={260}>
                    <p className="mb-8 text-[15px] font-medium text-threshold-ink">
                      {`${formatDollars(ANNUAL_PRICE_CENTS)} covers your first ${BASE_INCLUDED_LOCATIONS} locations, plus ${formatDollars(EXTRA_LOCATION_ANNUAL_CENTS)}/year for each of the other ${extraLocationsFor(parsedCount)}.`}
                    </p>
                  </Reveal>
                )}
                <Reveal delay={300}>
                  <ul className="space-y-3">
                    {[
                      `$149 one-time setup, then ${formatDollars(annualPriceCentsFor(parsedCount))}/year (${annualPriceParenthetical(parsedCount)})`,
                      "Nothing more until 3 days after your 20th screened candidate",
                      "No 20 screened candidates in your first 30 days? We refund the $149 and cancel",
                    ].map((line) => (
                      <li key={line} className="flex items-start gap-2.5 text-[15px] text-threshold-ink-soft">
                        <Check className="mt-0.5 size-[16px] flex-none text-ink" />
                        {line}
                      </li>
                    ))}
                  </ul>
                </Reveal>
              </div>
            )}

            {/* Step 5 — Extra questions (asked in the chat; nobody is screened out) */}
            {step === 5 && (
              <div>
                <Reveal delay={0}>
                  <SectionLabel index="05" tone="dark">Fit</SectionLabel>
                </Reveal>
                <Reveal hero delay={90}>
                  <h2 className="t-title mt-6 mb-4 text-threshold-ink">What do you want to know about each applicant?</h2>
                </Reveal>
                <Reveal delay={200}>
                  <p className="mb-8 text-[16px] leading-relaxed text-threshold-ink-soft">
                    We&apos;ll ask these in the chat. Every answer shows in your Sheet, nobody is turned away, and
                    you decide who to call.
                  </p>
                </Reveal>
                <Reveal delay={300}>
                  <MultiPillGroup
                    field="disqualifiers"
                    options={DISQUALIFIERS}
                    selected={disqualifiers}
                    onToggle={(v) =>
                      setDisqualifiers((prev) => (prev.includes(v) ? prev.filter((d) => d !== v) : [...prev, v]))
                    }
                  />
                  <p className="mt-3 text-[13px] leading-relaxed text-threshold-ink-soft">
                    Pick only what you&apos;d actually check. Each one adds a question to the chat, and longer chats
                    lose good applicants.
                  </p>
                  {disqualifiers.length > 5 && (
                    <p className="mt-2 text-[13px] leading-relaxed text-threshold-ink-soft">
                      That&apos;s a long chat: every question past this point means fewer finished applications.
                    </p>
                  )}
                </Reveal>
                <Reveal delay={380}>
                  <div className="mt-7">
                    <Field label="Describe someone you hired recently and regretted. What did you miss? (optional)">
                      <textarea
                        data-field="badHireText"
                        className={`${inputClass} min-h-[110px] resize-none`}
                        placeholder="What would have told you sooner?"
                        value={badHireText}
                        onChange={(e) => setBadHireText(e.target.value)}
                      />
                    </Field>
                  </div>
                </Reveal>
              </div>
            )}

            {/* Step 6 — Social handle + audience */}
            {step === 6 && (
              <div>
                <Reveal delay={0}>
                  <SectionLabel index="06" tone="dark">Audience</SectionLabel>
                </Reveal>
                <Reveal hero delay={90}>
                  <h2 className="t-title mt-6 mb-4 text-threshold-ink">Where will you post your hiring content?</h2>
                </Reveal>
                <Reveal delay={200}>
                  <p className="mb-8 text-[16px] leading-relaxed text-threshold-ink-soft">
                    This is where applicants message you to apply. We&apos;ll finish connecting it after setup.
                  </p>
                </Reveal>
                <Reveal delay={300}>
                  <div className="mb-6 grid aspect-[16/9] place-items-center rounded-2xl border border-threshold-line bg-threshold-soft">
                    <div className="grid size-16 place-items-center rounded-2xl bg-[rgba(38,38,63,0.05)] text-threshold-ink">
                      <Instagram className="size-8" />
                    </div>
                  </div>
                </Reveal>
                <Reveal delay={360}>
                  <div className="space-y-5">
                    <Field label="Instagram handle">
                      <input
                        data-field="handle"
                        className={inputClass}
                        placeholder="@yourvenue"
                        value={handle}
                        onChange={(e) => setHandle(e.target.value)}
                      />
                    </Field>
                    <Field label="Facebook handle (optional)">
                      <input
                        data-field="facebookHandle"
                        className={inputClass}
                        placeholder="facebook.com/yourvenue"
                        value={facebookHandle}
                        onChange={(e) => setFacebookHandle(e.target.value)}
                      />
                    </Field>
                  </div>
                  {handle.trim() === "" && facebookHandle.trim() === "" && (
                    <p className="mt-3 text-[13px] leading-relaxed text-threshold-ink-soft">
                      We recommend adding at least one so we know where to post your hiring content.
                    </p>
                  )}
                </Reveal>
                <Reveal delay={420}>
                  <div className="mt-7">
                    <SectionLabel tone="dark" className="mb-3">
                      {handle ? `Roughly how big is ${handle}'s following?` : "Roughly how big is your following?"}
                    </SectionLabel>
                    <PillGroup field="followerBand" options={FOLLOWER_BANDS} selected={followerBand} onSelect={setFollowerBand} />
                    {isLowReach && (
                      <p className="mt-3 text-[13px] leading-relaxed text-threshold-ink-soft">
                        Heads up. With a smaller following you&apos;ll get the most out of this by also sharing
                        your hiring link (QR in-store, link in bio). We&apos;ll help you set that up.
                      </p>
                    )}
                  </div>
                </Reveal>
                <Reveal delay={480}>
                  <div className="mt-7">
                    <SectionLabel tone="dark" className="mb-3">How often are you hiring hourly staff?</SectionLabel>
                    <PillGroup field="hiringFrequency" options={HIRING_FREQUENCIES} selected={hiringFrequency} onSelect={setHiringFrequency} />
                  </div>
                </Reveal>
              </div>
            )}

            {/* Step 7 — Checkout: calendar + booking link + ToS + pay */}
            {step === 7 && (
              <div>
                <Reveal delay={0}>
                  <SectionLabel index="07" tone="dark">Checkout</SectionLabel>
                </Reveal>
                <Reveal hero delay={90}>
                  <h2 className="t-title mt-6 mb-4 text-threshold-ink">When can people interview?</h2>
                </Reveal>
                <Reveal delay={200}>
                  <p className="mb-8 text-[16px] leading-relaxed text-threshold-ink-soft">
                    Choose your calendar and add your booking link. Candidates who pass your screening
                    book their own interview through it.
                  </p>
                </Reveal>
                <Reveal delay={300}>
                  <div className="space-y-2.5">
                    {CALENDARS.map(({ id, label, Icon }) => (
                      <OptionRow
                        key={id}
                        field="calendarChoice"
                        selected={calendarChoice === id}
                        onClick={() => setCalendarChoice(id)}
                        Icon={Icon}
                        label={label}
                      />
                    ))}
                  </div>
                </Reveal>
                <Reveal delay={360}>
                  <div className="mt-7">
                    <Field label="Booking link">
                      <input
                        type="url"
                        data-field="bookingLinkUrl"
                        className={inputClass}
                        placeholder="Your Google Calendar or Calendly link"
                        value={bookingLinkUrl}
                        onChange={(e) => setBookingLinkUrl(e.target.value)}
                        required
                      />
                    </Field>
                    <p className="mt-2 text-[13px] leading-relaxed text-threshold-ink-soft">
                      This is what lets candidates book their own interview straight into your calendar,
                      so it&apos;s required. Don&apos;t have one yet? A free Calendly link takes about 2 minutes
                      to set up. Grab one, paste it here, and you&apos;re done.
                    </p>
                  </div>
                </Reveal>
                <Reveal delay={420}>
                  <Lede>
                    <Lock className="size-3.5" /> We never access your calendar. Candidates only see your booking link.
                  </Lede>
                </Reveal>
                <Reveal delay={460}>
                  <label className="mt-6 flex items-start gap-3 text-[13.5px] leading-relaxed text-threshold-ink-soft">
                    <input
                      type="checkbox"
                      data-field="tosAccepted"
                      checked={tosAccepted}
                      onChange={(e) => setTosAccepted(e.target.checked)}
                      className="mt-0.5 size-4 flex-none rounded border-threshold-line bg-threshold-soft accent-ink"
                    />
                    I agree to the{" "}
                    <LegalLinks termsContent={termsContent} privacyContent={privacyContent} variant="consent" />.
                  </label>
                </Reveal>
              </div>
            )}
          </>
        )}

        {state.error && (
          <p className="mt-6 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-3 text-sm text-red-300">
            {state.error}
          </p>
        )}
      </div>

      {/* Footer — static (in flow), bordered. No fixed positioning => no overlap. */}
      <div className="sticky bottom-0 border-t border-threshold-line bg-threshold px-6 py-6">
        <div className="mx-auto max-w-[460px]">
          {showIntro ? (
            <>
              <button
                type="button"
                onClick={() => {
                  logIntroCompleted();
                  setShowIntro(false);
                }}
                className="w-full rounded-full bg-threshold-ink px-6 py-3.5 text-base font-medium text-threshold transition duration-300 ease-editorial hover:opacity-90"
              >
                Start
              </button>
              <p className="mt-3 text-center text-[13.5px] text-threshold-ink-soft">
                Takes about a minute
              </p>
            </>
          ) : restricted || (step === 1 && belowFloor) ? (
            leadState.submitted ? (
              <Link
                href="/"
                className="flex w-full items-center justify-center rounded-full border border-threshold-line px-6 py-3.5 text-base font-medium text-threshold-ink transition duration-300 ease-editorial hover:bg-threshold-soft"
              >
                Back to the site
              </Link>
            ) : (
              <button
                type="submit"
                formAction={leadFormAction}
                disabled={!email.trim().includes("@") || leadPending}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-threshold-ink px-6 py-3.5 text-base font-medium text-threshold transition duration-300 ease-editorial hover:opacity-90 disabled:opacity-40"
              >
                {leadPending ? "Sending…" : restricted ? "Keep me posted" : "Leave my email"}
              </button>
            )
          ) : reviewing ? (
            <button
              type="submit"
              disabled={!canPay || pending}
              onClick={() => {
                logStepCompleted(7);
                trackMetaEvent("InitiateCheckout");
              }}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-threshold-ink px-6 py-3.5 text-base font-medium text-threshold transition duration-300 ease-editorial hover:opacity-90 disabled:opacity-40"
            >
              {pending ? "Setting up your account…" : "Pay $149 and get set up"}
            </button>
          ) : step < TOTAL || returnToReview ? (
            <button
              type="button"
              disabled={!canContinue || savingDraft}
              onClick={() => void goNext()}
              className="w-full rounded-full bg-threshold-ink px-6 py-3.5 text-base font-medium text-threshold transition duration-300 ease-editorial hover:opacity-90 disabled:opacity-40"
            >
              {savingDraft ? "Saving…" : returnToReview ? "Back to review" : "Continue"}
            </button>
          ) : (
            <button
              type="submit"
              disabled={!canContinue || pending}
              // Diagnostic signal only, fired at click intent — not gated on
              // provision()/checkout actually succeeding, and never awaited,
              // so it can't delay the real submit/redirect that follows.
              // logStepCompleted(7) is additive funnel telemetry alongside the
              // untouched InitiateCheckout call — same non-blocking contract.
              onClick={() => {
                logStepCompleted(7);
                trackMetaEvent("InitiateCheckout");
              }}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-threshold-ink px-6 py-3.5 text-base font-medium text-threshold transition duration-300 ease-editorial hover:opacity-90 disabled:opacity-40"
            >
              {pending ? "Setting up your account…" : "Finish setup"}
            </button>
          )}
          {!showIntro && step === 1 && !canContinue && !belowFloor && (
            <p className="mt-3 text-center text-[13.5px] text-threshold-ink-soft">
              {locationsBucket === ""
                ? "Pick a location count to continue"
                : !countValid
                  ? "Add your exact number of locations"
                  : "Add your email to continue"}
            </p>
          )}
          {!showIntro && reviewing && !tosAccepted && (
            <p className="mt-3 text-center text-[13.5px] text-threshold-ink-soft">Tick the box above to continue</p>
          )}
          {(reviewing || (step === TOTAL && !returnToReview)) && !restricted && (
            <p className="mt-3 flex items-start justify-center gap-1.5 text-center text-[13.5px] leading-snug text-threshold-ink-soft">
              <Check className="mt-0.5 size-3.5 flex-none text-ink" />
              <span>
                $149 setup fee charged today. Your $4,788/year subscription starts 3 days after your 20th screened
                candidate. No 20 in 30 days: we refund the $149.
              </span>
            </p>
          )}
        </div>
      </div>
    </form>
  );
}

function labelFor(options: readonly { value: string; label: string }[], value: string): string {
  return options.find((o) => o.value === value)?.label ?? "Not answered";
}

function ReviewRow({ label, value, onEdit }: { label: string; value: string; onEdit: () => void }) {
  return (
    <div className="flex items-start gap-3 px-4 py-3.5">
      <div className="min-w-0 flex-1">
        <p className="t-label text-threshold-ink-soft">{label}</p>
        <p className="mt-1 break-words text-[15px] leading-snug text-threshold-ink">{value}</p>
      </div>
      <button
        type="button"
        onClick={onEdit}
        className="flex-none rounded-lg px-2.5 py-1.5 text-[13.5px] font-medium text-threshold-ink underline underline-offset-4 hover:bg-threshold-soft"
      >
        Edit
      </button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="t-label text-threshold-ink-soft mb-2 block">{label}</span>
      {children}
    </label>
  );
}

function Lede({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-6 flex items-center justify-center gap-2 text-[13px] text-threshold-ink-soft">
      {children}
    </div>
  );
}

// Loud, unmistakable selected state: selecting INVERTS the card to a filled light
// surface with dark text + a filled radio. Updates instantly on click (controlled
// state), deselecting the others.
function OptionRow({
  selected,
  onClick,
  Icon,
  label,
  field,
}: {
  selected: boolean;
  onClick: () => void;
  Icon: typeof Calendar;
  label: string;
  field?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      data-field={field}
      className={`flex w-full items-center gap-3.5 rounded-xl border px-4 py-4 text-left transition duration-300 ease-editorial ${
        selected
          ? "border-threshold-ink bg-threshold-ink text-threshold shadow-[0_10px_30px_-12px_rgba(38,38,63,0.3)]"
          : "border-threshold-line text-threshold-ink hover:border-threshold-ink-soft"
      }`}
    >
      <span
        className={`grid size-9 flex-none place-items-center rounded-lg ${
          selected ? "bg-threshold/10 text-threshold" : "bg-[rgba(38,38,63,0.05)] text-threshold-ink"
        }`}
      >
        <Icon className="size-[18px]" />
      </span>
      <b className="flex-1 text-[15.5px] font-medium">{label}</b>
      {/* Filled radio when selected (not an empty ring). */}
      <span
        className={`grid size-5 flex-none place-items-center rounded-full border-[1.6px] ${
          selected ? "border-threshold bg-threshold" : "border-threshold-line"
        }`}
      >
        {selected && <span className="size-[8px] rounded-full bg-threshold-ink" />}
      </span>
    </button>
  );
}

// Compact single-select chips — several steps have one question with many
// options; full-size OptionRow cards for all of them would turn a "quick"
// step into a long scroll. Same inverted-fill selected state, smaller footprint.
function PillGroup({
  options,
  selected,
  onSelect,
  field,
}: {
  options: readonly { value: string; label: string }[];
  selected: string;
  onSelect: (value: string) => void;
  field?: string;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onSelect(o.value)}
          aria-pressed={selected === o.value}
          data-field={field}
          className={`rounded-full border px-4 py-2 text-[14px] font-medium transition duration-200 ease-editorial ${
            selected === o.value
              ? "border-threshold-ink bg-threshold-ink text-threshold"
              : "border-threshold-line text-threshold-ink-soft hover:border-threshold-ink-soft hover:text-threshold-ink"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// Read-only preview backing "We already wrote the questions to ask" — collapsed
// by default so the step doesn't grow. roleTitle="" still resolves
// (getQuestionSetForRole falls back to the generic v1 set), so this works
// before a role is picked too.
function QuestionsPreview({ roleTitle }: { roleTitle: string }) {
  const [open, setOpen] = useState(false);
  const set = getQuestionSetForRole(roleTitle);

  return (
    <div className="rounded-xl border border-threshold-line bg-threshold-soft">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-[14px] font-medium text-threshold-ink"
      >
        See the questions we&apos;ll ask
        <ChevronDown className={`size-4 flex-none text-threshold-ink-soft transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="space-y-4 border-t border-threshold-line px-4 py-4">
          {set.questions.map((q) => (
            <div key={q.key}>
              <p className="text-[14px] font-medium text-threshold-ink">{q.question}</p>
              {q.kind === "choice" ? (
                <ul className="mt-1.5 space-y-0.5">
                  {q.options.map((o) => (
                    <li key={o.letter} className="text-[13px] text-threshold-ink-soft">
                      {o.letter}. {o.label}
                      {q.disqualifyingLetters.includes(o.letter) && (
                        <span className="ml-1.5 text-[11px] uppercase tracking-[0.08em] text-threshold-ink-soft/70">
                          screens out
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1.5 text-[13px] text-threshold-ink-soft">Free response — in the candidate&apos;s own words.</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Same visual language as PillGroup, but toggles membership in an array
// instead of single-select — used wherever more than one answer is valid
// (states, roles, disqualifiers).
function MultiPillGroup({
  options,
  selected,
  onToggle,
  field,
}: {
  options: readonly { value: string; label: string }[];
  selected: string[];
  onToggle: (value: string) => void;
  field?: string;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onToggle(o.value)}
          aria-pressed={selected.includes(o.value)}
          data-field={field}
          className={`rounded-full border px-4 py-2 text-[14px] font-medium transition duration-200 ease-editorial ${
            selected.includes(o.value)
              ? "border-threshold-ink bg-threshold-ink text-threshold"
              : "border-threshold-line text-threshold-ink-soft hover:border-threshold-ink-soft hover:text-threshold-ink"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
