// One helper for every page's search and share tags, so no page misses a canonical link, keywords or share title.
import type { Metadata } from "next";
import { BRAND } from "./brand";

/** Words every page is about. Google ignores the keywords tag, but Bing and smaller engines still read it. */
export const SITE_KEYWORDS = ["jobs", "job search", "remote jobs", "jobs worldwide", "job openings", "careers", "hiring", "trending skills", "free resume builder", BRAND.name];

/** A meta description of at most `max` characters, cut at a word with "…" so it never ends mid-word. */
export function snippet(text: string, max = 158): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const at = cut.lastIndexOf(" ");
  return (at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[\s,;:.–-]+$/, "") + "…";
}

/** "December 2026": shows a page is current, which helps people pick it in search results. */
export function monthYear(d = new Date()): string {
  return d.toLocaleString("en", { month: "long", year: "numeric", timeZone: "UTC" });
}

/** "1,234 openings" or "1 opening". */
export const openings = (n: number) => `${n.toLocaleString("en")} ${n === 1 ? "opening" : "openings"}`;

type PageMeta = {
  /** Page title; the layout adds " · UrJobHub" in the browser tab. */
  title: string;
  description: string;
  /** Path of the page's one true address, e.g. "/jobs". */
  path: string;
  keywords?: string[];
  /** "article" for a single job, "website" for everything else. */
  type?: "website" | "article";
  /** Keep the page readable but out of search results (closed jobs). */
  noindex?: boolean;
  /** The page has its own opengraph-image file (job pages), so the site picture is left out. */
  ownImage?: boolean;
};

/**
 * Title, description, keywords, canonical link, Open Graph (Facebook, LinkedIn, WhatsApp) and X/Twitter card for a page.
 * Next.js replaces the layout's openGraph as a whole when a page sets its own, so the site name, locale and picture go in each time.
 */
export function pageMeta({ title, description, path, keywords = [], type = "website", noindex, ownImage }: PageMeta): Metadata {
  const desc = snippet(description);
  const share = `${title} · ${BRAND.name}`;
  // The site's share picture (app/opengraph-image.tsx); a page's own picture file wins only when this is left out.
  const pic = ownImage ? {} : { images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: `${BRAND.name}: find jobs worldwide, remote and onsite` }] };
  return {
    title,
    description: desc,
    keywords: [...new Set([...keywords, ...SITE_KEYWORDS])],
    alternates: { canonical: path },
    openGraph: { type, siteName: BRAND.name, locale: "en_US", title: share, description: desc, url: path, ...pic },
    twitter: { card: "summary_large_image", title: share, description: desc, ...pic },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}
