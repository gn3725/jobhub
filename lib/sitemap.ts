// Sitemap pieces: one index at /sitemap.xml pointing at /sitemaps/pages.xml, /sitemaps/landing.xml and /sitemaps/jobs-N.xml.
import stats from "@/data/skill-stats.json";
import { skillSlug, trends, type SkillStats } from "./skills";
import { getOverview, SITEMAP_PER_FILE, sitemapJobCount, sitemapJobs } from "./store";
import { countryCounts, roleCounts } from "./browse";
import { abs } from "./site";
import { countryPath, rolePath } from "./seo";
import { indexablePages, landingIndex } from "./landing";
import { remoteIndex, remoteIndexable, remotePath } from "./remote";
import { levelIndex, levelIndexable } from "./levelpages";
import { levelPath } from "./level";
import { INTERVIEW_BASE, INTERVIEW_COUNTRIES_PATH, INTERVIEW_ROLES, interviewPath } from "./interview";

/** Jobs per sitemap file (the limit is 50,000; smaller files are quicker to build and fetch). */
export const JOBS_PER_FILE = SITEMAP_PER_FILE;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
type Entry = { loc: string; lastmod?: string; changefreq?: string; priority?: number };

export function urlset(entries: Entry[]): string {
  const rows = entries.map(
    (e) =>
      `<url><loc>${esc(e.loc)}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ""}${e.changefreq ? `<changefreq>${e.changefreq}</changefreq>` : ""}${e.priority != null ? `<priority>${e.priority.toFixed(1)}</priority>` : ""}</url>`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join("\n")}\n</urlset>\n`;
}

/**
 * When the jobs last changed (the last crawl). Sitemaps say this instead of "now": a date that changes on every
 * request tells search engines nothing, and Google stops trusting a site's lastmod when it is always new.
 */
async function lastCrawl(): Promise<string> {
  const o = await getOverview().catch(() => null);
  return o?.updatedAt ?? new Date().toISOString();
}

export async function sitemapIndex(): Promise<string> {
  const [count, now] = await Promise.all([sitemapJobCount(true), lastCrawl()]);
  const files = Math.max(1, Math.ceil(count / JOBS_PER_FILE));
  const locs = [abs("/sitemaps/pages.xml"), abs("/sitemaps/landing.xml"), ...Array.from({ length: files }, (_, i) => abs(`/sitemaps/jobs-${i}.xml`))];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${locs.map((l) => `<sitemap><loc>${esc(l)}</loc><lastmod>${now}</lastmod></sitemap>`).join("\n")}\n</sitemapindex>\n`;
}

export async function pagesSitemap(): Promise<string> {
  const today = (await lastCrawl()).slice(0, 10);
  const [roles, countries] = await Promise.all([roleCounts(), countryCounts()]);
  const skills = trends(stats as unknown as SkillStats).rows;
  return urlset([
    { loc: abs("/"), lastmod: today, changefreq: "weekly", priority: 1 },
    { loc: abs("/jobs"), lastmod: today, changefreq: "weekly", priority: 0.9 },
    { loc: abs("/remote-jobs"), lastmod: today, changefreq: "weekly", priority: 0.9 },
    ...roles.map((r) => ({ loc: abs(rolePath(r.name)), lastmod: today, changefreq: "weekly", priority: 0.8 })),
    ...countries.map((c) => ({ loc: abs(countryPath(c.name)), lastmod: today, changefreq: "weekly", priority: 0.8 })),
    { loc: abs("/skills"), lastmod: today, changefreq: "weekly", priority: 0.7 },
    ...skills.map((s) => ({ loc: abs(`/skills/${skillSlug(s.name)}`), changefreq: "weekly", priority: 0.6 })),
    { loc: abs("/resume"), changefreq: "monthly", priority: 0.7 },
    { loc: abs(INTERVIEW_BASE), changefreq: "monthly", priority: 0.7 },
    { loc: abs(INTERVIEW_COUNTRIES_PATH), changefreq: "monthly", priority: 0.6 },
    ...INTERVIEW_ROLES.map((r) => ({ loc: abs(interviewPath(r)), changefreq: "monthly", priority: 0.6 })),
    { loc: abs("/contact"), changefreq: "yearly", priority: 0.3 },
    { loc: abs("/privacy"), changefreq: "yearly", priority: 0.2 },
    { loc: abs("/terms"), changefreq: "yearly", priority: 0.2 },
  ]);
}

/** City pages and field or skill pages per country and city, only those with enough jobs to be worth a visit. */
export async function landingSitemap(): Promise<string> {
  const today = (await lastCrawl()).slice(0, 10);
  const [ix, remote, levels] = await Promise.all([landingIndex(), remoteIndex(), levelIndex()]);
  const pages = [
    ...levelIndexable(levels).map((p) => ({ path: levelPath(p), count: p.count })),
    ...remoteIndexable(remote).map((p) => ({ path: remotePath(p), count: p.count })),
    ...indexablePages(ix),
  ];
  return urlset(pages.map((p) => ({ loc: abs(p.path), lastmod: today, changefreq: "weekly", priority: p.count >= 50 ? 0.7 : 0.6 })));
}

export async function jobsSitemap(n: number): Promise<string> {
  const jobs = await sitemapJobs(n * JOBS_PER_FILE, JOBS_PER_FILE);
  return urlset(jobs.map((j) => ({ loc: abs(`/jobs/${encodeURIComponent(j.id)}`), lastmod: j.lastmod })));
}
