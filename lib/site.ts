// Site-wide settings for search engines and ads. Values come from environment variables (see .env.example).
import { BRAND } from "./brand";

/** The site's main address when nothing else says otherwise. www is the address search engines already know the site by. */
export const DEFAULT_SITE_URL = `https://www.${BRAND.domain}`;

/**
 * The public address of the site, used for canonical links, sitemaps and structured data.
 * NEXT_PUBLIC_SITE_URL wins, then Vercel's production domain, then https://www.urjobhub.com.
 * https://urjobhub.com (no www) is skipped too, so a leftover .env line can't split the site across two addresses.
 * A *.vercel.app address is never used, so an old Vercel copy of the site can't claim to be the real one.
 */
export function siteUrl(env: Record<string, string | undefined> = process.env): string {
  const vercel = env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : "";
  const pick = [env.NEXT_PUBLIC_SITE_URL, vercel].map((u) => (u || "").trim().replace(/\/+$/, "")).find((u) => /^https?:\/\/[^/]+$/.test(u) && !/\.vercel\.app$/i.test(u) && new URL(u).host !== BRAND.domain);
  return pick || DEFAULT_SITE_URL;
}
export const SITE_URL = siteUrl();
export const abs = (path: string) => SITE_URL + (path.startsWith("/") ? path : `/${path}`);

export const SITE_DESCRIPTION =
  "Search open jobs worldwide: remote, hybrid and onsite roles at companies hiring now, updated weekly. Apply directly with the employer. Free resume builder and interview questions.";

/** The site's AdSense publisher id. NEXT_PUBLIC_ADSENSE_CLIENT overrides it. */
const DEFAULT_ADSENSE = "ca-pub-8540238221594550";
/** Google Tag Manager container. NEXT_PUBLIC_GTM_ID overrides it ("off" turns GTM off). */
const DEFAULT_GTM = "GTM-W8DZ2ZTW";
const gtm = (process.env.NEXT_PUBLIC_GTM_ID || DEFAULT_GTM).trim();
export const GTM_ID = /^GTM-[A-Z0-9]+$/.test(gtm) ? gtm : "";

/** Accepts "ca-pub-123", "pub-123" or "123" and returns "ca-pub-123" (or "" when not set). */
export function adsenseClient(raw = process.env.NEXT_PUBLIC_ADSENSE_CLIENT || DEFAULT_ADSENSE): string {
  const digits = (raw || "").trim().replace(/^ca-/, "").replace(/^pub-/, "");
  return /^\d{10,20}$/.test(digits) ? `ca-pub-${digits}` : "";
}
export const ADSENSE_CLIENT = adsenseClient();

/** Ad unit ids from AdSense (Ads > By ad unit). A placement stays empty until its id is set. */
export const AD_SLOTS = {
  /** Under job lists: home page and browse pages. */
  feed: process.env.NEXT_PUBLIC_ADSENSE_SLOT_FEED || "",
  /** Inside content: below a job's details and on skill pages. */
  article: process.env.NEXT_PUBLIC_ADSENSE_SLOT_ARTICLE || "",
  /** Job page sidebar, below the resume card (well away from the Apply button). */
  side: process.env.NEXT_PUBLIC_ADSENSE_SLOT_SIDE || "",
};

export const SITE_NAME = BRAND.name;
