import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import Script from "next/script";
import localFont from "next/font/local";
import "./globals.css";

// Type kit matched to hermes.com's verified stack (inspected 2026-08-20):
// EBGaramond for editorial display, Manrope for body/UI, Overpass Mono
// (light, uppercase) for structural labels and numerals. Same three faces,
// free Google Fonts cuts.
// The three faces are self-hosted (latin subset, from Fontsource; OFL
// licenses beside the files in ./fonts). next/font/google downloads them
// from Google during every build, and that download failed often enough on
// Vercel (module-not-found on eb_garamond) to block production deploys.
const manrope = localFont({
  variable: "--font-manrope",
  src: [
    { path: "./fonts/manrope-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/manrope-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/manrope-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/manrope-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
});

const ebGaramond = localFont({
  variable: "--font-eb-garamond",
  src: [
    { path: "./fonts/eb-garamond-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/eb-garamond-latin-400-italic.woff2", weight: "400", style: "italic" },
    { path: "./fonts/eb-garamond-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/eb-garamond-latin-500-italic.woff2", weight: "500", style: "italic" },
    { path: "./fonts/eb-garamond-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/eb-garamond-latin-600-italic.woff2", weight: "600", style: "italic" },
    { path: "./fonts/eb-garamond-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "./fonts/eb-garamond-latin-700-italic.woff2", weight: "700", style: "italic" },
  ],
});

const overpassMono = localFont({
  variable: "--font-overpass-mono",
  src: [
    { path: "./fonts/overpass-mono-latin-300-normal.woff2", weight: "300", style: "normal" },
    { path: "./fonts/overpass-mono-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/overpass-mono-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
});

// Resolves relative OG/social image URLs against the real deployed origin.
// Reuses APP_BASE_URL (same var Stripe redirects + hiring links use) rather
// than a second hardcoded domain — see .env.example for the production value.
// APP_BASE_URL is Production-only, so previews fall back to their own
// deployment URL (VERCEL_URL) and og:image/twitter:image stay absolute and
// reachable there instead of pointing at localhost.
const METADATA_BASE =
  process.env.APP_BASE_URL ??
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(METADATA_BASE),
  title: "AFRA | Stop losing good applicants",
  description:
    "You already get applicants on Instagram. We answer every one in seconds, and candidates book their interview straight into your calendar.",
  // Meta Business Settings -> Brand Safety -> Domains (meta-tag verification
  // method for afravisibility.com). Static value, not env-driven — it's a
  // one-time domain claim, not a per-environment secret.
  other: {
    "facebook-domain-verification": "md9fo7o8uligco3h2z0d61z9f1kgfm",
  },
};

const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID;

// One intentional paper world: emits <meta name="color-scheme" content="light">
// on every route so the browser/OS UA chrome matches the cream ground and
// nothing fights it (hermes.com-matched palette, 2026-08-20).
export const viewport: Viewport = {
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${manrope.variable} ${ebGaramond.variable} ${overpassMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {META_PIXEL_ID && (
          <>
            {/* Base Meta pixel — loads on every route. InitiateCheckout/Purchase
                fire elsewhere (founding CTA, /welcome); this only does
                init + PageView. afterInteractive keeps it off the critical
                render path (see the Lighthouse pass this app already went
                through) while still firing before the user can navigate away. */}
            <Script id="meta-pixel-base" strategy="afterInteractive">
              {`!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${META_PIXEL_ID}');
fbq('track', 'PageView');`}
            </Script>
            <noscript>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                height="1"
                width="1"
                style={{ display: "none" }}
                alt=""
                src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`}
              />
            </noscript>
          </>
        )}
        {children}
        <Analytics />
      </body>
    </html>
  );
}
