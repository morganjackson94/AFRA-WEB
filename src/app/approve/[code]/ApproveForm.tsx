"use client";

import Link from "next/link";
import { useActionState } from "react";
import { approveFeaturedAction, type ApproveState } from "../actions";

const INITIAL: ApproveState = {};

const inputClass =
  "w-full rounded-xl border border-line-strong bg-card px-3.5 py-3 text-[16px] text-ink placeholder:text-ink-soft/60 focus:border-ink focus:outline-2 focus:outline-ink";

export function ApproveForm({ code, restaurantName }: { code: string; restaurantName: string }) {
  const [state, formAction, pending] = useActionState(approveFeaturedAction, INITIAL);

  if (state.ok) {
    return (
      <section className="mt-10 rounded-2xl border border-line-strong bg-card px-5 py-6" role="status">
        <h2 className="text-[20px] font-semibold">Approved. Thank you!</h2>
        <p className="mt-2 text-[16px] leading-relaxed">We&apos;ll text you when the post for {restaurantName} is live.</p>
      </section>
    );
  }

  return (
    <form action={formAction} className="mt-10 space-y-5">
      <input type="hidden" name="code" value={code} />
      <label className="block">
        <span className="mb-1.5 block text-[15px] font-medium">Your name</span>
        <input
          name="approverName"
          required
          autoComplete="name"
          defaultValue={state.values?.approverName}
          className={inputClass}
        />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-[15px] font-medium">Your role</span>
        <input
          name="approverRole"
          required
          autoComplete="organization-title"
          placeholder="Owner, General manager…"
          defaultValue={state.values?.approverRole}
          className={inputClass}
        />
      </label>
      <label className="flex items-start gap-3 text-[15px] leading-relaxed">
        <input name="authority" type="checkbox" required className="mt-1 size-5 flex-none accent-ink" />
        <span>
          I&apos;m authorized to approve this post for {restaurantName}, including use of its name and logo, and I agree
          to the{" "}
          <Link href="/featured-terms" target="_blank" className="underline underline-offset-4">
            Featured Post terms
          </Link>
          .
        </span>
      </label>

      {state.error && (
        <p className="rounded-xl border border-line-strong px-4 py-3 text-[15px]" role="alert">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="block min-h-12 w-full rounded-full border border-accent-edge bg-accent px-6 py-3.5 text-center text-base font-medium text-accent-ink hover:opacity-90 disabled:opacity-60"
      >
        {pending ? "Approving…" : "Approve"}
      </button>
    </form>
  );
}
