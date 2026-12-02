import type { Metadata } from "next";
import { BookCallButton } from "../../components/BookCallButton";
import { FreePostModal } from "../../components/FreePostModal";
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

// Minimal by design (Dec 2026, "think yeezy.com"): no nav, no titles, no copy.
// The video, centered on bare paper, and two quiet actions under it. The words
// live in the video and in the share card (metadata above), not on the page.
// "Get my free post" opens the request form in a modal, so nobody leaves the video.
const ACTION =
  "inline-flex h-11 min-w-[11rem] items-center justify-center rounded-full px-6 text-[12.5px] font-medium uppercase tracking-[0.14em] transition duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:scale-[0.98]";

export default function WatchPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-bg px-5 py-10 text-ink">
      <h1 className="sr-only">{VSL_TITLE}</h1>
      <video
        src={VSL_SRC}
        poster={VSL_POSTER}
        controls
        playsInline
        preload="metadata"
        // Sized so video + actions always fit one screen: capped by width and by
        // the height left after the buttons (~11rem), whichever is smaller.
        style={{ width: "min(100%, 1040px, calc((100dvh - 11rem) * 16 / 9))" }}
        className="aspect-video bg-[#1e1e33]"
      >
        <track kind="captions" src={VSL_CAPTIONS} srcLang="en" label="English" default />
      </video>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <FreePostModal where="watch" className={`${ACTION} cursor-pointer border border-accent-edge bg-accent text-accent-ink hover:opacity-90`} />
        {SALES_CALL_URL && (
          <BookCallButton
            url={SALES_CALL_URL}
            elementId="watch_book_call"
            label="Book a call"
            className={`${ACTION} border border-line-strong text-ink hover:bg-cream`}
          />
        )}
      </div>
    </main>
  );
}
