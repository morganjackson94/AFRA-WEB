import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BookCallButton } from "../../components/BookCallButton";
import { FreePostLink } from "../../components/FreePostLink";
import { CONTACT_EMAIL } from "../../lib/constants";
import { VSL_CAPTIONS, VSL_POSTER, VSL_SRC, VSL_TITLE } from "../../lib/vsl";

// The shareable home for the VSL. Reps send this link (call script: the
// follow-up email, the free-post text, the day-before-Call-2 text) instead of
// a Loom or YouTube link: no ads, no "up next," and the preview card comes
// from this folder's opengraph-image.jpg. Same files as the homepage player.

const DESCRIPTION =
  "Two minutes on what happens when someone messages your restaurant about a job, and how AFRA answers every one in seconds from your own Instagram.";

export const metadata: Metadata = {
  title: "How AFRA works · 2 minutes",
  description: DESCRIPTION,
  openGraph: {
    title: VSL_TITLE,
    description: DESCRIPTION,
    // No og:video: Next doesn't resolve a relative video URL against
    // metadataBase, and messaging apps only use the image card anyway.
  },
  twitter: { card: "summary_large_image", title: VSL_TITLE, description: DESCRIPTION },
};

const SALES_CALL_URL = process.env.SALES_CALL_URL;

export default function WatchPage() {
  return (
    <div className="min-h-dvh bg-bg text-ink">
      <nav className="border-b border-line">
        <div className="mx-auto flex max-w-[1120px] items-center justify-between px-6 py-4">
          <Link href="/" aria-label="AFRA home">
            <Image
              src="/afra-logo-mark.png"
              alt="AFRA"
              width={809}
              height={230}
              priority
              sizes="100px"
              // Same treatment as the homepage nav: the cream mark, inverted onto paper.
              className="h-7 w-auto invert"
            />
          </Link>
        </div>
      </nav>

      <main className="mx-auto max-w-[1120px] px-6 py-12 md:py-16">
        <p className="t-label mb-4">For restaurant owners and managers · 2 minutes</p>
        <h1 className="t-title mb-10 max-w-[24ch]">{VSL_TITLE}.</h1>

        <video
          src={VSL_SRC}
          poster={VSL_POSTER}
          controls
          playsInline
          preload="metadata"
          className="aspect-video w-full rounded-2xl border border-line-strong bg-[#1e1e33]"
        >
          <track kind="captions" src={VSL_CAPTIONS} srcLang="en" label="English" default />
        </video>

        <section className="mt-14 grid gap-10 border-t border-line pt-12 md:grid-cols-[1.3fr_1fr] md:items-end">
          <div>
            <p className="t-label mb-4">Before we talk</p>
            <h2 className="t-title max-w-[22ch]">How many people messaged you about a job this week?</h2>
            <p className="mt-4 max-w-[52ch] text-[17px] leading-relaxed text-ink-soft">
              And how many of them heard back? Bring that number. It&rsquo;s what we&rsquo;ll look at together.
            </p>
          </div>
          <div className="flex flex-col gap-3">
            {SALES_CALL_URL && <BookCallButton url={SALES_CALL_URL} elementId="watch_book_call" label="Book a call" />}
            <FreePostLink where="watch" size="lg" className="w-full" />
            <p className="mt-2 text-center text-[13.5px] text-ink-soft">
              Questions?{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className="underline underline-offset-4 hover:text-ink">
                {CONTACT_EMAIL}
              </a>
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
