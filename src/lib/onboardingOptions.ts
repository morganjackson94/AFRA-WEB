// Option lists shared by the onboarding wizard and the AE intake form
// (src/app/ae/new), so the two can never drift apart. Location buckets,
// follower bands, hiring frequency and states live in qualification.ts.

export const ROLE_TITLES = ["Front of House", "Back of House", "Barista", "Line Cook"] as const;

// The fixed list of extra questions an operator can add (onboarding step 5,
// AE intake). The values are the historical knockout slugs; under the
// instahire screening model they're questions only and screen nobody out.
export const DISQUALIFIERS = [
  { value: "no_weekends", label: "Weekend availability" },
  { value: "no_evenings", label: "Evening availability" },
  { value: "under_6mo_experience", label: "6+ months experience" },
  { value: "no_transportation", label: "Reliable transportation" },
  { value: "cant_open", label: "Opening shifts" },
  { value: "cant_close", label: "Closing shifts" },
  { value: "no_food_handler_cert", label: "Food handler card" },
  { value: "wont_commit_3mo", label: "Can commit 3+ months" },
] as const;

export const CALENDAR_CHOICES = [
  { id: "google", label: "Google Calendar" },
  { id: "microsoft", label: "Microsoft 365" },
  { id: "other", label: "Other calendar" },
] as const;

export const CALENDAR_IDS: readonly string[] = CALENDAR_CHOICES.map((c) => c.id);
export const DISQUALIFIER_VALUES: readonly string[] = DISQUALIFIERS.map((d) => d.value);
