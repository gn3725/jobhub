// Company career sites: we read the job pages a site already publishes for search engines.
// 1. robots.txt: obey Disallow and Crawl-delay for our bot (or *), and find the sitemap.
// 2. sitemap: collect job page URLs matching the site's job-page pattern (newest first, capped).
// 3. each job page: read its schema.org JobPosting (JSON-LD), the same data Google for Jobs uses.
// Pages without JobPosting data are skipped; we never scrape page layout.
import { gunzipSync } from "node:zlib";
import type { Job } from "../types";
import { classifyRole, extractSkills, htmlToText, summarize } from "../normalize";
import { withDetails } from "../details";
import { BOT_NAME, parseRobots } from "../robots";
import { BRAND } from "../brand";
import { tidyCountry } from "../countries";
import { resolvePlace } from "../places";
import { noteBoards } from "./discover";

export interface CareerSite {
  company: string;
  /** Site origin, e.g. "https://careers.wipro.com" */
  origin: string;
  /** Regex (as a string) a job page URL must match. Defaults to common job-page shapes. */
  jobUrlPattern?: string;
  /** Optional sitemap URL; otherwise taken from robots.txt, then /sitemap.xml */
  sitemap?: string;
  /** Most job pages to read per run (default 60) */
  maxJobs?: number;
}

/** URLs that usually are single job pages: /job/…, /jobs/123, jobdetails?id=, /position/…, /requisition… */
export const DEFAULT_JOB_URL = "(/jobs?/[^?#]*[\\w-]{3,}|jobdetails|showjob|/positions?/|/openings?/|/requisitions?/|/vacanc(y|ies)/[^?#]+|/careers?/[^?#]*\\d{4,})";
/** Stop reading one site after this long, so one slow site can't hold up the daily update. */
const SITE_BUDGET_MS = 6 * 60 * 1000;

const UA = `${BOT_NAME}/0.1 (+https://${BRAND.domain}; lists openings and links back to the original posting)`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One page, as our named bot. */
export async function get(url: string): Promise<{ status: number; body: string }> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "text/html,application/xml,text/xml,*/*" }, signal: ctrl.signal, redirect: "follow" });
    const buf = Buffer.from(await res.arrayBuffer());
    const gz = buf[0] === 0x1f && buf[1] === 0x8b;
    return { status: res.status, body: (gz ? gunzipSync(buf) : buf).toString("utf8") };
  } finally {
    clearTimeout(t);
  }
}

/** <loc> entries with their <lastmod>, from a sitemap or sitemap index. */
export function parseSitemap(xml: string): { loc: string; lastmod: string; isIndex: boolean }[] {
  const isIndex = /<sitemapindex[\s>]/i.test(xml);
  const out: { loc: string; lastmod: string; isIndex: boolean }[] = [];
  for (const m of xml.matchAll(/<(url|sitemap)>([\s\S]*?)<\/\1>/gi)) {
    const loc = m[2].match(/<loc>\s*(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?\s*<\/loc>/i)?.[1]?.trim();
    const lastmod = m[2].match(/<lastmod>\s*([^<]+?)\s*<\/lastmod>/i)?.[1] ?? "";
    if (loc) out.push({ loc: loc.replace(/&amp;/g, "&"), lastmod, isIndex });
  }
  return out;
}

type Ld = Record<string, unknown>;

/**
 * schema.org JobPosting written as microdata (itemtype/itemprop attributes), as SAP SuccessFactors
 * and other career sites do. Returned in the same shape as JSON-LD.
 */
export function findMicrodataJobPosting(html: string): Ld | null {
  const start = html.search(/itemtype=["']https?:\/\/schema\.org\/JobPosting["']/i);
  if (start < 0) return null;
  const scope = html.slice(start, start + 300000);
  const prop = (name: string): string => {
    const re = new RegExp(`<([a-z0-9]+)[^>]*\\bitemprop=["']${name}["'][^>]*>`, "i");
    const m = scope.match(re);
    if (!m) return "";
    const content = m[0].match(/\bcontent=["']([^"']*)["']/i)?.[1] ?? m[0].match(/\bdatetime=["']([^"']*)["']/i)?.[1];
    if (content !== undefined) return decodeEntitiesLite(content);
    if (/^(meta|link)$/i.test(m[1])) return "";
    const after = scope.slice((m.index ?? 0) + m[0].length);
    const end = after.search(new RegExp(`</${m[1]}>`, "i"));
    return name === "description" ? after.slice(0, end < 0 ? 20000 : Math.min(end, 20000)) : htmlToText(after.slice(0, end < 0 ? 500 : Math.min(end, 2000)));
  };
  // Everything inside each element with this name, nested tags included (SmartRecruiters has one block per section).
  const blocks = (name: string): string => {
    const out: string[] = [];
    for (const m of scope.matchAll(new RegExp(`<([a-z0-9]+)[^>]*\\bitemprop=["']${name}["'][^>]*>`, "gi"))) {
      if (/^(meta|link)$/i.test(m[1])) continue;
      const from = m.index + m[0].length;
      const tag = new RegExp(`<(/?)${m[1]}\\b[^>]*>`, "gi");
      tag.lastIndex = from;
      let depth = 1, end = Math.min(scope.length, from + 20000);
      for (let t; depth && (t = tag.exec(scope)); ) {
        depth += t[1] ? -1 : 1;
        if (!depth) end = Math.min(end, t.index);
      }
      out.push(scope.slice(from, end));
    }
    return out.join("\n");
  };
  const title = prop("title");
  if (!title) return null;
  return {
    "@type": "JobPosting",
    title,
    datePosted: prop("datePosted"),
    employmentType: prop("employmentType"),
    description: blocks("description") || prop("description"),
    responsibilities: blocks("responsibilities"),
    qualifications: blocks("qualifications"),
    jobBenefits: blocks("incentives") || blocks("jobBenefits"),
    jobLocationType: prop("jobLocationType"),
    jobLocation: { address: { addressLocality: prop("addressLocality"), addressRegion: prop("addressRegion"), addressCountry: prop("addressCountry") } },
  };
}
const decodeEntitiesLite = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

/** Find the first schema.org JobPosting in a page: JSON-LD first, then microdata. */
export function findJobPosting(html: string): Ld | null {
  return findJsonLdJobPosting(html) ?? findMicrodataJobPosting(html);
}

function findJsonLdJobPosting(html: string): Ld | null {
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data: unknown;
    try {
      data = JSON.parse(m[1].trim());
    } catch {
      continue;
    }
    const stack: unknown[] = [data];
    while (stack.length) {
      const x = stack.pop();
      if (Array.isArray(x)) stack.push(...x);
      else if (x && typeof x === "object") {
        const o = x as Ld;
        const t = o["@type"];
        if (t === "JobPosting" || (Array.isArray(t) && t.includes("JobPosting"))) return o;
        if (o["@graph"]) stack.push(o["@graph"]);
      }
    }
  }
  return null;
}

const str = (v: unknown): string => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
const first = <T>(v: T | T[] | undefined): T | undefined => (Array.isArray(v) ? v[0] : v);

export function mapJobPosting(p: Ld, url: string, company: string): Job | null {
  const title = htmlToText(str(p.title)).trim();
  if (!title) return null;
  const loc = first(p.jobLocation as Ld | Ld[] | undefined);
  const addr = (loc?.address ?? {}) as Ld;
  const remote = str(p.jobLocationType).toUpperCase() === "TELECOMMUTE";
  const countryRaw = addr.addressCountry;
  const countryText = tidyCountry(typeof countryRaw === "object" && countryRaw ? str((countryRaw as Ld).name) : str(countryRaw));
  const place = resolvePlace([str(addr.addressLocality), str(addr.addressRegion), countryText].filter(Boolean).join(", "), remote ? "Remote" : "Onsite");
  const country = place.country === "—" ? "" : place.country;
  const city = place.city === "—" || place.city === country ? "" : place.city;
  const hybrid = /hybrid/i.test(title + " " + str(p.description).slice(0, 2000));
  // Some pages split the text into named parts; give each its heading back, so the key points land under the right one.
  const part = (h: string, v: unknown) => (str(v) ? `<h3>${h}</h3>\n${str(v)}` : "");
  const raw = [str(p.description), part("Responsibilities", p.responsibilities), part("Qualifications", p.qualifications), part("Benefits", p.jobBenefits)].filter(Boolean).join("\n");
  // The part about the work says more than a description that only introduces the company.
  const text = htmlToText(str(p.responsibilities) || str(p.description));
  const posted = Date.parse(str(p.datePosted));
  const salary = p.baseSalary as Ld | undefined;
  const sv = (salary?.value ?? {}) as Ld;
  const pay = sv.minValue && sv.maxValue ? `${str(salary?.currency)} ${Number(sv.minValue).toLocaleString("en")}–${Number(sv.maxValue).toLocaleString("en")}`.trim() : null;
  const id = url.replace(/^https?:\/\//, "").replace(/[^a-z0-9]+/gi, "-").slice(-80);
  return withDetails({
    id: `site-${id}`,
    title,
    company,
    city: remote ? "Remote" : city || country || "—",
    ...(place.region ? { region: place.region } : {}),
    country: country || (remote ? "Worldwide" : "—"),
    mode: remote ? "Remote" : hybrid ? "Hybrid" : "Onsite",
    role: classifyRole(title),
    type: str(first(p.employmentType as string | string[] | undefined)).replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) || "Full Time",
    pay,
    postedAt: new Date(Number.isFinite(posted) ? posted : Date.now()).toISOString(),
    source: `${company} careers`,
    url,
    skills: extractSkills(htmlToText(raw)),
    summary: summarize(text),
  }, raw);
}

export async function fetchCareerSite(site: CareerSite, log: (m: string) => void = () => {}): Promise<Job[]> {
  const origin = site.origin.replace(/\/$/, "");
  const robotsRes = await get(`${origin}/robots.txt`).catch(() => ({ status: 0, body: "" }));
  const robots = parseRobots(robotsRes.status === 200 ? robotsRes.body : "");
  const delay = Math.max(1000, Math.min(robots.crawlDelayMs ?? 1000, 10000));
  const allowedUrl = (u: string) => {
    try {
      const x = new URL(u);
      return x.origin === origin && robots.allowed(x.pathname + x.search);
    } catch {
      return false;
    }
  };

  // Collect job URLs from the sitemap(s).
  const started = Date.now();
  const overBudget = () => Date.now() - started > SITE_BUDGET_MS;
  const pattern = new RegExp(site.jobUrlPattern || DEFAULT_JOB_URL, "i");
  const queue = site.sitemap ? [site.sitemap] : robots.sitemaps.length ? robots.sitemaps.filter((s) => s.startsWith(origin)) : [`${origin}/sitemap.xml`];
  const jobs: { loc: string; lastmod: string }[] = [];
  let sitemapsRead = 0;
  while (queue.length && sitemapsRead < 15 && !overBudget()) {
    const sm = queue.shift()!;
    if (!allowedUrl(sm)) continue;
    sitemapsRead++;
    const r = await get(sm);
    if (r.status !== 200) continue;
    for (const e of parseSitemap(r.body)) {
      if (e.isIndex) (/job|career|position|vacanc|requisition/i.test(e.loc) ? queue.unshift(e.loc) : queue.push(e.loc));
      else if (pattern.test(e.loc) && allowedUrl(e.loc)) jobs.push(e);
    }
    await sleep(delay);
  }
  jobs.sort((a, b) => b.lastmod.localeCompare(a.lastmod));
  const pick = [...new Map(jobs.map((j) => [j.loc, j])).values()].slice(0, site.maxJobs ?? 60);
  log(`${site.company}: ${jobs.length} job pages in sitemap, reading ${pick.length}`);

  const out: Job[] = [];
  let misses = 0;
  for (const { loc } of pick) {
    if (overBudget()) {
      log(`${site.company}: time budget used, keeping ${out.length}`);
      break;
    }
    const r = await get(loc).catch(() => ({ status: 0, body: "" }));
    if (r.status === 403 || r.status === 429) {
      log(`${site.company}: site answered ${r.status}, stopping`);
      break;
    }
    const posting = r.status === 200 ? findJobPosting(r.body) : null;
    if (r.status === 200) noteBoards(r.body.slice(0, 200000));
    const job = posting && mapJobPosting(posting, loc, site.company);
    if (job) out.push(job);
    else if (++misses >= 5 && out.length === 0) {
      log(`${site.company}: job pages have no JobPosting data, skipping`);
      break;
    }
    await sleep(delay);
  }
  return out;
}
