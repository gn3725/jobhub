import type { Metadata, Viewport } from "next";
import Header from "@/components/Header";
import { getOverview } from "@/lib/store";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Jobhub: every opening, one board", template: "%s · Jobhub" },
  description: "Job openings from company career pages and job boards worldwide, trending skills and where to learn them, and a free resume redesigner.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { isSample } = await getOverview().catch(() => ({ isSample: false }));
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;700;800;900&family=Inter:wght@400;500;600;700&family=DM+Serif+Display&family=JetBrains+Mono:wght@400;600&display=swap"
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
          <div className="in">Jobhub lists openings and sends you to the original posting to apply. We never take applications ourselves.</div>
        </footer>
      </body>
    </html>
  );
}
