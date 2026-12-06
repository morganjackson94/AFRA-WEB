"use client";

import { useActionState } from "react";
import { type FreePostState, requestFreePostAction } from "../app/freePostActions";
import { Check } from "./Icons";

// Four fields and one button. On success the form is replaced by a plain
// confirmation that says exactly what happens next.
const INPUT =
  "w-full rounded-xl border border-line-strong bg-card px-4 py-3.5 text-[16px] text-ink placeholder:text-ink-soft/70 outline-none transition focus:border-ink focus:ring-2 focus:ring-ink/15";

export function FreePostForm() {
  const [state, action, pending] = useActionState<FreePostState, FormData>(requestFreePostAction, {});

  if (state.ok && state.belowFloor) {
    return (
      <div role="status" className="rounded-2xl border border-line-strong bg-card p-6">
        <p className="flex items-center gap-2.5 text-[17px] font-medium text-ink">
          <Check className="size-5 flex-none" /> Thanks, we got it.
        </p>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
          Free features are for restaurant groups with 3 or more locations. We&apos;ll take a look and email{" "}
          {state.email ? <span className="text-ink">{state.email}</span> : "you"} if it&apos;s a fit.
        </p>
      </div>
    );
  }

  if (state.ok) {
    return (
      <div role="status" className="rounded-2xl border border-line-strong bg-card p-6">
        <p className="flex items-center gap-2.5 text-[17px] font-medium text-ink">
          <Check className="size-5 flex-none" /> Got it. You&apos;re in the queue.
        </p>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
          We&apos;ll email {state.email ? <span className="text-ink">{state.email}</span> : "you"}{" "}your post within 48 hours.
          Nothing goes up until you reply YES. If this week&apos;s 10 are already taken, we&apos;ll tell you when yours is
          scheduled.
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="rounded-2xl border border-line-strong bg-card p-5 sm:p-6" noValidate>
      <div className="grid grid-cols-1 gap-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_11rem]">
          <label className="block">
            <span className="sr-only">Restaurant name</span>
            <input id="free-post-restaurant" name="restaurant" required autoComplete="organization" placeholder="Restaurant name" defaultValue={state.values?.restaurant} className={INPUT} />
          </label>
          <label className="block">
            <span className="sr-only">Number of locations</span>
            <input name="locations" type="number" required min={1} max={200} step={1} inputMode="numeric" placeholder="Locations" defaultValue={state.values?.locations} className={INPUT} />
          </label>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="sr-only">Instagram handle</span>
            <input name="instagram" required autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="@instagram" defaultValue={state.values?.instagram} className={INPUT} />
          </label>
          <label className="block">
            <span className="sr-only">Email</span>
            <input name="email" type="email" required autoComplete="email" inputMode="email" placeholder="Email" defaultValue={state.values?.email} className={INPUT} />
          </label>
        </div>
        {/* Bots fill every field; people never see this one. */}
        <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      </div>
      {state.error && (
        <p role="alert" className="mt-3 text-[14px] text-rose">
          {state.error}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center justify-center rounded-full border border-accent-edge bg-accent px-8 py-4 text-base font-medium text-accent-ink transition duration-150 hover:opacity-90 active:scale-[0.98] disabled:opacity-60"
        >
          {pending ? "Sending…" : "Feature my opening"}
        </button>
        <p className="text-[13.5px] text-ink-soft">For groups with 3+ locations. No card. We feature 10 a week.</p>
      </div>
    </form>
  );
}
