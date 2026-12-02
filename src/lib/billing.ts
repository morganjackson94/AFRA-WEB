import Stripe from "stripe";

// Billing provider boundary. Real Stripe (test mode) when STRIPE_SECRET_KEY is
// set; otherwise a deterministic in-memory fake so the system is fully runnable
// and testable offline. Same swap-the-stub discipline as the channel/calendar.

export const PRICE_PER_LOCATION_CENTS = 19900; // $199/mo per location (monthly path)
export const TRIAL_DAYS = 14; // 2-week free trial (monthly path only)
// $4,788/yr flat, all locations, one standing recurring subscription price
// (see docs/CLAIMS.md). Repriced again: the $399/mo subscription (itself a
// prior August 2026 repricing, which replaced an even earlier one-time
// $4,788/yr charge) is now a recurring ANNUAL price instead — same trial
// mechanism (FREE_CANDIDATE_CAP/TRIAL_DAYS_BACKSTOP below, unchanged), same
// genuine-trial reasoning (a subscription, not a one-time charge, is what
// makes a trial possible at all), just a longer commitment per renewal.
// Stripe renews this natively (interval: "year") — nothing in this file
// drives renewal.
// The price constants and the location-pricing math live in pricing.ts (no
// Stripe import, so client components can use them); re-exported here so
// existing imports keep working.
export {
  ANNUAL_PRICE_CENTS,
  BASE_INCLUDED_LOCATIONS,
  EXTRA_LOCATION_ANNUAL_CENTS,
  ICP_MIN_LOCATIONS,
  MAX_LOCATIONS,
  extraLocationsFor,
  annualPriceCentsFor,
  formatDollars,
  annualPriceParenthetical,
  annualPricePhrase,
} from "./pricing";
import { ANNUAL_PRICE_CENTS, EXTRA_LOCATION_ANNUAL_CENTS, extraLocationsFor } from "./pricing";
// One-time setup fee, charged at checkout on BOTH signup paths — AFRA can't
// float the ManyChat Pro cost (~$39/mo) that's due before the operator's own
// subscription generates revenue. The phone path already charges this via
// Stripe Payment Link plink_1UDxwIDG3GjLuRJ6gzoujN7f (annual price + this fee
// as a one-off + a 60-day trial — that link predates the guarantee and must be
// updated or retired in the Stripe dashboard). createFoundingCheckout below must
// charge the identical $149 at checkout, live-mode price already exists as
// product "AFRA — Setup" (price_1UDxvUDG3GjLuRJ6SN3jiBWQ) — reused via
// STRIPE_SETUP_PRICE_ID, never recreated (see ensureSetupProductId, which
// only auto-creates a stand-in product/price for the STRIPE_SETUP_PRICE_ID-
// unset test-mode case, same fallback pattern as the annual price).
export const SETUP_FEE_CENTS = 14900;
// The guarantee (November 2026, replaces the 60-day backstop): nothing more is
// charged until the operator has had this many candidates reach "screened" or
// beyond (see Candidate.countedTowardTrial, incremented in
// ingestScreeningResult, manychat.ts). Reaching the cap shortens the trial to
// TRIAL_CAP_NOTICE_HOURS from that moment (setTrialEnd), so the operator gets
// warning before the charge. If the cap ISN'T reached within GUARANTEE_DAYS of
// signup, the $149 setup fee is refunded and the subscription is canceled
// (honorGuarantee, activation.ts, run daily by /api/jobs/reconcile-trials) —
// the subscription never charges. See docs/CLAIMS.md.
export const FREE_CANDIDATE_CAP = 20;
export const GUARANTEE_DAYS = 30;
// Stripe's own trial length on the subscription. Deliberately a few days
// LONGER than GUARANTEE_DAYS so the daily guarantee job always runs before
// Stripe could end the trial on its own. If it somehow didn't (a multi-day
// outage), applyStripeStatus refunds and cancels on the trial-ended webhook
// instead (see honorGuarantee) — the operator is never kept on a charge the
// guarantee says they don't owe.
export const TRIAL_DAYS_BACKSTOP = GUARANTEE_DAYS + 3;
// Notice between the FREE_CANDIDATE_CAP-th screened candidate and the
// subscription starting (see scheduleTrialEndForCandidateCap, activation.ts).
// Never extends a trial: if Stripe's own trial end comes sooner, that stands.
export const TRIAL_CAP_NOTICE_HOURS = 72;
// The screened-candidate count that triggers the "you're close" heads-up.
export const TRIAL_CAP_WARNING_AT = 15;
// Renewal notice lead time for the annual subscription. Inside the 15-45 day
// window some state auto-renewal laws require for terms of a year or longer.
export const RENEWAL_NOTICE_DAYS_BEFORE = 30;

/** The guarantee deadline for a signup confirmed at `signedUpAt`. */
export function guaranteeDeadline(signedUpAt: Date): Date {
  return new Date(signedUpAt.getTime() + GUARANTEE_DAYS * 24 * 60 * 60 * 1000);
}
// Internal capacity gate only — no longer a marketed "first N only" cohort
// (that ended with the August 2026 repricing). Kept as an operational
// safety valve; see countActiveFoundingOperators() in activation.ts, which
// enforces this against real billingStatus="active" data (src/app/onboarding/
// actions.ts blocks checkout once it's reached). If it ever fires, the
// decline message must read as generic capacity/waitlist language — nothing
// customer-facing should reference this number.
export const FOUNDING_SPOTS_TOTAL = 10;

/** Maps a raw Stripe subscription status to our Operator.billingStatus vocabulary. */
export function mapStripeStatus(stripeStatus: string): string {
  switch (stripeStatus) {
    case "trialing":
      return "trialing";
    case "active":
      return "active";
    case "past_due":
    case "unpaid":
      return "past_due";
    case "canceled":
    case "incomplete_expired":
      return "canceled";
    case "incomplete":
      return "trial_pending";
    default:
      return "trial_pending";
  }
}

export interface BillingProvider {
  readonly mode: "stripe" | "fake";
  createCustomer(args: {
    email: string;
    name?: string;
    operatorId: string;
  }): Promise<{ customerId: string }>;
  createTrialSubscription(args: {
    customerId: string;
    quantity?: number;
  }): Promise<{ subscriptionId: string; stripeStatus: string }>;
  /** atPeriodEnd: stop renewal but keep the paid period (post-trial). Otherwise cancel now. */
  cancelSubscription(
    subscriptionId: string,
    opts: { atPeriodEnd: boolean },
  ): Promise<{ stripeStatus: string; cancelAt: number | null }>;
  updateDefaultPaymentMethod(args: {
    customerId: string;
    paymentMethodId: string;
  }): Promise<{ ok: true }>;
  getSubscriptionStatus(
    subscriptionId: string,
  ): Promise<{
    stripeStatus: string;
    trialEnd: number | null;
    cancelAt: number | null;
    currentPeriodEnd: number | null;
  }>;

  /**
   * Create a Stripe-HOSTED Checkout Session for the $4,788/yr subscription,
   * with a trial (see TRIAL_DAYS_BACKSTOP). $149 setup fee charged at
   * checkout as a one-time line item; the $4,788/yr subscription first
   * charges 3 days after the 20th screened candidate or at 60 days,
   * whichever comes first. The operator enters their card on Stripe's page (required
   * up front — subscription-mode Checkout collects a payment method by
   * default even during a trial) — our code never sees raw card data.
   * Returns the hosted URL to redirect to, plus the session + customer ids
   * we persist for webhook matching. mode = "subscription", WITH a trial —
   * despite the name, this is no longer a one-time "founding" charge; the
   * function/field names here are pre-existing internal identifiers kept
   * unchanged (not customer-facing, not renamed as part of the repricing —
   * see docs/CLAIMS.md).
   *
   * ALSO charges SETUP_FEE_CENTS ($149) as a second, one-time line item on
   * the same session — due immediately at checkout regardless of the trial,
   * matching the phone-signup Payment Link (see SETUP_FEE_CENTS).
   */
  createFoundingCheckout(args: {
    operatorId: string;
    email: string;
    name?: string;
    successUrl: string;
    cancelUrl: string;
    /** Reuse this Stripe customer (a retried checkout) instead of creating a new one. */
    existingCustomerId?: string;
    /** Exact location count. Locations past BASE_INCLUDED_LOCATIONS are billed
     *  as a second recurring line item (EXTRA_LOCATION_ANNUAL_CENTS each). */
    locationCount?: number | null;
  }): Promise<{ checkoutUrl: string; sessionId: string; customerId: string }>;

  /**
   * Read-only lookup of what a completed Checkout Session actually charged.
   * Since the $149 setup fee (SETUP_FEE_CENTS) was added, this is no longer
   * always 0 at signup — it's SETUP_FEE_CENTS (the subscription itself still
   * charges nothing until the trial ends; only the one-time line item is
   * collected at checkout). Callers must not treat this as the subscription's
   * eventual charged amount. Returns null if the session can't be found/read.
   * Never mutates anything.
   *
   * No longer read by /welcome (it fires Meta's StartTrial with value: 0
   * unconditionally, deliberately not wired to the real setup-fee amount).
   * The trial->paid conversion pixel event (the real revenue signal) is a
   * deliberately descoped fast-follow — the existing "redirect to a page that
   * fires client-side fbq" pattern has no equivalent for an async webhook
   * event (candidate cap or Stripe's own trial end) with nobody on a page; the
   * correct long-term fix is server-side Conversions API, not built here.
   */
  getCheckoutSessionAmount(sessionId: string): Promise<{ amountTotal: number; currency: string } | null>;

  /**
   * End a subscription's trial immediately. The candidate-cap trigger now
   * uses setTrialEnd instead; this is only its fallback when the notice
   * window has already passed by the time it runs (e.g. the reconcile job
   * catching a failure days late). Does nothing else: no DB writes, no email. The
   * resulting Stripe status change is picked up by the webhook and
   * reconciled in ONE shared place, applyStripeStatus (activation.ts), the
   * same place the OTHER trial-end trigger (Stripe's own trial end)
   * lands — so both causes always produce identical, non-duplicated effects.
   */
  endTrialNow(subscriptionId: string): Promise<{ stripeStatus: string }>;

  /**
   * Move a trialing subscription's trial_end to `trialEnd` (unix seconds,
   * must be in the future). The candidate-cap trigger's normal path — see
   * scheduleTrialEndForCandidateCap (activation.ts). Callers must never pass
   * a date later than the current trial_end; this method doesn't check.
   */
  setTrialEnd(subscriptionId: string, trialEnd: number): Promise<{ stripeStatus: string; trialEnd: number | null }>;

  /**
   * The guarantee refund: refunds every succeeded, not-yet-refunded charge on
   * this customer (the $149 setup fee, and the subscription charge too if
   * Stripe somehow ended the trial first). Idempotent: already-refunded
   * charges are skipped. Returns the total refunded, in cents.
   */
  refundAllCharges(customerId: string): Promise<{ refundedCents: number; refundIds: string[] }>;
}

// --- Real Stripe (test mode) -------------------------------------------------

export class StripeBillingProvider implements BillingProvider {
  readonly mode = "stripe" as const;
  private stripe: Stripe;
  private productId?: string;
  private foundingProductId?: string;
  private setupProductId?: string;

  private readonly isLive: boolean;

  constructor(secretKey: string) {
    this.stripe = new Stripe(secretKey);
    this.isLive = secretKey.startsWith("sk_live_");
  }

  /** The recurring price's product. Reuses STRIPE_PRODUCT_ID or creates one once. */
  private async ensureProductId(): Promise<string> {
    if (this.productId) return this.productId;
    if (process.env.STRIPE_PRODUCT_ID) {
      this.productId = process.env.STRIPE_PRODUCT_ID;
      return this.productId;
    }
    const product = await this.stripe.products.create({
      name: "AFRA — per location",
    });
    this.productId = product.id;
    return this.productId;
  }

  async createCustomer(args: { email: string; name?: string; operatorId: string }) {
    const customer = await this.stripe.customers.create({
      email: args.email,
      name: args.name,
      metadata: { operatorId: args.operatorId },
    });
    return { customerId: customer.id };
  }

  async createTrialSubscription(args: { customerId: string; quantity?: number }) {
    // A pre-made price id wins; otherwise build price_data against our product.
    const priceId = process.env.STRIPE_PRICE_ID;
    const item: Stripe.SubscriptionCreateParams.Item = priceId
      ? { price: priceId, quantity: args.quantity ?? 1 }
      : {
          quantity: args.quantity ?? 1,
          price_data: {
            currency: "usd",
            unit_amount: PRICE_PER_LOCATION_CENTS,
            recurring: { interval: "month" },
            product: await this.ensureProductId(),
          },
        };
    const sub = await this.stripe.subscriptions.create({
      customer: args.customerId,
      items: [item],
      trial_period_days: TRIAL_DAYS,
      // Trial with no card up front; if none added by trial end, cancel cleanly.
      trial_settings: { end_behavior: { missing_payment_method: "cancel" } },
      payment_behavior: "default_incomplete",
    });
    return { subscriptionId: sub.id, stripeStatus: sub.status };
  }

  async cancelSubscription(subscriptionId: string, opts: { atPeriodEnd: boolean }) {
    if (!opts.atPeriodEnd) {
      const sub = await this.stripe.subscriptions.cancel(subscriptionId);
      return { stripeStatus: sub.status, cancelAt: null };
    }
    const sub = await this.stripe.subscriptions.update(subscriptionId, { cancel_at_period_end: true });
    return { stripeStatus: sub.status, cancelAt: scheduledCancelAt(sub) };
  }

  async updateDefaultPaymentMethod(args: { customerId: string; paymentMethodId: string }) {
    await this.stripe.paymentMethods.attach(args.paymentMethodId, {
      customer: args.customerId,
    });
    await this.stripe.customers.update(args.customerId, {
      invoice_settings: { default_payment_method: args.paymentMethodId },
    });
    return { ok: true as const };
  }

  async getSubscriptionStatus(subscriptionId: string) {
    const sub = await this.stripe.subscriptions.retrieve(subscriptionId);
    return {
      stripeStatus: sub.status,
      trialEnd: sub.trial_end,
      cancelAt: scheduledCancelAt(sub),
      currentPeriodEnd: sub.items.data[0]?.current_period_end ?? null,
    };
  }

  /** The subscription product. Reuses STRIPE_FOUNDING_PRODUCT_ID or creates once.
   *  (Pre-existing internal identifier, kept unchanged — see the interface
   *  doc comment on createFoundingCheckout.) */
  private async ensureFoundingProductId(): Promise<string> {
    if (this.foundingProductId) return this.foundingProductId;
    if (process.env.STRIPE_FOUNDING_PRODUCT_ID) {
      this.foundingProductId = process.env.STRIPE_FOUNDING_PRODUCT_ID;
      return this.foundingProductId;
    }
    const product = await this.stripe.products.create({
      name: "AFRA — Annual Plan",
    });
    this.foundingProductId = product.id;
    return this.foundingProductId;
  }

  /** The one-time setup fee's product. Reuses STRIPE_SETUP_PRODUCT_ID or
   *  creates one once — the live "AFRA — Setup" product/price already exist
   *  (see SETUP_FEE_CENTS); this fallback only fires in test mode, where no
   *  equivalent test-mode product exists, same as ensureFoundingProductId. */
  private async ensureSetupProductId(): Promise<string> {
    if (this.setupProductId) return this.setupProductId;
    if (process.env.STRIPE_SETUP_PRODUCT_ID) {
      this.setupProductId = process.env.STRIPE_SETUP_PRODUCT_ID;
      return this.setupProductId;
    }
    const product = await this.stripe.products.create({
      name: "AFRA — Setup",
    });
    this.setupProductId = product.id;
    return this.setupProductId;
  }

  async createFoundingCheckout(args: {
    operatorId: string;
    email: string;
    name?: string;
    successUrl: string;
    cancelUrl: string;
    /** Reuse this Stripe customer (a retried checkout) instead of creating a new one. */
    existingCustomerId?: string;
    locationCount?: number | null;
  }) {
    // Create the customer up front so we persist its id. Stripe Checkout
    // collects the card on its own page — required up front by default for
    // subscription-mode Checkout, even with a trial (no payment_method_
    // collection override needed; Stripe's default is "always"). A retried
    // checkout (they backed out of Stripe and came back) reuses the customer
    // from the first attempt instead of orphaning it.
    const customer = args.existingCustomerId
      ? { id: args.existingCustomerId }
      : await this.stripe.customers.create({
          email: args.email,
          name: args.name,
          metadata: { operatorId: args.operatorId },
        });

    // A pre-made annual price id wins; else build a recurring price_data line.
    const priceId = process.env.STRIPE_FOUNDING_PRICE_ID;
    const lineItem: Stripe.Checkout.SessionCreateParams.LineItem = priceId
      ? { price: priceId, quantity: 1 }
      : {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: ANNUAL_PRICE_CENTS,
            recurring: { interval: "year" },
            product: await this.ensureFoundingProductId(),
          },
        };

    // The $149 one-time setup fee (see SETUP_FEE_CENTS) — a second line item
    // with no `recurring` block, so Checkout charges it immediately at
    // checkout rather than folding it into the trialing subscription.
    const setupPriceId = process.env.STRIPE_SETUP_PRICE_ID;
    const setupLineItem: Stripe.Checkout.SessionCreateParams.LineItem = setupPriceId
      ? { price: setupPriceId, quantity: 1 }
      : {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: SETUP_FEE_CENTS,
            product: await this.ensureSetupProductId(),
          },
        };

    // Locations past BASE_INCLUDED_LOCATIONS: a second RECURRING yearly line
    // item, so Checkout puts it on the same subscription as the base plan —
    // same trial, same renewal, same guarantee refund/cancel. Uses the live
    // STRIPE_EXTRA_LOCATION_PRICE_ID when set; otherwise inline price_data
    // with inline product_data (no product is pre-created, so a cold start
    // can't litter the live account with duplicate products).
    const extras = extraLocationsFor(args.locationCount);
    const extraPriceId = process.env.STRIPE_EXTRA_LOCATION_PRICE_ID;
    if (extras > 0 && !extraPriceId && this.isLive) {
      console.warn("[billing] STRIPE_EXTRA_LOCATION_PRICE_ID unset in live mode; using inline price_data");
    }
    const extraLineItems: Stripe.Checkout.SessionCreateParams.LineItem[] =
      extras === 0
        ? []
        : [
            extraPriceId
              ? { price: extraPriceId, quantity: extras }
              : {
                  quantity: extras,
                  price_data: {
                    currency: "usd",
                    unit_amount: EXTRA_LOCATION_ANNUAL_CENTS,
                    recurring: { interval: "year" },
                    product_data: { name: "AFRA — Additional location" },
                  },
                },
          ];

    const session = await this.stripe.checkout.sessions.create({
      mode: "subscription", // recurring annual, WITH a trial (see subscription_data)
      customer: customer.id,
      line_items: [lineItem, ...extraLineItems, setupLineItem],
      // The account now has a Terms of Service URL in Business settings
      // (afravisibility.com/terms-of-service) — required for this to work.
      // Matches the phone-signup Payment Link, which already collects this.
      consent_collection: { terms_of_service: "required" },
      // Stripe's own summary only shows "N days free" — it knows nothing of
      // the candidate cap or the guarantee, which app code enforces. State
      // the real terms on the payment page (wording per docs/CLAIMS.md).
      custom_text: {
        submit: {
          message: `Nothing else charges until we've screened ${FREE_CANDIDATE_CAP} applicants for you. Your subscription starts ${Math.round(TRIAL_CAP_NOTICE_HOURS / 24)} days after the ${FREE_CANDIDATE_CAP}th. If we can't get you ${FREE_CANDIDATE_CAP} in the first ${GUARANTEE_DAYS} days, we refund the $149 and cancel, and you owe nothing.`,
        },
      },
      subscription_data: {
        trial_period_days: TRIAL_DAYS_BACKSTOP,
        // No card on file by the natural trial end -> cancel cleanly rather
        // than attempting a charge with nothing to charge. In practice this
        // shouldn't fire: Checkout's default payment_method_collection
        // already requires a card before the session can complete.
        trial_settings: { end_behavior: { missing_payment_method: "cancel" } },
        // Also on the subscription itself (not just the Checkout Session
        // below) so the webhook can resolve operatorId directly off
        // customer.subscription.* events even if they arrive before
        // checkout.session.completed has persisted stripeSubscriptionId —
        // Stripe doesn't guarantee webhook delivery order.
        metadata: { operatorId: args.operatorId },
      },
      success_url: args.successUrl,
      cancel_url: args.cancelUrl,
      client_reference_id: args.operatorId,
      // metadata is echoed on the webhook event for operator matching.
      metadata: {
        operatorId: args.operatorId,
        plan: "founding_annual",
        locationCount: String(args.locationCount ?? ""),
        extraLocations: String(extras),
      },
    });

    if (!session.url) throw new Error("Stripe did not return a Checkout URL");
    return { checkoutUrl: session.url, sessionId: session.id, customerId: customer.id };
  }

  async getCheckoutSessionAmount(sessionId: string) {
    try {
      const session = await this.stripe.checkout.sessions.retrieve(sessionId);
      if (session.amount_total == null || !session.currency) return null;
      // Legitimately 0 during the trial — see the interface doc comment.
      return { amountTotal: session.amount_total, currency: session.currency };
    } catch {
      // Bad/unknown session id (e.g. a stale or tampered query param) — the
      // caller must not treat a null return as an error on a real signup.
      return null;
    }
  }

  async endTrialNow(subscriptionId: string) {
    const sub = await this.stripe.subscriptions.update(subscriptionId, { trial_end: "now" });
    return { stripeStatus: sub.status };
  }

  async setTrialEnd(subscriptionId: string, trialEnd: number) {
    const sub = await this.stripe.subscriptions.update(subscriptionId, {
      trial_end: trialEnd,
      proration_behavior: "none",
    });
    return { stripeStatus: sub.status, trialEnd: sub.trial_end };
  }

  async refundAllCharges(customerId: string) {
    const refundIds: string[] = [];
    let refundedCents = 0;
    for await (const charge of this.stripe.charges.list({ customer: customerId, limit: 100 })) {
      if (charge.status !== "succeeded" || charge.refunded) continue;
      const remaining = charge.amount - charge.amount_refunded;
      if (remaining <= 0) continue;
      const refund = await this.stripe.refunds.create(
        { charge: charge.id, reason: "requested_by_customer", metadata: { reason: "afra-guarantee" } },
        // One refund per charge, even if this runs twice.
        { idempotencyKey: `afra-guarantee-${charge.id}` },
      );
      refundIds.push(refund.id);
      refundedCents += refund.amount;
    }
    return { refundedCents, refundIds };
  }
}

// A subscription that's already fully canceled has nothing scheduled. Newer
// API versions set cancel_at alongside cancel_at_period_end; the item's period
// end is the fallback for versions that don't.
function scheduledCancelAt(sub: Stripe.Subscription): number | null {
  if (sub.status === "canceled") return null;
  if (sub.cancel_at) return sub.cancel_at;
  if (sub.cancel_at_period_end) return sub.items.data[0]?.current_period_end ?? null;
  return null;
}

// --- Offline fake ------------------------------------------------------------

export class FakeBillingProvider implements BillingProvider {
  readonly mode = "fake" as const;
  private statuses = new Map<string, string>();
  private cancelAts = new Map<string, number>();
  private periodEnds = new Map<string, number>();
  private trialEnds = new Map<string, number>();
  private seq = 0;

  async createCustomer(args: { email: string; name?: string; operatorId: string }) {
    return { customerId: `cus_fake_${args.operatorId}` };
  }

  async createTrialSubscription(args: { customerId: string; quantity?: number }) {
    const subscriptionId = `sub_fake_${args.customerId}_${++this.seq}`;
    this.statuses.set(subscriptionId, "trialing");
    return { subscriptionId, stripeStatus: "trialing" };
  }

  async cancelSubscription(subscriptionId: string, opts: { atPeriodEnd: boolean }) {
    if (!opts.atPeriodEnd) {
      this.statuses.set(subscriptionId, "canceled");
      this.cancelAts.delete(subscriptionId);
      return { stripeStatus: "canceled", cancelAt: null };
    }
    const cancelAt = Math.floor(Date.now() / 1000) + 365 * 24 * 60 * 60;
    this.cancelAts.set(subscriptionId, cancelAt);
    return { stripeStatus: this.statuses.get(subscriptionId) ?? "active", cancelAt };
  }

  async updateDefaultPaymentMethod() {
    return { ok: true as const };
  }

  async getSubscriptionStatus(subscriptionId: string) {
    const stripeStatus = this.statuses.get(subscriptionId) ?? "trialing";
    return {
      stripeStatus,
      trialEnd: stripeStatus === "trialing" ? (this.trialEnds.get(subscriptionId) ?? null) : null,
      cancelAt: stripeStatus === "canceled" ? null : (this.cancelAts.get(subscriptionId) ?? null),
      currentPeriodEnd: this.periodEnds.get(subscriptionId) ?? null,
    };
  }

  /** Test-only: seed a subscription's tracked status directly, for smoke
   *  scripts simulating a Stripe-side change that didn't happen via any other
   *  method on this class (e.g. dunning, or Stripe's natural trial end with
   *  no app-initiated endTrialNow call) — exercises applyStripeStatus's
   *  re-fetch-before-write behavior against a status this fake wouldn't
   *  otherwise know about. Not part of BillingProvider; real Stripe has no
   *  equivalent (you can't just declare a status — see StripeBillingProvider,
   *  which has no matching method). */
  setStatusForTest(subscriptionId: string, status: string): void {
    this.statuses.set(subscriptionId, status);
  }

  /** Test-only: seed the subscription's current period end (unix seconds). */
  setPeriodEndForTest(subscriptionId: string, periodEnd: number): void {
    this.periodEnds.set(subscriptionId, periodEnd);
  }

  async endTrialNow(subscriptionId: string) {
    // No real webhook loop in fake mode, so the fake must self-report the
    // outcome directly rather than relying on an async event to land later.
    this.statuses.set(subscriptionId, "active");
    return { stripeStatus: "active" };
  }

  async setTrialEnd(subscriptionId: string, trialEnd: number) {
    this.trialEnds.set(subscriptionId, trialEnd);
    return { stripeStatus: this.statuses.get(subscriptionId) ?? "trialing", trialEnd };
  }

  private refunded = new Set<string>();

  async refundAllCharges(customerId: string) {
    // Fake mode: the only charge is the setup fee taken at checkout.
    if (this.refunded.has(customerId)) return { refundedCents: 0, refundIds: [] };
    this.refunded.add(customerId);
    return { refundedCents: SETUP_FEE_CENTS, refundIds: [`re_fake_${customerId}`] };
  }

  /** Test-only: seed the subscription's trial_end (unix seconds). */
  setTrialEndForTest(subscriptionId: string, trialEnd: number): void {
    this.trialEnds.set(subscriptionId, trialEnd);
  }

  async createFoundingCheckout(args: {
    operatorId: string;
    email: string;
    name?: string;
    successUrl: string;
    cancelUrl: string;
    /** Reuse this Stripe customer (a retried checkout) instead of creating a new one. */
    existingCustomerId?: string;
    locationCount?: number | null;
  }) {
    // Offline: there's no Stripe-hosted page and no webhook. Route to a DEV-ONLY
    // confirm endpoint that stands in for both — it calls the same server-side
    // confirmFoundingPayment() the real webhook calls (it does NOT trust a
    // browser redirect param as proof of payment). Gated to fake mode in the route.
    const sessionId = `cs_fake_${args.operatorId}_${++this.seq}`;
    const customerId = `cus_fake_${args.operatorId}`;
    const subscriptionId = `sub_fake_${args.operatorId}_${this.seq}`;
    this.statuses.set(subscriptionId, "trialing");
    const origin = new URL(args.successUrl).origin;
    const url = new URL(`${origin}/api/dev/founding-checkout`);
    url.searchParams.set("session_id", sessionId);
    url.searchParams.set("operator_id", args.operatorId);
    url.searchParams.set("subscription_id", subscriptionId);
    // Real Stripe substitutes the literal "{CHECKOUT_SESSION_ID}" placeholder
    // in success_url with the real session id before redirecting — this fake
    // stand-in has to do the same substitution itself, or callers relying on
    // that placeholder (see /welcome) get the literal unsubstituted string.
    url.searchParams.set("success", args.successUrl.replace("{CHECKOUT_SESSION_ID}", sessionId));
    url.searchParams.set("cancel", args.cancelUrl);
    return { checkoutUrl: url.toString(), sessionId, customerId };
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- signature must match BillingProvider
  async getCheckoutSessionAmount(_sessionId: string) {
    // No real Checkout Session object exists in fake mode. SETUP_FEE_CENTS,
    // not 0 — the trial itself still charges nothing at signup, but the
    // one-time setup fee is collected at checkout, same as real Stripe.
    return { amountTotal: SETUP_FEE_CENTS, currency: "usd" };
  }
}

let cached: BillingProvider | undefined;

/** Returns the real Stripe provider when a test key is present, else the fake. */
export function getBillingProvider(): BillingProvider {
  if (cached) return cached;
  const key = process.env.STRIPE_SECRET_KEY;
  cached = key && key.startsWith("sk_")
    ? new StripeBillingProvider(key)
    : new FakeBillingProvider();
  return cached;
}
