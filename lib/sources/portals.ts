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
interface Himalayas { guid?: string; title: string; companyName: string; excerpt?: string; description?: string; employmentType?: string; locationRestrictions?: string[]; categories?: string[]; pubDate: number | string; applicationLink: string; minSalary?: number | null; maxSalary?: number | null; currency?: string }
export function mapHimalayas(h: Himalayas): Job {
  noteBoards(h.description, h.applicationLink);
  const text = htmlToText(h.description || h.excerpt || "");
  const where = h.locationRestrictions?.length ? h.locationRestrictions.slice(0, 2).join(", ") : "Worldwide";
  return withDetails({
    id: `himalayas-${(h.guid || h.applicationLink).replace(/[^a-z0-9]+/gi, "-").slice(-60)}`, title: h.title.trim(), company: h.companyName.trim(), city: "Remote",
    country: where, mode: "Remote", role: classifyRole(h.title, (h.categories || []).join(" ")), type: h.employmentType || "Full Time",
    pay: money(h.minSalary, h.maxSalary, h.currency || "USD"), postedAt: iso(h.pubDate), source: "Himalayas", url: h.applicationLink,
    skills: extractSkills(text, h.categories), summary: summarize(text),
  }, h.description);
}
export async function fetchHimalayas(pages = 3): Promise<Job[]> {
  const out: Job[] = [];
  for (let p = 0; p < pages; p++) {
    const data = await getJSON<{ jobs: Himalayas[] }>(`https://himalayas.app/jobs/api?limit=20&offset=${p * 20}`);
    out.push(...data.jobs.filter((h) => h.applicationLink?.startsWith("https://")).map(mapHimalayas));
    if (data.jobs.length < 20) break;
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
  const res = await fetch("https://weworkremotely.com/remote-jobs.rss", { headers: { "User-Agent": "JobhubBot/0.1 (+https://jobhub-rho-eight.vercel.app)" } });
  if (!res.ok) throw new Error(`${res.status} for We Work Remotely RSS`);
  return parseRss(await res.text()).map(mapWWR).filter((j): j is Job => !!j);
}
