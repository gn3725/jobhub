import DonateLink from "@/components/DonateLink";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import Logo from "@/components/Logo";
import { getOverview } from "@/lib/store";
import { hasDb } from "@/lib/db";
import { BRAND } from "@/lib/brand";
import "./globals.css";
import "./ocean.css";
import "./extras.css";
import Script from "next/script";
import { SITE_KEYWORDS } from "@/lib/meta";
import { ADSENSE_CLIENT, GTM_ID, SITE_DESCRIPTION, SITE_URL } from "@/lib/site";

const HOME_TITLE = `${BRAND.name}: ${BRAND.searchTitle}`;

const verification: Metadata["verification"] = {
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } : {}),
  ...(process.env.NEXT_PUBLIC_YANDEX_VERIFICATION ? { yandex: process.env.NEXT_PUBLIC_YANDEX_VERIFICATION } : {}),
  ...(process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION ? { other: { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION } } : {}),
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: HOME_TITLE, template: `%s · ${BRAND.name}` },
  description: SITE_DESCRIPTION,
  keywords: SITE_KEYWORDS,
  applicationName: BRAND.name,
  openGraph: { type: "website", siteName: BRAND.name, locale: "en_US", title: HOME_TITLE, description: SITE_DESCRIPTION, url: "/" },
  twitter: { card: "summary_large_image", title: HOME_TITLE, description: SITE_DESCRIPTION },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large", "max-video-preview": -1 } },
  alternates: { types: { "text/plain": "/llms.txt" } },
  verification,
  other: {
    // Lets AdSense confirm the site belongs to your account.
    ...(ADSENSE_CLIENT ? { "google-adsense-account": ADSENSE_CLIENT } : {}),
    // Monetag site verification.
    monetag: "b8397b263fabb72f1c16690eed995bb2",
  },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: BRAND.colors.g2 };

// Brand colours from lib/brand.ts become CSS variables, so changing them there restyles every gradient.
const brandVars = { "--g1": BRAND.colors.g1, "--g2": BRAND.colors.g2, "--g3": BRAND.colors.g3 } as React.CSSProperties;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Only the backup file can be sample data. With a database, don't make every page wait for the site totals
  // (after a restart they take a while to count, and every page in the meantime waited for them).
  const { isSample } = hasDb() ? { isSample: false } : await getOverview().catch(() => ({ isSample: false }));
  return (
    <html lang="en" style={brandVars}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* Only the site's own typefaces load on every page; the resume designs' extra ones load on /resume. */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Manrope:wght@500;600;700;800&family=Archivo:wght@500;700;800;900&family=Inter:wght@400;500;600;700&display=swap"
        />
        {ADSENSE_CLIENT && (
          // Google AdSense. Loads only when NEXT_PUBLIC_ADSENSE_CLIENT is set; units are placed by <AdSlot>, and Auto ads can be turned on in AdSense.
          <script async src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`} crossOrigin="anonymous" />
        )}
      </head>
      <body>
        {GTM_ID && (
          <>
            {/* Google Tag Manager */}
            <Script id="gtm" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});`}
            </Script>
            <Script id="gtm-js" strategy="afterInteractive" src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`} />
            <noscript>
              <iframe src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`} height="0" width="0" style={{ display: "none", visibility: "hidden" }} title="Google Tag Manager" />
            </noscript>
          </>
        )}
        <Header />
        {isSample && (
          <div className="wrap sample sample-note">
            <div className="in">Showing sample openings. Run <code>npm run ingest</code> to load real jobs.</div>
          </div>
        )}
        <main>{children}</main>
        <footer className="foot wrap">
          <div className="in foot-in">
            <div className="foot-brand">
              <Logo />
              <p>{BRAND.name} lists open jobs worldwide and sends you to the employer&apos;s posting to apply. We never take applications ourselves.</p>
              <DonateLink variant="footer" />
            </div>
            <nav className="foot-links" aria-label="Footer">
              <Link href="/">Find jobs</Link>
              <Link href="/jobs">Browse by country</Link>
              <Link href="/remote-jobs">Remote jobs</Link>
              <Link href="/internships">Internships</Link>
              <Link href="/entry-level-jobs">Fresher jobs</Link>
              <Link href="/skills">Trending skills</Link>
              <Link href="/resume">Resume builder</Link>
              <Link href="/interview-questions">Interview questions</Link>
            </nav>
          </div>
          <div className="in foot-legal">
            <span>© {new Date().getFullYear()} {BRAND.name}</span>
            <nav aria-label="Legal">
              <Link href="/privacy">Privacy Policy</Link>
              <Link href="/terms">Terms and Conditions</Link>
              <Link href="/contact">Contact us</Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
