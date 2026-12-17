// Job portals that publish free public feeds. Every job links back to the portal's own page,
// and the portal is named as the source, as their terms ask.
import type { Job } from "../types";
import { classifyRole, decodeEntities, detectMode, extractSkills, htmlToText, splitLocation, summarize } from "../normalize";
import { withDetails } from "../details";
import { getJSON } from "./http";
import { noteBoards } from "./discover";

const money = (min?: number | null, max?: number | null, cur = "USD") =>
  min && max ? `${cur} ${Math.round(min).toLocaleString("en")}–${Math.round(max).toLocaleString("en")}` : null;
const iso = (v: string | number | undefined) => {
  const t = typeof v === "number" ? (v < 1e12 ? v * 1000 : v) : Date.parse(v || "");
  return new Date(Number.isFinite(t) ? t : Date.now()).toISOString();
};

/* RemoteOK: https://remoteok.com/api (first element is a legal notice). Terms: link back and credit Remote OK. */
interface RemoteOK { id: string; slug?: string; position: string; company: string; location?: string; tags?: string[]; date: string; url: string; salary_min?: number; salary_max?: number; description?: string }
export function mapRemoteOK(r: RemoteOK & { apply_url?: string }): Job {
  noteBoards(r.description, r.apply_url);
  const text = htmlToText(r.description || "");
  const { country } = splitLocation(r.location, "Remote");
  return withDetails({
    id: `remoteok-${r.id}`, title: decodeEntities(r.position).trim(), company: decodeEntities(r.company).trim(), city: "Remote",
    country: country === "—" ? "Worldwide" : country, mode: "Remote", role: classifyRole(r.position, (r.tags || []).join(" ")), type: "Full Time",
    pay: money(r.salary_min, r.salary_max), postedAt: iso(r.date), source: "Remote OK", url: r.url,
    skills: extractSkills(text, r.tags), summary: summarize(text),
  }, r.description);
}
export async function fetchRemoteOK(): Promise<Job[]> {
  const data = await getJSON<(RemoteOK | { legal: string })[]>("https://remoteok.com/api");
  return data.filter((x): x is RemoteOK => "position" in x && !!x.url).map(mapRemoteOK);
}

/* Jobicy: https://jobicy.com/jobs-rss-feed (JSON API v2). */
interface Jobicy { id: number; url: string; jobTitle: string; companyName: string; jobIndustry?: string[]; jobType?: string[]; jobGeo?: string; jobExcerpt?: string; jobDescription?: string; pubDate: string; annualSalaryMin?: number; annualSalaryMax?: number; salaryCurrency?: string }
export function mapJobicy(j: Jobicy): Job {
  noteBoards(j.jobDescription, j.url);
  const text = htmlToText(j.jobDescription || j.jobExcerpt || "");
  const geo = decodeEntities(j.jobGeo || "Anywhere");
  return withDetails({
    id: `jobicy-${j.id}`, title: decodeEntities(j.jobTitle).trim(), company: decodeEntities(j.companyName).trim(), city: "Remote",
    country: /anywhere/i.test(geo) ? "Worldwide" : geo, mode: "Remote", role: classifyRole(j.jobTitle, (j.jobIndustry || []).join(" ")),
    type: (j.jobType?.[0] || "Full Time").replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    pay: money(j.annualSalaryMin, j.annualSalaryMax, j.salaryCurrency || "USD"), postedAt: iso(j.pubDate), source: "Jobicy", url: j.url,
    skills: extractSkills(text), summary: summarize(text),
  }, j.jobDescription);
}
export async function fetchJobicy(count = 100): Promise<Job[]> {
  const data = await getJSON<{ jobs: Jobicy[] }>(`https://jobicy.com/api/v2/remote-jobs?count=${count}`);
  return data.jobs.map(mapJobicy);
}

/* Himalayas: https://himalayas.app/jobs/api (public, paged). */
interface Himalayas { guid?: string; title: string; companyName: string; excerpt?: string; description?: string; employmentType?: string; locationRestrictions?: string[]; categories?: string[] | null; pubDate: number | string; applicationLink: string; minSalary?: number | null; maxSalary?: number | null; currency?: string }
export function mapHimalayas(h: Himalayas): Job {
  noteBoards(h.description, h.applicationLink);
  const text = htmlToText(h.description || h.excerpt || "");
  const where = h.locationRestrictions?.length ? h.locationRestrictions.slice(0, 2).join(", ") : "Worldwide";
  return withDetails({
    id: `himalayas-${(h.guid || h.applicationLink).replace(/[^a-z0-9]+/gi, "-").slice(-60)}`, title: h.title.trim(), company: h.companyName.trim(), city: "Remote",
    country: where, mode: "Remote", role: classifyRole(h.title, (h.categories || []).join(" ")), type: h.employmentType || "Full Time",
    pay: money(h.minSalary, h.maxSalary, h.currency || "USD"), postedAt: iso(h.pubDate), source: "Himalayas", url: h.applicationLink,
    skills: extractSkills(text, h.categories ?? []), summary: summarize(text),
  }, h.description);
}
export async function fetchHimalayas(pages = 3): Promise<Job[]> {
  const out: Job[] = [];
  for (let p = 0; p < pages; p++) {
    let data: { jobs: Himalayas[] };
    try {
      data = await getJSON<{ jobs: Himalayas[] }>(`https://himalayas.app/jobs/api?limit=20&offset=${p * 20}`);
    } catch (e) {
      // Keep the pages already read if a later one is refused (the API limits how fast it is read).
      if (p === 0) throw e;
      break;
    }
    out.push(...data.jobs.filter((h) => h.applicationLink?.startsWith("https://")).map(mapHimalayas));
    if (data.jobs.length < 20) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  return out;
}

/* We Work Remotely: public RSS feed https://weworkremotely.com/remote-jobs.rss. Titles look like "Company: Job title". */
export function parseRss(xml: string): Record<string, string>[] {
  const pick = (block: string, tag: string) => decodeEntities(block.match(new RegExp(`<${tag}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${tag}>`, "i"))?.[1]?.trim() ?? "");
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].map((m) => ({ title: pick(m[1], "title"), link: pick(m[1], "link"), pubDate: pick(m[1], "pubDate"), region: pick(m[1], "region"), category: pick(m[1], "category"), description: pick(m[1], "description"), type: pick(m[1], "type") }));
}
export function mapWWR(i: Record<string, string>): Job | null {
  noteBoards(i.description);
  if (!i.link.startsWith("https://")) return null;
  const [company, ...rest] = i.title.split(": ");
  const title = rest.join(": ") || i.title;
  const text = htmlToText(i.description);
  return withDetails({
    id: `wwr-${i.link.split("/").pop()}`, title: title.trim(), company: rest.length ? company.trim() : "—", city: "Remote",
    country: i.region && !/anywhere/i.test(i.region) ? i.region : "Worldwide", mode: detectMode("remote"), role: classifyRole(title, i.category),
    type: i.type || "Full Time", pay: null, postedAt: iso(i.pubDate), source: "We Work Remotely", url: i.link,
    skills: extractSkills(text), summary: summarize(text),
  }, i.description);
}
export async function fetchWWR(): Promise<Job[]> {
  const res = await fetch("https://weworkremotely.com/remote-jobs.rss", { headers: { "User-Agent": "UrJobHubBot/0.1 (+https://urjobhub.com)" } });
  if (!res.ok) throw new Error(`${res.status} for We Work Remotely RSS`);
  return parseRss(await res.text()).map(mapWWR).filter((j): j is Job => !!j);
}

/* The Muse: public API https://www.themuse.com/developers/api/v2 (500 requests/hour without a key). */
interface MuseJob { id: number; name: string; contents?: string; publication_date: string; locations?: { name: string }[]; levels?: { name: string }[]; categories?: { name: string }[]; company?: { name?: string }; refs?: { landing_page?: string } }
export function mapMuse(m: MuseJob): Job | null {
  const url = m.refs?.landing_page;
  if (!url?.startsWith("https://")) return null;
  const loc = m.locations?.[0]?.name || "";
  const text = htmlToText(m.contents || "");
  const mode = /flexible|remote/i.test(loc) ? "Remote" : detectMode(m.name, loc);
  const { city, country, region } = splitLocation(loc.replace(/flexible \/ remote/i, "Remote"), mode);
  return withDetails({
    id: `muse-${m.id}`, title: m.name.trim(), company: m.company?.name?.trim() || "—", city, ...(region ? { region } : {}), country: country === "—" && mode === "Remote" ? "Worldwide" : country, mode,
    role: classifyRole(m.name, (m.categories || []).map((c) => c.name).join(" ")), type: /intern/i.test((m.levels || []).map((l) => l.name).join(" ")) ? "Internship" : "Full Time",
    pay: null, postedAt: iso(m.publication_date), source: "The Muse", url, skills: extractSkills(text), summary: summarize(text),
  }, m.contents);
}
export async function fetchMuse(pages = 40): Promise<Job[]> {
  const out: Job[] = [];
  for (let p = 0; p < pages; p++) {
    const d = await getJSON<{ results: MuseJob[]; page_count?: number }>(`https://www.themuse.com/api/public/jobs?page=${p}&descending=true`);
    out.push(...d.results.map(mapMuse).filter((j): j is Job => !!j));
    if (!d.results.length || (d.page_count ?? 0) <= p + 1) break;
  }
  return out;
}

/* DevITjobs UK and its sister boards: public XML job feeds at /job_feed.xml (tech jobs). Same format on every site. */
export interface DevITSite { host: string; source: string; country: string; prefix: string }
export const DEVIT_SITES: DevITSite[] = [
  { host: "devitjobs.uk", source: "DevITjobs UK", country: "United Kingdom", prefix: "devit" },
  { host: "germantechjobs.de", source: "GermanTechJobs", country: "Germany", prefix: "gtj" },
  { host: "swissdevjobs.ch", source: "SwissDevJobs", country: "Switzerland", prefix: "sdj" },
];
export function parseDevIT(xml: string, site: DevITSite = DEVIT_SITES[0]): Job[] {
  const tag = (b: string, t: string) => decodeEntities((b.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`, "i"))?.[1] ?? "").replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, "").trim());
  return [...xml.matchAll(/<job[\s>][\s\S]*?<\/job>/gi)].map(([b]) => {
    const url = tag(b, "link") || tag(b, "url");
    const title = tag(b, "title") || tag(b, "name");
    if (!url.startsWith("https://") || !title) return null;
    const raw = tag(b, "description");
    const text = htmlToText(raw);
    const loc = tag(b, "location");
    const mode = /remote/i.test(loc) ? (/hybrid/i.test(loc) ? "Hybrid" : "Remote") : detectMode(title, loc);
    const { city, region } = splitLocation([tag(b, "city"), tag(b, "region")].filter(Boolean).join(", "), mode);
    const [d, mo, y] = tag(b, "pubdate").split(".").map(Number);
    const posted = y ? new Date(Date.UTC(y, mo - 1, d)).toISOString() : new Date().toISOString();
    return withDetails({
      id: `${site.prefix}-${tag(b, "id").replace(/[^a-z0-9]+/gi, "-").slice(-40)}`, title, company: tag(b, "company") || tag(b, "company-name") || "—", city: mode === "Remote" ? "Remote" : city, ...(region ? { region } : {}),
      country: site.country, mode, role: classifyRole(title), type: tag(b, "jobtype") || tag(b, "job-type") || "Full Time", pay: tag(b, "salary") || null, postedAt: posted,
      source: site.source, url, skills: extractSkills(text), summary: summarize(text),
    }, raw);
  }).filter((j): j is Job => !!j);
}
export async function fetchDevIT(site: DevITSite = DEVIT_SITES[0]): Promise<Job[]> {
  const res = await fetch(`https://${site.host}/job_feed.xml`, { headers: { "User-Agent": "UrJobHubBot/0.1 (+https://urjobhub.com)" }, signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`${res.status} for ${site.source} feed`);
  const cutoff = Date.now() - 60 * 86400000; // the feed also carries old postings
  return parseDevIT(await res.text(), site).filter((j) => Date.parse(j.postedAt) >= cutoff);
}

/* IndianAPI Jobs (https://jobs.indianapi.in/jobs): Indian jobs, key in the INDIANAPI_KEY secret.
   The free plan allows only 10 calls a month, so each call is budgeted with indianApiDue(). */
interface IndianJob {
  id: number | string; title?: string; job_title?: string; company?: string; location?: string; job_type?: string; experience?: string;
  job_description?: string; role_and_responsibility?: string; education_and_skills?: string; about_company?: string; apply_link?: string; posted_date?: string; salary?: string;
}
export function mapIndianApi(m: IndianJob): Job | null {
  const url = m.apply_link?.trim();
  const title = (m.title || m.job_title || "").trim();
  if (!url?.startsWith("https://") || !title) return null;
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const block = (h: string, s?: string) => (s?.trim() ? `<h3>${h}</h3>` + (/<[a-z]/i.test(s) ? s : s.split(/\n+/).map((l) => `<li>${esc(l.replace(/^[•\-*]\s*/, ""))}</li>`).join("")) : "");
  const raw = [m.job_description?.trim() ? `<p>${m.job_description}</p>` : "", block("Responsibilities", m.role_and_responsibility), block("Requirements", m.education_and_skills)].join("");
  const text = htmlToText(raw);
  const loc = m.location?.trim() || "India";
  const mode = /remote|work from home|wfh/i.test(loc) ? "Remote" : detectMode(title, loc);
  const { city, region } = splitLocation(loc, mode);
  return withDetails({
    id: `inapi-${String(m.id).replace(/[^a-z0-9]+/gi, "-")}`, title, company: m.company?.trim() || "—", city: mode === "Remote" ? "Remote" : city, ...(region ? { region } : {}),
    country: "India", mode, role: classifyRole(title, m.job_title), type: /intern/i.test(`${m.job_type} ${title}`) ? "Internship" : m.job_type?.trim() || "Full Time",
    pay: m.salary?.trim() || null, postedAt: iso(m.posted_date), source: "IndianAPI", url, skills: extractSkills(text), summary: summarize(text),
  }, raw);
}
export interface ApiUsage { month: string; calls: number; last?: string }
/** True when a call fits the budget: under `perMonth` calls this month and at least `gapDays` since the last one. */
export function indianApiDue(u: ApiUsage | null, now: string, perMonth = 8, gapDays = 3): boolean {
  if (!u || u.month !== now.slice(0, 7)) return true;
  if (u.calls >= perMonth) return false;
  return !u.last || Date.parse(now) - Date.parse(u.last) >= gapDays * 86400000 - 3600000;
}
export function countCall(u: ApiUsage | null, now: string): ApiUsage {
  const month = now.slice(0, 7);
  return { month, calls: (u?.month === month ? u.calls : 0) + 1, last: now };
}
export async function fetchIndianApi(key: string, limit = 100): Promise<Job[]> {
  const res = await fetch(`https://jobs.indianapi.in/jobs?limit=${limit}`, { headers: { "X-Api-Key": key, "User-Agent": "JobhubBot/0.1 (+https://jobhub-rho-eight.vercel.app)" }, signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`${res.status} for IndianAPI jobs`);
  const d = (await res.json()) as IndianJob[] | { jobs?: IndianJob[]; data?: IndianJob[] };
  const list = Array.isArray(d) ? d : d.jobs ?? d.data ?? [];
  return list.map(mapIndianApi).filter((j): j is Job => !!j);
}
