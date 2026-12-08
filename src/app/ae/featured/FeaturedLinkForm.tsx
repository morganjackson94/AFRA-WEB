"use client";

import { useActionState } from "react";
import { FEATURED_MUST_HAVES } from "../../../lib/featured";
import { CopyButton } from "../../admin/setup/CopyButton";
import { createFeaturedLinkAction, type FeaturedLinkState } from "./actions";

const INITIAL: FeaturedLinkState = {};

const inputClass =
  "w-full rounded-xl border border-line-strong bg-card px-3.5 py-3 text-[16px] text-ink placeholder:text-ink-soft/60 focus:border-ink focus:outline-2 focus:outline-ink";

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** The approval text from the call script, filled in. */
function approvalText(s: Extract<FeaturedLinkState, { ok: true }>): string {
  const roles = s.roles.split("\n").filter(Boolean).join(", ");
  const preview = s.previewUrl ? `: ${s.previewUrl}` : "";
  const sheet = s.sheetUrl ? `: ${s.sheetUrl}` : "";
  return (
    `Hi${s.ownerFirstName ? ` ${s.ownerFirstName}` : ""}, it's ${cap(s.aeId)} with AFRA. ` +
    `Here's the hiring post for ${roles} at ${s.restaurantName}, ready for our Instagram hiring page${preview}. ` +
    `Applicants message us, we ask your questions, and the serious ones go in your Google Sheet${sheet}. ` +
    `Their details are only for your hiring.\n\n` +
    `Approve it here and it goes up: ${s.link}\n\n` +
    `Want it down later? Text me, and it comes down the same day.`
  );
}

export function FeaturedLinkForm({ aeId }: { aeId: string }) {
  const [state, formAction, pending] = useActionState(createFeaturedLinkAction, INITIAL);

  if (state.ok) {
    const text = approvalText(state);
    const smsHref = `sms:${state.phone.replace(/-/g, "")}?&body=${encodeURIComponent(text)}`;
    return (
      <main className="mx-auto max-w-[480px] px-6 py-12 text-ink">
        <p className="t-label text-ink-soft">Text this to {state.phone}</p>
        <p className="mt-3 whitespace-pre-line rounded-2xl border border-line-strong bg-card px-4 py-4 text-[15.5px] leading-relaxed">
          {text}
        </p>
        <p className="mt-3 text-[14px] text-ink-soft">
          The link works for 14 days. Nothing goes up until they approve. You&apos;ll see it marked Approved below, and
          Morgan gets an email.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <CopyButton text={text} label="Copy text" />
          <CopyButton text={state.link} label="Copy link only" />
          <a
            href={smsHref}
            className="min-h-11 rounded-full border border-line-strong px-4 py-2.5 text-[14px] font-medium hover:bg-card"
          >
            Open in Messages
          </a>
        </div>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-8 block w-full rounded-full border border-accent-edge bg-accent px-6 py-3.5 text-center text-base font-medium text-accent-ink hover:opacity-90"
        >
          Make another
        </button>
      </main>
    );
  }

  const v = state.values;
  return (
    <main className="mx-auto max-w-[480px] px-6 py-10 text-ink">
      <h1 className="t-title">Featured Post approval link</h1>
      <p className="mb-8 mt-2 text-[15px] leading-relaxed text-ink-soft">
        Make this after the owner&apos;s clear yes on Call 1. It writes the approval text for you. Signed in as {aeId}.
      </p>

      <form action={formAction} className="space-y-6">
        <Field label="Restaurant name">
          <input name="restaurantName" required defaultValue={v?.restaurantName} className={inputClass} placeholder="Rosa's Cantina" />
        </Field>
        <Field label="DM word" hint="What applicants send. Letters or numbers, like ROSA.">
          <input
            name="keyword"
            required
            defaultValue={v?.keyword}
            autoCapitalize="characters"
            className={`${inputClass} uppercase`}
            placeholder="ROSA"
          />
        </Field>
        <Field label="Roles" hint="One per line, as they'll read on the post.">
          <textarea
            name="roles"
            required
            rows={3}
            defaultValue={v?.roles}
            className={inputClass}
            placeholder={"2 Servers, weekends\n1 Line cook"}
          />
        </Field>
        <fieldset>
          <legend className="mb-2 text-[15px] font-medium">Must-haves</legend>
          <div className="grid grid-cols-2 gap-2">
            {FEATURED_MUST_HAVES.map((m) => (
              <label key={m} className="flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-[15px]">
                <input type="checkbox" name="mustHaves" value={m} defaultChecked={v?.mustHaves.includes(m)} className="size-4 accent-ink" />
                {m}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Owner's first name">
          <input name="ownerFirstName" defaultValue={v?.ownerFirstName} className={inputClass} placeholder="Rosa" />
        </Field>
        <Field label="Owner's cell">
          <input name="phone" required type="tel" inputMode="tel" defaultValue={v?.phone} className={inputClass} placeholder="214-555-0142" />
        </Field>
        <Field label="Post preview link" hint="Optional. Shown on the approval page.">
          <input name="previewUrl" type="url" defaultValue={v?.previewUrl} className={inputClass} placeholder="https://" />
        </Field>
        <Field label="Their Google Sheet link" hint="Optional. Goes in the text, not on the page.">
          <input name="sheetUrl" type="url" defaultValue={v?.sheetUrl} className={inputClass} placeholder="https://docs.google.com/spreadsheets/…" />
        </Field>

        {"error" in state && state.error && (
          <p className="rounded-xl border border-line-strong px-4 py-3 text-[15px]" role="alert">
            {state.error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="block min-h-12 w-full rounded-full border border-accent-edge bg-accent px-6 py-3.5 text-center text-base font-medium text-accent-ink hover:opacity-90 disabled:opacity-60"
        >
          {pending ? "Making the link…" : "Make the approval link"}
        </button>
      </form>
    </main>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[15px] font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-[13.5px] text-ink-soft">{hint}</span>}
    </label>
  );
}
