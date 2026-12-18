// RSS feeds of new jobs for any listing: /rss.xml?role=Engineering&country=India, /rss.xml?mode=Remote&skill=Python.
// Feed readers, job channels and bots can follow a search and pick up new openings each week without visiting.
import type { LiteJob } from "./lite";
import type { Filters } from "./store";
import { abs } from "./site";
import { where } from "./format";
import { BRAND } from "./brand";

/** The filters a feed accepts, in a fixed order so one search has one address. */
export const FEED_KEYS = ["q", "mode", "role", "skill", "country", "place"] as const;
export type FeedFilters = Partial<Record<(typeof FEED_KEYS)[number], string>>;
/** Jobs per feed: enough for a week's news, small enough to fetch quickly. */
export const FEED_SIZE = 50;

const clean = (v: string | null | undefined) => (v ?? "").trim().slice(0, 100);
const real = (v: string | undefined) => !!v && v !== "All";

/** The feed's address for a listing's filters. */
export function feedPath(f: FeedFilters): string {
  const p = new URLSearchParams();
  for (const k of FEED_KEYS) if (real(f[k])) p.set(k, f[k]!);
  const s = p.toString();
  return `/rss.xml${s ? `?${s}` : ""}`;
}

/** Read a feed address's filters (unknown keys and "All" are dropped). */
export function parseFeed(p: URLSearchParams): FeedFilters {
  const out: FeedFilters = {};
  for (const k of FEED_KEYS) {
    const v = clean(p.get(k));
    if (real(v)) out[k] = v;
  }
  return out;
}

export const feedSearch = (f: FeedFilters): Filters => ({ ...f, sort: "new", limit: FEED_SIZE });

/** "Remote Python jobs in India", "Engineering jobs", "Jobs matching “nurse”" */
export function feedTitle(f: FeedFilters): string {
  const what = [f.mode === "Remote" ? "Remote" : f.mode && f.mode !== "Remote" ? f.mode : "", f.skill ?? f.role ?? ""].filter(Boolean).join(" ");
  const place = [f.place, f.country].filter(Boolean).join(", ");
  const base = `${what ? `${what} jobs` : "Jobs"}${place ? ` in ${place}` : ""}`;
  return f.q ? `${base} matching “${f.q}”` : base;
}

/** The title inside a sentence: "remote Python jobs", "jobs in India", "Engineering jobs". */
export const feedPhrase = (f: FeedFilters) => feedTitle(f).replace(/^(Remote|Jobs|Hybrid|Onsite)\b/, (w) => w.toLowerCase());

/** The page a feed belongs to: the search board with the same filters. */
export function feedBoard(f: FeedFilters): string {
  const p = new URLSearchParams();
  const q = [f.skill, f.q].filter(Boolean).join(" ");
  if (q) p.set("q", q);
  for (const k of ["mode", "role", "country", "place"] as const) if (real(f[k])) p.set(k, f[k]!);
  return abs(`/?${p}`);
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** One job as a feed entry: what, where, how, pay. Built from the job only (never the site it was found on). */
export function feedItem(j: LiteJob): string {
  const url = abs(`/jobs/${encodeURIComponent(j.id)}`);
  const place = where(j);
  const facts = [j.company, place, place.startsWith("Remote") ? "" : j.mode, j.type, j.pay ?? "", j.skills.slice(0, 6).join(", ")].filter(Boolean).join(" · ");
  return [
    "<item>",
    `<title>${esc(`${j.title} at ${j.company}`)}</title>`,
    `<link>${esc(url)}</link>`,
    `<guid isPermaLink="true">${esc(url)}</guid>`,
    `<pubDate>${new Date(j.postedAt).toUTCString()}</pubDate>`,
    `<category>${esc(j.role)}</category>`,
    `<description>${esc(facts)}</description>`,
    "</item>",
  ].join("");
}

export function rssXml(f: FeedFilters, jobs: LiteJob[], now = new Date()): string {
  const title = `${feedTitle(f)} · ${BRAND.name}`;
  const self = abs(feedPath(f));
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>`,
    `<title>${esc(title)}</title>`,
    `<link>${esc(feedBoard(f))}</link>`,
    `<atom:link href="${esc(self)}" rel="self" type="application/rss+xml"/>`,
    `<description>${esc(`New openings for ${feedTitle(f).charAt(0).toLowerCase() + feedTitle(f).slice(1)}, updated every week. Apply directly with the employer.`)}</description>`,
    `<language>en</language>`,
    `<ttl>720</ttl>`,
    `<lastBuildDate>${now.toUTCString()}</lastBuildDate>`,
    ...jobs.map(feedItem),
    `</channel></rss>`,
    "",
  ].join("\n");
}
