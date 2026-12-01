import type { Metadata, Viewport } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import Logo from "@/components/Logo";
import { getOverview } from "@/lib/store";
import { BRAND } from "@/lib/brand";
import "./globals.css";
import "./ocean.css";

export const metadata: Metadata = {
  title: { default: `${BRAND.name}: ${BRAND.tagline}`, template: `%s · ${BRAND.name}` },
  description: "Job openings from company career pages and job boards worldwide, trending skills and where to learn them, and a free resume redesigner.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: BRAND.colors.g2 };

// Brand colours from lib/brand.ts become CSS variables, so changing them there restyles every gradient.
const brandVars = { "--g1": BRAND.colors.g1, "--g2": BRAND.colors.g2, "--g3": BRAND.colors.g3 } as React.CSSProperties;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { isSample } = await getOverview().catch(() => ({ isSample: false }));
  return (
    <html lang="en" style={brandVars}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Manrope:wght@500;600;700;800&family=Archivo:wght@500;700;800;900&family=Inter:wght@400;500;600;700&family=DM+Serif+Display&family=JetBrains+Mono:wght@400;600&display=swap"
        />
      </head>
      <body>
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
              <p>{BRAND.name} lists openings from career sites and job boards worldwide and sends you to the original posting to apply. We never take applications ourselves.</p>
            </div>
            <nav className="foot-links" aria-label="Footer">
              <Link href="/">Find jobs</Link>
              <a href="/?mode=Remote">Remote jobs</a>
              <Link href="/skills">Trending skills</Link>
              <Link href="/resume">Resume builder</Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
