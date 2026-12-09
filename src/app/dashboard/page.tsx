import Link from "next/link";
import { redirect } from "next/navigation";
import { cancelSubscriptionAction, startManyChatConnectAction, updateCardAction } from "./actions";
import { Check } from "../../components/Icons";
import { DegradedBanner } from "../../components/DegradedBanner";
import { PreviewTag } from "../../components/PreviewTag";
import { Reveal } from "../../components/Reveal";
import { SafeModeHandoff } from "../../components/SafeModeHandoff";
import { SectionLabel } from "../../components/SectionLabel";
import { WorkspaceHeader } from "./WorkspaceHeader";
import { OPERATOR_ONBOARDING_CALL_URL } from "../../lib/constants";
import { describeBilling, describeReadiness, guaranteeRefundStillAhead, yearlyPriceLabel } from "../../lib/dashboard";
import { prisma } from "../../lib/prisma";
import { FREE_CANDIDATE_CAP } from "../../lib/billing";
import { isBillingActive } from "../../lib/readiness";
import { getQuestionSetForRole } from "../../lib/screeningQuestions";
import { resolveOperatorId } from "../../lib/session";

export const dynamic = "force-dynamic";

// Asymmetric editorial grid: narrow label rail (left) + wide content (right).
const RAIL = "grid grid-cols-1 gap-x-12 gap-y-6 md:grid-cols-[200px_1fr]";

const STAGES = [
  { key: "applied", label: "Applied" },
  { key: "screened", label: "Screened" },
  { key: "booked", label: "Booked" },
  { key: "showed", label: "Showed" },
] as const;

// ---------------------------------------------------------------------------
// State-driven dashboard. The hierarchy follows the operator's ACTUAL state so
// the "one thing to do right now" is the most prominent thing on the page (the
// 3-second test). State is DERIVED from existing readiness gates + candidate
// data — no readiness/provision/billing logic changes here. Presentation only.
// ---------------------------------------------------------------------------

type DashState = "not_live" | "live_quiet" | "live_active";

// The single most actionable fact, by state. New copy: composed, plain, no em
// dashes. Honesty preserved (never says live when it isn't).
const RIGHT_NOW_BY_GATE: Record<string, string> = {
  template: "Finish your hiring post to go live.",
  platform: "Connect Instagram to go live.",
  calendar: "Connect your calendar to go live.",
  billing: "Add billing to go live.",
};

// Gate metadata for the not-live "go live" block. Static for template/billing;
// platform is computed per-operator below (it's real once the founder has
// cloned a ManyChat flow for them — manychatConnectUrl — and stays an honest
// concierge note until then; calendar/reminders stay concierge until B2/A5).
type GateAction =
  | { kind: "link"; href: string }
  | { kind: "manychat-connect"; channelConnectionId: string }
  | { kind: "pending"; note: string };

type GateItem = { key: string; label: string; cta: string; action: GateAction };

function isToday(d: Date): boolean {
  return d.toDateString() === new Date().toDateString();
}

function whenLabel(d: Date): string {
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ operator?: string; checkout?: string; state?: string; preview?: string }>;
}) {
  const { operator: explicit, checkout, state: stateParam, preview } = await searchParams;
  const operatorId = await resolveOperatorId(explicit);

  // No valid session (not logged in, expired, or ?operator= didn't match the
  // authenticated operator) -> the dashboard is not public. Log in first.
  if (!operatorId) {
    redirect("/login");
  }

  const operator = await prisma.operator.findUnique({
    where: { id: operatorId },
    include: {
      channelConnections: true,
      locations: {
        include: {
          calendarConnections: true,
          roles: { include: { screeningTemplate: true } },
          candidates: true,
          bookings: { include: { candidate: true } },
        },
      },
    },
  });

  if (!operator) {
    return <main className="min-h-screen bg-bg p-8 text-ink">Operator not found.</main>;
  }

  const roles = operator.locations.flatMap((l) => l.roles.map((r) => ({ role: r, location: l })));
  const candidates = operator.locations.flatMap((l) => l.candidates);
  const bookings = operator.locations.flatMap((l) => l.bookings);
  const billing = describeBilling(operator.billingStatus, operator.plan, {
    screenedCandidateCount: operator.screenedCandidateCount,
    // The 30-day guarantee deadline, stored at checkout confirmation.
    guaranteeEndsAt: operator.guaranteeEndsAt,
    guaranteeRefundedAt: operator.guaranteeRefundedAt,
    // Set once the candidate cap is reached: the real, already-scheduled
    // trial end (stored when Stripe's trial_end was moved), so no lag here.
    trialEndsAt: operator.trialEndsAt,
    subscriptionCancelAt: operator.subscriptionCancelAt,
    locationCount: operator.locationCount,
  });
  const canCancel =
    operator.billingStatus !== "canceled" && operator.billingStatus !== "none" && !operator.subscriptionCancelAt;
  // During a guarantee-era trial, say plainly that waiting gets the $149 back
  // automatically and canceling now doesn't (docs/CLAIMS.md, 30-day guarantee).
  const guaranteeStillOpen = guaranteeRefundStillAhead(operator);
  const guaranteeDate = operator.guaranteeEndsAt?.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    timeZone: "America/Chicago",
  });
  const cancelExplanation =
    operator.billingStatus === "active"
      ? "Your subscription won't renew. You keep full access until the end of the year you've paid for, with no partial refund."
      : guaranteeStillOpen
        ? `You don't need to cancel to get your money back. If you're under ${FREE_CANDIDATE_CAP} screened candidates on ${guaranteeDate}, we refund your $149 and cancel for you automatically. If you cancel now, nothing further is charged, but the $149 isn't refunded.`
        : operator.billingStatus === "trialing"
          ? "This ends your trial now. Nothing further is charged. The $149 setup fee isn't refunded."
          : "This ends your subscription now.";
  // isBillingActive (readiness.ts) is the SSOT predicate for "billing is in
  // a good state" — true for "trialing" as well as "active", since under the
  // trial model a successful checkout redirect lands on "trialing", not
  // "active" (nothing is charged until the trial ends). Using the same
  // predicate here that gateBilling itself uses keeps this in sync with that
  // logic rather than re-deriving a second, potentially-drifting definition.
  const awaitingPayment = checkout === "success" && !isBillingActive(operator.billingStatus);
  // The post-payment welcome moment (Part 2A): shows once, right after Stripe
  // hands them back with the checkout confirmed (billingStatus "trialing" or
  // "active" — see isBillingActive above). Branches on whether the pool
  // assignment hook found a flow or the pool was empty — either way it's a
  // deliberate, white-glove message, never a vague "wait".
  const justPaid = checkout === "success" && isBillingActive(operator.billingStatus);

  const creativeHref = `/dashboard/creative?operator=${operator.id}`;

  // ---- Derive state from existing readiness data (no new logic) ----
  const readiness = roles.map(({ role, location }) => ({ role, location, d: describeReadiness(role) }));
  const anyLive = readiness.some((r) => r.d.acceptingApplicants);
  const setupRoles = readiness.filter((r) => !r.d.acceptingApplicants);

  // Operator-level gate roll-up: a gate is "met" only if every role meets it.
  const gateMet: Record<string, boolean> = {
    template: roles.length > 0 && roles.every((r) => r.role.gateTemplate),
    platform: roles.length > 0 && roles.every((r) => r.role.gatePlatform),
    calendar: roles.length > 0 && roles.every((r) => r.role.gateCalendar),
    billing: roles.length > 0 && roles.every((r) => r.role.gateBilling),
  };
  const nextGate = ["template", "platform", "calendar", "billing"].find((k) => !gateMet[k]);

  // The operator-level messaging channel (Instagram). manychatConnectUrl is
  // set by the founder by hand (the automatic flow-pool assignment this used
  // to prefer was retired — the pool was never stocked; see activation.ts).
  // Until it's set there's genuinely nothing to connect to yet.
  const channel = operator.channelConnections[0];
  const platformAction: GateAction =
    channel?.status === "connecting"
      ? { kind: "pending", note: "Connecting. We'll confirm the moment it's linked." }
      : channel?.manychatConnectUrl
        ? { kind: "manychat-connect", channelConnectionId: channel.id }
        : {
            kind: "pending",
            note: "Being set up. You'll connect it together with us on your onboarding call.",
          };

  const GATE_ITEMS: GateItem[] = [
    { key: "template", label: "Hiring post", cta: "Finish hiring post", action: { kind: "link", href: creativeHref } },
    { key: "platform", label: "Instagram", cta: "Connect Instagram", action: platformAction },
    {
      key: "calendar",
      label: "Calendar",
      cta: "Connect calendar",
      action: {
        kind: "pending",
        note: operator.bookingLinkUrl
          ? "Booking link saved. We'll add it to your hiring flow."
          : "We're setting this up for you.",
      },
    },
    { key: "billing", label: "Billing", cta: "Add billing", action: { kind: "pending", note: "Managed below, under Plan & billing." } },
  ];

  // Preview overrides (presentational only): ?state= forces a hierarchy, and a
  // forced live_active with no real candidates gets sample applicants so the
  // active layout is meaningful to preview. ?preview=safe shows safe mode.
  const forced: DashState | undefined =
    stateParam === "not-live"
      ? "not_live"
      : stateParam === "live-quiet"
        ? "live_quiet"
        : stateParam === "live-active"
          ? "live_active"
          : undefined;
  const previewSafe = preview === "safe";

  const naturalState: DashState = !anyLive
    ? "not_live"
    : candidates.length === 0
      ? "live_quiet"
      : "live_active";
  const state: DashState = forced ?? naturalState;
  const isPreview = forced !== undefined || previewSafe;

  const sampleActive = forced === "live_active" && candidates.length === 0;
  const candidatesView: { id: string; name: string | null; contact: string | null; stage: string }[] =
    sampleActive
      ? [
          { id: "p1", name: "Maya R.", contact: "@maya", stage: "applied" },
          { id: "p2", name: "Devon K.", contact: "@devon", stage: "applied" },
          { id: "p3", name: "Sam T.", contact: "@sam", stage: "applied" },
          { id: "p4", name: "Priya N.", contact: "@priya", stage: "screened" },
          { id: "p5", name: "Lena P.", contact: "@lena", stage: "booked" },
          { id: "p6", name: "Jordan B.", contact: "@jordan", stage: "rejected" },
        ]
      : candidates.map((c) => ({ id: c.id, name: c.name, contact: c.contact, stage: c.stage }));
  const bookingsView: { id: string; name: string | null; status: string; scheduledAt: Date | null }[] =
    sampleActive
      ? [{ id: "b1", name: "Lena P.", status: "scheduled", scheduledAt: new Date() }]
      : bookings.map((b) => ({
          id: b.id,
          name: b.candidate?.name ?? null,
          status: b.status,
          scheduledAt: b.scheduledAt,
        }));

  const waiting = candidatesView.filter((c) => c.stage === "applied" || c.stage === "screened");
  // Not one of the 4 forward stages (STAGES) — screening out is a terminal
  // branch, not a further step toward a booking, so it gets its own block
  // rather than a 5th column in that row. Never counts toward the free-20
  // trial cap (Candidate.countedTowardTrial stays false for these — see
  // manychat.ts) — only a "screened" (or later) outcome does, so the two
  // numbers on this page can diverge a lot without anything being wrong.
  const rejectedView = candidatesView.filter((c) => c.stage === "rejected");
  // Instahire-model operators screen nobody out, so the "Screened out" count
  // is noise for them; it still shows if older rejected rows exist.
  const instahire = operator.screeningModel === "instahire";
  const showScreenedOut = !instahire || rejectedView.length > 0;
  const interviewsToday = bookingsView.filter(
    (b) => b.scheduledAt && isToday(new Date(b.scheduledAt)) && b.status === "scheduled",
  );

  // ---- The glanceable RIGHT NOW line (state-driven) ----
  let rightNow: React.ReactNode;
  if (state === "not_live") {
    rightNow = nextGate ? RIGHT_NOW_BY_GATE[nextGate] : "Finish setup to go live.";
  } else if (state === "live_quiet") {
    rightNow = "You're live. Share your hiring link to get applicants.";
  } else if (waiting.length > 0) {
    rightNow = (
      <>
        <span className="font-semibold">{waiting.length}</span>{" "}
        {waiting.length === 1 ? "applicant is" : "applicants are"} waiting on you.
      </>
    );
  } else if (interviewsToday.length > 0) {
    rightNow = (
      <>
        <span className="font-semibold">{interviewsToday.length}</span>{" "}
        {interviewsToday.length === 1 ? "interview" : "interviews"} today.
      </>
    );
  } else {
    rightNow = "Your pipeline is moving. Nothing needs you this second.";
  }

  // "not_live" doesn't mean nothing can arrive yet — gatePlatform (real
  // screening) and "live" (every gate met) are independent, so a candidate
  // can already be screened here during setup. Don't claim otherwise.
  const emptyApplied =
    state === "not_live"
      ? "No applicants yet — finish setup above to start receiving them."
      : "No applicants yet. Share your hiring link to start.";

  // ---- Reusable section blocks, composed per state below ----

  const liveConfirmation = (
    <section className="border-t border-line py-10">
      <div className={RAIL}>
        <SectionLabel index="01">Status</SectionLabel>
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-card p-5">
          <div className="flex items-start gap-3">
            <span className="mt-1.5 size-2 shrink-0 rounded-full bg-rose" aria-hidden />
            <div>
              <p className="font-medium text-ink">You&apos;re live.</p>
              <p className="mt-0.5 text-sm text-ink-soft">
                Your hiring link is active and applicants can reach you.
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full border border-line-strong bg-cream px-3 py-1 text-xs font-semibold text-ink-soft">
            Accepting applicants
          </span>
        </div>
        {setupRoles.length > 0 && (
          <p className="text-sm text-ink-soft md:col-start-2">
            Still finishing setup on {setupRoles.length}{" "}
            {setupRoles.length === 1 ? "role" : "roles"}.{" "}
            <Link href={creativeHref} className="font-medium text-ink underline underline-offset-4">
              Pick up where you left off
            </Link>
            .
          </p>
        )}
      </div>
    </section>
  );

  // Primary CTA (the one amber moment) for whichever gate is next. A "pending"
  // action renders as a plain, non-clickable status pill — never a button that
  // does nothing when tapped.
  function primaryGateCta(g: GateItem) {
    if (g.action.kind === "link") {
      return (
        <Link
          href={g.action.href}
          className="inline-flex items-center justify-center rounded-full border border-accent-edge bg-accent px-5 py-2.5 text-sm font-medium text-accent-ink transition hover:opacity-90"
        >
          {g.cta}
        </Link>
      );
    }
    if (g.action.kind === "manychat-connect") {
      return (
        <form action={startManyChatConnectAction}>
          <input type="hidden" name="channelConnectionId" value={g.action.channelConnectionId} />
          <button
            type="submit"
            className="inline-flex items-center justify-center rounded-full border border-accent-edge bg-accent px-5 py-2.5 text-sm font-medium text-accent-ink transition hover:opacity-90"
          >
            {g.cta}
          </button>
        </form>
      );
    }
    return (
      <span className="inline-flex items-center rounded-full border border-line-strong bg-cream px-5 py-2.5 text-sm font-medium text-ink-soft">
        {g.action.note}
      </span>
    );
  }

  // Checklist row action — same three shapes, compact sizing.
  function checklistGateAction(g: GateItem) {
    if (g.action.kind === "link") {
      return (
        <Link
          href={g.action.href}
          className="rounded-full border border-line-strong px-3.5 py-1 text-xs font-medium text-ink transition hover:bg-cream"
        >
          {g.cta}
        </Link>
      );
    }
    if (g.action.kind === "manychat-connect") {
      return (
        <form action={startManyChatConnectAction}>
          <input type="hidden" name="channelConnectionId" value={g.action.channelConnectionId} />
          <button
            type="submit"
            className="rounded-full border border-line-strong px-3.5 py-1 text-xs font-medium text-ink transition hover:bg-cream"
          >
            {g.cta}
          </button>
        </form>
      );
    }
    return (
      <span className="rounded-full border border-line-strong bg-cream px-3.5 py-1 text-xs font-medium text-ink-soft">
        {g.action.note}
      </span>
    );
  }

  const nextGateItem = GATE_ITEMS.find((g) => g.key === nextGate);

  const setupHero = (
    <section className="py-10 md:py-12">
      <div className={RAIL}>
        <Reveal>
          <SectionLabel index="01">Go live</SectionLabel>
        </Reveal>
        <Reveal>
          {/* The not-live hero: amber-framed honesty state. The ONE amber moment
              is the primary CTA — the lit window, the next step to take. */}
          <div className="rounded-2xl border border-accent-edge bg-accent-soft p-7 md:p-8">
            <p className="max-w-[54ch] text-[15px] leading-relaxed text-ink">
              You&apos;re not accepting applicants yet. Connect the pieces below and your hiring link
              goes live.
            </p>

            <div className="mt-5">{nextGateItem && primaryGateCta(nextGateItem)}</div>

            <p className="mt-3 text-xs leading-relaxed text-faint">
              Your Instagram connects through ManyChat, an approved Meta partner. You&apos;ll
              authorize it there, then come right back. Calendar is the booking link you added
              at signup, so candidates book their own interviews. Your hiring post is ready to
              finish now.
            </p>

            {/* The full gate checklist: clear, de-ghosted secondary actions. */}
            <ul className="mt-6 space-y-2.5 border-t border-line pt-5">
              {GATE_ITEMS.map((g) => {
                const met = gateMet[g.key];
                return (
                  <li key={g.key} className="flex items-center justify-between gap-3 text-sm">
                    <span className={met ? "text-ink-soft" : "text-ink"}>{g.label}</span>
                    {met ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-cream px-3 py-1 text-xs font-medium text-ink-soft">
                        <Check className="size-3.5" /> Done
                      </span>
                    ) : (
                      checklistGateAction(g)
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </Reveal>
      </div>
    </section>
  );

  // Read-only preview of the bot's screening conversation — most valuable
  // before the operator is live, since it's the concrete answer to "wait,
  // what does it actually ask people?" Same library the onboarding preview
  // and candidate-detail decode both read from (src/lib/screeningQuestions.ts).
  const questionsCard = (
    <section className="border-t border-line py-12">
      <div className={RAIL}>
        <SectionLabel index="02">What your assistant asks</SectionLabel>
        <div className="space-y-5">
          <div className="rounded-2xl border border-line bg-card p-6">
            <div className="space-y-5">
              {getQuestionSetForRole(roles[0]?.role.title).questions.map((q) => (
                <div key={q.key}>
                  <p className="text-sm font-medium text-ink">{q.question}</p>
                  {q.kind === "choice" ? (
                    <ul className="mt-1.5 space-y-0.5">
                      {q.options.map((o) => (
                        <li key={o.letter} className="text-xs text-ink-soft">
                          {o.letter}. {o.label}
                          {q.disqualifyingLetters.includes(o.letter) && (
                            <span className="ml-1.5 text-[10px] uppercase tracking-[0.08em] text-faint">
                              screens out
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1.5 text-xs text-ink-soft">Free response — in the candidate&apos;s own words.</p>
                  )}
                </div>
              ))}
            </div>
          </div>
          <p className="text-xs text-faint">Finalized together on your setup call.</p>
        </div>
      </div>
    </section>
  );

  const pipelineFull = (
    <section className="border-t border-line py-14 md:py-16">
      <div className={RAIL}>
        <Reveal>
          <SectionLabel index="02">Pipeline</SectionLabel>
        </Reveal>
        <div className="space-y-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-stretch md:gap-0">
            {STAGES.map((stage, i) => {
              const inStage = candidatesView.filter((c) => c.stage === stage.key);
              return (
                <div key={stage.key} className="flex flex-1 items-stretch">
                  <div className="flex-1 rounded-2xl border border-line bg-cream p-5">
                    <SectionLabel index={String(i + 1).padStart(2, "0")}>{stage.label}</SectionLabel>
                    <div className="t-numeral mt-4 text-[44px] leading-none text-ink">
                      {inStage.length}
                    </div>
                    <div className="mt-3 space-y-2">
                      {inStage.length === 0 ? (
                        <p className="text-xs text-faint">
                          {stage.key === "applied" ? emptyApplied : `Nothing ${stage.label.toLowerCase()}`}
                        </p>
                      ) : (
                        inStage.map((c) =>
                          sampleActive ? (
                            <div key={c.id} className="rounded-lg bg-card p-2 text-xs text-ink shadow-sm">
                              {c.name ?? c.contact ?? "Candidate"}
                            </div>
                          ) : (
                            <Link
                              key={c.id}
                              href={`/dashboard/candidates/${c.id}?operator=${operator.id}`}
                              className="block rounded-lg bg-card p-2 text-xs text-ink shadow-sm transition hover:bg-cream"
                            >
                              {c.name ?? c.contact ?? "Candidate"}
                            </Link>
                          ),
                        )
                      )}
                    </div>
                  </div>
                  {i < STAGES.length - 1 && (
                    <div className="hidden w-6 items-center justify-center text-line-strong md:flex">
                      →
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl border border-line bg-card p-6">
            <SectionLabel>Booked interviews</SectionLabel>
            {bookingsView.length === 0 ? (
              <p className="mt-3 text-sm text-faint">
                Booked interviews land here. Billing is {yearlyPriceLabel(operator.locationCount)}, starting 3 days
                after your 20th screened candidate. No 20 in your first 30 days: we refund the $149.
              </p>
            ) : (
              <ul className="mt-3 space-y-1 text-sm text-ink">
                {bookingsView.map((b) => (
                  <li key={b.id}>
                    {b.name ?? "Candidate"} · {b.status}
                    {b.scheduledAt ? ` · ${whenLabel(new Date(b.scheduledAt))}` : ""}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Not a 5th column in the STAGES row above — that row is forward
              progress toward a booking, and a rejection is a terminal branch
              off it, not a further step. Same card treatment as "Booked
              interviews" instead: this IS the evidence the screening did
              something, which is the whole value of paying for it. */}
          {showScreenedOut && (
          <div className="rounded-2xl border border-line bg-card p-6">
            <SectionLabel>Screened out</SectionLabel>
            <div className="t-numeral mt-4 text-[44px] leading-none text-ink">{rejectedView.length}</div>
            <div className="mt-3 space-y-2">
              {rejectedView.length === 0 ? (
                <p className="text-xs text-faint">No one screened out yet.</p>
              ) : (
                rejectedView.map((c) =>
                  sampleActive ? (
                    <div key={c.id} className="rounded-lg bg-cream p-2 text-xs text-ink shadow-sm">
                      {c.name ?? c.contact ?? "Candidate"}
                    </div>
                  ) : (
                    <Link
                      key={c.id}
                      href={`/dashboard/candidates/${c.id}?operator=${operator.id}`}
                      className="block rounded-lg bg-cream p-2 text-xs text-ink shadow-sm transition hover:bg-bg"
                    >
                      {c.name ?? c.contact ?? "Candidate"}
                    </Link>
                  ),
                )
              )}
            </div>
            <p className="mt-4 border-t border-line pt-3 text-xs text-faint">
              Screened out. Only candidates who pass your screening count toward your 20.
            </p>
          </div>
          )}
        </div>
      </div>
    </section>
  );

  // Receded pipeline for not-live / live-quiet: present and honest, but quiet —
  // four zeros must not dominate. A compact strip + the intention-carrying empty
  // line that says WHY it's empty and WHAT unlocks it.
  const pipelineQuiet = (
    <section className="border-t border-line py-12">
      <div className={RAIL}>
        <SectionLabel index="03">Pipeline</SectionLabel>
        <div className="rounded-2xl border border-line bg-card p-6">
          <div className="flex flex-wrap gap-x-8 gap-y-3">
            {STAGES.map((stage) => {
              const n = candidatesView.filter((c) => c.stage === stage.key).length;
              return (
                <div key={stage.key} className="flex items-baseline gap-2">
                  <span className="t-numeral text-2xl text-ink-soft">{n}</span>
                  <span className="text-xs uppercase tracking-[0.16em] text-faint">{stage.label}</span>
                </div>
              );
            })}
            {/* Not one of STAGES (see rejectedView's comment above) — same
                reasoning, same exemption from the forward-progress row, just
                condensed into this one quiet strip instead of its own card.
                This is the view an operator lives in during concierge setup,
                before "live" — exactly when they're calibrating whether the
                bar is set right, which they can't do from qualified
                candidates alone. */}
            {showScreenedOut && (
              <div className="flex items-baseline gap-2">
                <span className="t-numeral text-2xl text-ink-soft">{rejectedView.length}</span>
                <span className="text-xs uppercase tracking-[0.16em] text-faint">Screened out</span>
              </div>
            )}
          </div>
          <p className="mt-4 max-w-[52ch] text-sm leading-relaxed text-ink-soft">{emptyApplied}</p>
          {rejectedView.length > 0 && (
            <ul className="mt-3 space-y-1 text-sm text-ink">
              {rejectedView.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/dashboard/candidates/${c.id}?operator=${operator.id}`}
                    className="hover:underline"
                  >
                    {c.name ?? c.contact ?? "Candidate"}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-xs text-faint">
            Booked interviews land here. Billing is {yearlyPriceLabel(operator.locationCount)}, starting 3 days
            after your 20th {instahire ? "finished application" : "screened candidate"}. No 20 in your first 30
            days: we refund the $149.
          </p>
          {showScreenedOut && (
            <p className="mt-2 text-xs text-faint">
              Screened out. Only candidates who pass your screening count toward your 20.
            </p>
          )}
        </div>
      </div>
    </section>
  );

  const billingSection = (
    <section id="billing" className="scroll-mt-6 border-t border-line py-12">
      <div className={RAIL}>
        <SectionLabel>Plan &amp; billing</SectionLabel>
        <div className="rounded-2xl border border-line bg-card p-6">
          <p className="text-sm">
            <span className="font-medium text-ink">{billing.label}</span>
            <span className="text-ink-soft">. {billing.detail}</span>
          </p>
          {/* Every operator has a real Stripe subscription to manage now
              (the founding plan's own one-time charge is retired — see
              docs/CLAIMS.md), so these actions render unconditionally. Both
              are generic and plan-agnostic already (updateCard/cancelBilling
              in activation.ts key only on operatorId). */}
          <div className="mt-4 flex gap-2">
            <form action={updateCardAction}>
              <button className="rounded-full border border-line-strong px-4 py-1.5 text-sm text-ink hover:bg-cream">
                Update card
              </button>
            </form>
          </div>
          {canCancel && (
            <details className="mt-4 text-sm">
              <summary className="inline-block cursor-pointer list-none rounded-full border border-red-400/40 px-4 py-1.5 text-red-300 hover:bg-red-500/10">
                Cancel subscription
              </summary>
              <div className="mt-3 rounded-xl border border-line p-4">
                <p className="text-ink-soft">{cancelExplanation}</p>
                <form action={cancelSubscriptionAction} className="mt-3">
                  <button className="rounded-full bg-red-500/80 px-4 py-1.5 text-sm text-white hover:bg-red-500">
                    Yes, cancel
                  </button>
                </form>
              </div>
            </details>
          )}
        </div>
      </div>
    </section>
  );

  const safeModeSection = (
    <section className="border-t border-line py-10">
      <div className={RAIL}>
        <SectionLabel>Needs you</SectionLabel>
        <div className="space-y-4">
          <SafeModeHandoff
            preview
            name="Jordan M. · @jordanm"
            context="Hi! Do you offer any weekend shifts? I can start next week if so."
            askedAt="11 minutes ago"
          />
          <p className="text-sm text-ink-soft">
            This is safe mode: when we can&apos;t answer confidently we hand the applicant to you with
            context and one action, rather than guessing or going quiet.
          </p>
        </div>
      </div>
    </section>
  );

  return (
    <div className="min-h-screen bg-bg text-ink">
      <main className="mx-auto max-w-5xl px-6 py-12 md:py-16">
        {awaitingPayment && (
          <div className="mb-8 rounded-2xl border border-accent-edge bg-accent-soft p-4 text-sm text-ink">
            Confirming your payment… this updates the moment Stripe confirms it. Your plan activates on
            confirmed payment, not on this redirect.
          </div>
        )}

        {/* Post-payment welcome (Part 2A) — deliberate, white-glove, never
            vague. Shows once, right when checkout=success lands with billing
            already confirmed active (usually true by the time Stripe redirects
            back, since the webhook typically beats the browser here). */}
        {justPaid && (
          <div className="mb-8 rounded-2xl border border-accent-edge bg-accent-soft p-5 text-sm leading-relaxed text-ink">
            {channel?.manychatConnectUrl ? (
              <>
                <span className="font-medium">You&apos;re in. Welcome to AFRA.</span>{" "}
                Connect your Instagram below to go live.
              </>
            ) : (
              <>
                <span className="font-medium">You&apos;re in. Welcome to AFRA.</span>{" "}
                We&apos;re building your setup now. One thing to do:{" "}
                <a href={OPERATOR_ONBOARDING_CALL_URL} className="font-medium underline">
                  book your ten-minute onboarding call
                </a>
                , where you&apos;ll connect your Instagram.
              </>
            )}
          </div>
        )}

        {/* Degraded-connection banner (preview): calm, never alarming. */}
        {previewSafe && (
          <div className="mb-8">
            <DegradedBanner preview channel="Instagram" />
          </div>
        )}

        <Reveal>
          <WorkspaceHeader operatorId={operator.id} name={operator.name} />
        </Reveal>

        {/* RIGHT NOW — the one truth, glanceable, sized to read in 3 seconds. */}
        <Reveal>
          <div className="mt-7 flex items-center gap-3">
            <p className="t-heading text-ink">{rightNow}</p>
            {isPreview && <PreviewTag />}
          </div>
        </Reveal>

        {/* Safe-mode hand-off leads when previewing it (it's the "needs you" moment). */}
        {previewSafe && safeModeSection}

        {/* State-driven hierarchy: lead with the next action, let the rest recede. */}
        {state === "not_live" && (
          <>
            {setupHero}
            {questionsCard}
            {pipelineQuiet}
            {billingSection}
          </>
        )}

        {state === "live_quiet" && (
          <>
            {liveConfirmation}
            {pipelineQuiet}
            {billingSection}
          </>
        )}

        {state === "live_active" && (
          <>
            {liveConfirmation}
            {pipelineFull}
            {billingSection}
          </>
        )}
      </main>
    </div>
  );
}
