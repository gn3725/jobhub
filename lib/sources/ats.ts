// Public job-board APIs that thousands of small and medium companies and agencies use.
// No keys needed; every job links to the company's own board.
import type { Job, WorkMode } from "../types";
import { classifyRole, detectMode, extractSkills, htmlToText, splitLocation, summarize } from "../normalize";
import { withDetails } from "../details";
import { tidyCountry } from "../countries";
import { getJSON, getText, politeFetch, UA } from "./http";
import { decodeEntities } from "../normalize";

const titleCase = (s: string) => s.replace(/[_-]+/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
const prettyName = (slug: string) => titleCase(slug.replace(/[^a-z0-9]+/gi, " ")).trim();

/* Ashby: https://developers.ashbyhq.com/docs/public-job-posting-api */
interface AshbyJob { id: string; title: string; location?: string; isRemote?: boolean; workplaceType?: string; publishedAt?: string; jobUrl: string; employmentType?: string; descriptionPlain?: string; descriptionHtml?: string; department?: string; address?: { postalAddress?: { addressLocality?: string; addressCountry?: string } } }
export function mapAshby(a: AshbyJob, board: string, company = prettyName(board)): Job {
  const wt = (a.workplaceType || "").toLowerCase();
  const mode: WorkMode = a.isRemote || wt === "remote" ? "Remote" : wt === "hybrid" ? "Hybrid" : detectMode(a.title, a.location);
  const pa = a.address?.postalAddress;
  const loc = pa?.addressLocality ? `${pa.addressLocality}, ${pa.addressCountry || ""}` : a.location;
  const { city, country, region } = splitLocation(loc, mode);
  const text = a.descriptionPlain || "";
  return withDetails({
    id: `ashby-${a.id}`, title: a.title.trim(), company, city, ...(region ? { region } : {}), country, mode, role: classifyRole(a.title, a.department), type: titleCase(a.employmentType || "Full Time"),
    pay: null, postedAt: new Date(a.publishedAt || Date.now()).toISOString(), source: `${company} careers (Ashby)`, url: a.jobUrl, skills: extractSkills(text), summary: summarize(text),
  }, a.descriptionHtml || a.descriptionPlain);
}
export async function fetchAshby(board: string, company?: string): Promise<Job[]> {
  const d = await getJSON<{ jobs: AshbyJob[]; organizationName?: string }>(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board)}`, 40000);
  return d.jobs.filter((j) => j.jobUrl?.startsWith("https://")).map((j) => mapAshby(j, board, company || d.organizationName || prettyName(board)));
}

/* Workable: public account widget API */
interface WorkableJob { title: string; shortcode: string; url?: string; shortlink?: string; city?: string; country?: string; telecommuting?: boolean; workplace_type?: string; published_on?: string; created_at?: string; employment_type?: string; department?: string; description?: string; requirements?: string; benefits?: string }
export function mapWorkable(w: WorkableJob, account: string, company = prettyName(account)): Job {
  const wt = (w.workplace_type || "").toLowerCase();
  const mode: WorkMode = w.telecommuting || wt === "remote" ? "Remote" : wt === "hybrid" ? "Hybrid" : "Onsite";
  const country = tidyCountry(w.country || "");
  const text = htmlToText(w.description || "");
  return withDetails({
    id: `workable-${account}-${w.shortcode}`, title: w.title.trim(), company, city: mode === "Remote" ? "Remote" : w.city || country || "—", country: country || (mode === "Remote" ? "Worldwide" : "—"),
    mode, role: classifyRole(w.title, w.department), type: w.employment_type || "Full Time", pay: null, postedAt: new Date(w.published_on || w.created_at || Date.now()).toISOString(),
    source: `${company} careers (Workable)`, url: w.url || w.shortlink || `https://apply.workable.com/${account}/j/${w.shortcode}/`, skills: extractSkills(text), summary: summarize(text),
  }, [w.description, w.requirements, w.benefits].filter(Boolean).join(""));
}
export async function fetchWorkable(account: string, company?: string): Promise<Job[]> {
  const d = await getJSON<{ name?: string; jobs: WorkableJob[] }>(`https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(account)}?details=true`, 40000);
  return d.jobs.map((j) => mapWorkable(j, account, company || d.name || prettyName(account)));
}

/* Recruitee: https://docs.recruitee.com/reference/offers (public careers site API) */
interface RecruiteeOffer { id: number; title: string; careers_url: string; city?: string; country?: string; country_code?: string; remote?: boolean; hybrid?: boolean; published_at?: string; created_at?: string; employment_type_code?: string; department?: string; description?: string; requirements?: string; company_name?: string }
export function mapRecruitee(r: RecruiteeOffer, sub: string, company = r.company_name || prettyName(sub)): Job {
  const mode: WorkMode = r.remote ? "Remote" : r.hybrid ? "Hybrid" : "Onsite";
  const country = tidyCountry(r.country || r.country_code || "");
  const text = htmlToText(r.description || "");
  return withDetails({
    id: `recruitee-${r.id}`, title: r.title.trim(), company, city: mode === "Remote" ? "Remote" : r.city || country || "—", country: country || (mode === "Remote" ? "Worldwide" : "—"),
    mode, role: classifyRole(r.title, r.department), type: titleCase(r.employment_type_code || "Full Time"), pay: null, postedAt: new Date(r.published_at || r.created_at || Date.now()).toISOString(),
    source: `${company} careers (Recruitee)`, url: r.careers_url, skills: extractSkills(text), summary: summarize(text),
  }, [r.description, r.requirements].filter(Boolean).join(""));
}
export async function fetchRecruitee(sub: string, company?: string): Promise<Job[]> {
  const d = await getJSON<{ offers: RecruiteeOffer[] }>(`https://${encodeURIComponent(sub)}.recruitee.com/api/offers/`);
  return d.offers.filter((o) => o.careers_url?.startsWith("https://")).map((o) => mapRecruitee(o, sub, company));
}

/* Personio (popular with European small firms and agencies): public XML feed at <company>.jobs.personio.de/xml */
const xmlTag = (block: string, tag: string) => decodeEntities((block.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`)) || [])[1]?.replace(/^<!\[CDATA\[|\]\]>$/g, "").trim() || "");
export function parsePersonio(xml: string, sub: string, company = prettyName(sub)): Job[] {
  return [...xml.matchAll(/<position>([\s\S]*?)<\/position>/g)].map(([, b]) => {
    const id = xmlTag(b, "id"), title = xmlTag(b, "name"), office = xmlTag(b, "office");
    const text = htmlToText([...b.matchAll(/<value>([\s\S]*?)<\/value>/g)].map((m) => m[1].replace(/^<!\[CDATA\[|\]\]>$/g, "")).join(" "));
    const mode = detectMode(title, office + " " + text.slice(0, 300));
    const { city, country, region } = splitLocation(office, mode);
    return withDetails({
      id: `personio-${sub}-${id}`, title, company, city, ...(region ? { region } : {}), country, mode, role: classifyRole(title, xmlTag(b, "department")), type: titleCase(xmlTag(b, "employmentType") || xmlTag(b, "schedule") || "Full Time"),
      pay: null, postedAt: new Date(xmlTag(b, "createdAt") || Date.now()).toISOString(), source: `${company} careers (Personio)`, url: `https://${sub}.jobs.personio.de/job/${id}`, skills: extractSkills(text), summary: summarize(text),
    } satisfies Job, [...b.matchAll(/<jobDescription>([\s\S]*?)<\/jobDescription>/g)].map((m) => `<h3>${xmlTag(m[1], "name")}</h3>${xmlTag(m[1], "value")}`).join("\n"));
  }).filter((j) => j.title && /^\d+$/.test(j.id.split("-").pop()!));
}
export async function fetchPersonio(sub: string, company?: string): Promise<Job[]> {
  return parsePersonio(await getText(`https://${encodeURIComponent(sub)}.jobs.personio.de/xml`, 20000, "application/xml"), sub, company);
}

/* Breezy HR: public JSON at <company>.breezy.hr/json */
interface BreezyJob { id: string; friendly_id?: string; name: string; url: string; published_date?: string; type?: { name?: string }; location?: { city?: string; name?: string; country?: { name?: string }; is_remote?: boolean }; department?: string; company?: { name?: string } }
export function mapBreezy(b: BreezyJob, sub: string, company = b.company?.name || prettyName(sub)): Job {
  const loc = b.location || {};
  const mode: WorkMode = loc.is_remote ? "Remote" : detectMode(b.name, loc.name);
  const country = tidyCountry(loc.country?.name || "");
  return {
    id: `breezy-${sub}-${b.id}`, title: b.name.trim(), company, city: mode === "Remote" ? "Remote" : loc.city || country || "—", country: country || (mode === "Remote" ? "Worldwide" : "—"),
    mode, role: classifyRole(b.name, b.department), type: b.type?.name || "Full Time", pay: null, postedAt: new Date(b.published_date || Date.now()).toISOString(),
    source: `${company} careers (Breezy)`, url: b.url, skills: extractSkills(b.name), summary: "",
  };
}
export async function fetchBreezy(sub: string, company?: string): Promise<Job[]> {
  const d = await getJSON<BreezyJob[]>(`https://${encodeURIComponent(sub)}.breezy.hr/json`);
  return d.filter((j) => j.url?.startsWith("https://")).map((j) => mapBreezy(j, sub, company));
}

/* BambooHR: public careers list at <company>.bamboohr.com/careers/list */
interface BambooJob { id: string | number; jobOpeningName: string; departmentLabel?: string; employmentStatusLabel?: string; location?: { city?: string; state?: string; country?: string }; isRemote?: boolean | null; locationType?: string }
export function mapBamboo(b: BambooJob, sub: string, company = prettyName(sub)): Job {
  const mode: WorkMode = b.isRemote || b.locationType === "1" ? "Remote" : b.locationType === "2" ? "Hybrid" : "Onsite";
  const l = b.location || {};
  const country = tidyCountry(l.country || "");
  return {
    id: `bamboo-${sub}-${b.id}`, title: b.jobOpeningName.trim(), company, city: mode === "Remote" ? "Remote" : l.city || country || "—", country: country || (mode === "Remote" ? "Worldwide" : "—"),
    mode, role: classifyRole(b.jobOpeningName, b.departmentLabel), type: b.employmentStatusLabel || "Full Time", pay: null, postedAt: new Date().toISOString(),
    source: `${company} careers (BambooHR)`, url: `https://${sub}.bamboohr.com/careers/${b.id}`, skills: extractSkills(b.jobOpeningName), summary: "",
  };
}
export async function fetchBamboo(sub: string, company?: string): Promise<Job[]> {
  const d = await getJSON<{ result: BambooJob[] }>(`https://${encodeURIComponent(sub)}.bamboohr.com/careers/list`);
  return (d.result || []).filter((j) => j.jobOpeningName).map((j) => mapBamboo(j, sub, company));
}

/* Teamtailor (popular with European startups and e-commerce): public RSS at <company>.teamtailor.com/jobs.rss */
const rssTag = (block: string, tag: string) => {
  const m = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i"));
  return m ? decodeEntities(m[1].replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, "").trim()) : "";
};
export function parseTeamtailor(xml: string, sub: string, company = prettyName(sub)): Job[] {
  const name = rssTag(xml.split("<item")[0], "title").replace(/\s*[-–|].*$/, "") || company;
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].map(([, b]) => {
    const title = rssTag(b, "title"), url = rssTag(b, "link");
    const raw = rssTag(b, "description");
    const text = htmlToText(raw);
    const remote = rssTag(b, "remoteStatus") || rssTag(b, "tt:remoteStatus");
    const loc = [rssTag(b, "tt:city"), rssTag(b, "tt:country")].filter(Boolean).join(", ") || rssTag(b, "tt:name");
    const mode: WorkMode = /fully|remote/i.test(remote) ? "Remote" : /hybrid/i.test(remote) ? "Hybrid" : detectMode(title, loc);
    const { city, country, region } = splitLocation(loc, mode);
    const id = (rssTag(b, "guid") || url).replace(/[^a-z0-9]+/gi, "-").slice(-60);
    return withDetails({
      id: `teamtailor-${sub}-${id}`, title, company: name, city, ...(region ? { region } : {}), country, mode, role: classifyRole(title, rssTag(b, "tt:department")), type: "Full Time",
      pay: null, postedAt: new Date(Date.parse(rssTag(b, "pubDate")) || Date.now()).toISOString(), source: `${name} careers (Teamtailor)`, url, skills: extractSkills(text), summary: summarize(text),
    }, raw);
  }).filter((j) => j.title && j.url.startsWith("https://"));
}
export async function fetchTeamtailor(sub: string, company?: string): Promise<Job[]> {
  return parseTeamtailor(await getText(`https://${encodeURIComponent(sub)}.teamtailor.com/jobs.rss`, 20000, "application/rss+xml"), sub, company);
}

/* Pinpoint: public JSON at <company>.pinpointhq.com/postings.json */
interface PinpointJob { id: string | number; title: string; url: string; description?: string; employment_type_text?: string; workplace_type?: string; location?: { name?: string; city?: string; province?: string; country?: string }; department?: { name?: string }; compensation_minimum?: number; compensation_maximum?: number; compensation_currency?: string }
export function mapPinpoint(p: PinpointJob, sub: string, company = prettyName(sub)): Job {
  const wt = (p.workplace_type || "").toLowerCase();
  const loc = p.location || {};
  const mode: WorkMode = wt.includes("remote") ? "Remote" : wt.includes("hybrid") ? "Hybrid" : detectMode(p.title, loc.name);
  const { city, country, region } = splitLocation([loc.city, loc.province, loc.country].filter(Boolean).join(", ") || loc.name, mode);
  const text = htmlToText(p.description || "");
  const pay = p.compensation_minimum && p.compensation_maximum ? `${p.compensation_currency || ""} ${p.compensation_minimum.toLocaleString("en")}–${p.compensation_maximum.toLocaleString("en")}`.trim() : null;
  return withDetails({
    id: `pinpoint-${sub}-${p.id}`, title: p.title.trim(), company, city, ...(region ? { region } : {}), country, mode, role: classifyRole(p.title, p.department?.name), type: p.employment_type_text || "Full Time",
    pay, postedAt: new Date().toISOString(), source: `${company} careers (Pinpoint)`, url: p.url, skills: extractSkills(text), summary: summarize(text),
  }, p.description);
}
export async function fetchPinpoint(sub: string, company?: string): Promise<Job[]> {
  const d = await getJSON<{ data: PinpointJob[] }>(`https://${encodeURIComponent(sub)}.pinpointhq.com/postings.json`);
  return (d.data || []).filter((j) => j.url?.startsWith("https://")).map((j) => mapPinpoint(j, sub, company));
}

/* Workday (used by many large retailers, e-commerce and consumer brands): the public job search behind
   <tenant>.wdN.myworkdayjobs.com/<site>. Board id is "<tenant>.wdN/<site>". The list has no description. */
interface WorkdayPosting { title: string; externalPath: string; locationsText?: string; postedOn?: string; remoteType?: string; bulletFields?: string[] }
export function workdayPosted(s: string | undefined, now = Date.now()): string {
  const t = (s || "").toLowerCase();
  const n = Number(t.match(/(\d+)\+?\s*day/)?.[1] ?? (t.includes("yesterday") ? 1 : 0));
  return new Date(now - (t.includes("30+") ? 30 : n) * 86400000).toISOString();
}
export function mapWorkday(w: WorkdayPosting, board: string, company: string): Job {
  const [host, site] = board.split("/");
  const tenant = host.split(".")[0];
  const loc = w.locationsText && !/\d+ locations/i.test(w.locationsText) ? w.locationsText : "";
  const mode: WorkMode = /remote/i.test(w.remoteType || "") || /remote/i.test(loc) ? "Remote" : /hybrid/i.test(w.remoteType || "") ? "Hybrid" : detectMode(w.title, loc);
  const { city, country, region } = splitLocation(loc, mode);
  return {
    id: `workday-${tenant}-${(w.bulletFields?.[0] || w.externalPath).replace(/[^a-z0-9]+/gi, "-").slice(-50)}`, title: w.title.trim(), company, city, ...(region ? { region } : {}), country, mode,
    role: classifyRole(w.title), type: "Full Time", pay: null, postedAt: workdayPosted(w.postedOn), source: `${company} careers (Workday)`,
    url: `https://${host}.myworkdayjobs.com/${site}${w.externalPath}`, skills: extractSkills(w.title), summary: `${company} is hiring a ${w.title.trim()}${loc ? ` in ${loc}` : ""}.`,
  };
}
export async function fetchWorkday(board: string, company?: string, max = 2000): Promise<Job[]> {
  const [host, site] = board.split("/");
  if (!host || !site) throw new Error(`bad Workday board ${board}`);
  const tenant = host.split(".")[0];
  const name = company || prettyName(tenant);
  const out: Job[] = [];
  // Workday gives the total only on the first page (later pages say 0), and stops paging at 2,000.
  let total = 0;
  for (let offset = 0; offset < Math.min(max, 2000); offset += 20) {
    // politeFetch: Workday rate-limits across all its companies, so only a few requests run at once and 429s are retried.
    const res = await politeFetch(`https://${host}.myworkdayjobs.com/wday/cxs/${tenant}/${site}/jobs`, {
      method: "POST", headers: { "User-Agent": UA, Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ appliedFacets: {}, limit: 20, offset, searchText: "" }),
    }, 1); // One retry only: some Workday sites keep answering 429 to bots, and waiting longer doesn't help.
    if (!res.ok) throw new Error(`${res.status} ${res.statusText} for Workday ${board}`);
    const d = (await res.json()) as { total?: number; jobPostings?: WorkdayPosting[] };
    const page = d.jobPostings ?? [];
    out.push(...page.filter((w) => w.title && w.externalPath).map((w) => mapWorkday(w, board, name)));
    if (offset === 0) total = d.total ?? 0;
    if (page.length < 20 || (total > 0 && total <= offset + 20)) break;
  }
  // Workday can't page past 2,000, so a bigger board is only partly read: say so, so its other jobs aren't closed.
  return total > out.length ? markPartial(out) : out;
}

/** A list that is only part of what the board has (the crawl then doesn't close the board's missing jobs). */
export const markPartial = <T extends object>(list: T[]): T[] => Object.assign(list, { partial: true });
export const isPartial = (list: unknown): boolean => !!(list as { partial?: boolean })?.partial;

/* Finding boards: links to these systems inside any job URL or description. */
export type BoardKind = "greenhouse" | "lever" | "ashby" | "workable" | "recruitee" | "smartrecruiters" | "personio" | "breezy" | "bamboohr" | "teamtailor" | "pinpoint" | "workday" | "oracle" | "rippling" | "keka";
const BOARD_PATTERNS: [BoardKind, RegExp][] = [
  ["greenhouse", /(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io\/(?:embed\/job_board\?for=)?([a-z0-9_-]+)/gi],
  ["lever", /jobs\.(?:eu\.)?lever\.co\/([a-z0-9_.-]+)/gi],
  ["ashby", /jobs\.ashbyhq\.com\/([a-z0-9_.%-]+)/gi],
  ["workable", /apply\.workable\.com\/([a-z0-9_-]+)/gi],
  ["recruitee", /([a-z0-9-]+)\.recruitee\.com/gi],
  ["smartrecruiters", /(?:jobs|careers)\.smartrecruiters\.com\/([A-Za-z0-9_-]+)/g],
  ["personio", /([a-z0-9-]+)\.jobs\.personio\.(?:de|com)/gi],
  ["breezy", /([a-z0-9-]+)\.breezy\.hr/gi],
  ["bamboohr", /([a-z0-9-]+)\.bamboohr\.com(?:\/(?:careers|jobs|hiring)|\/?(?=["'\s?#]|$))/gi],
  ["teamtailor", /([a-z0-9-]+)\.teamtailor\.com/gi],
  ["pinpoint", /([a-z0-9-]+)\.pinpointhq\.com/gi],
  ["workday", /([a-z0-9-]+\.wd\d{1,3})\.myworkdayjobs\.com\/(?:[a-z]{2}-[a-z]{2}\/)?([A-Za-z0-9_-]+)(?![A-Za-z0-9_.-])/gi],
  ["oracle", /([a-z0-9-]+\.fa(?:\.[a-z0-9-]+)?\.oraclecloud\.com)\/hcmUI\/CandidateExperience\/[a-z]{2}(?:-[a-z]{2})?\/sites\/([A-Za-z0-9_-]+)/gi],
  ["keka", /([a-z0-9-]+)\.keka\.com\/careers/gi],
  ["rippling", /ats\.rippling\.com\/(?:[a-z]{2}-[a-z]{2}\/)?([a-z0-9_-]+)\/jobs/gi],
];
const NOT_BOARDS = new Set(["embed", "api", "v1", "j", "jobs", "careers", "www", "static", "assets", "oneclick-ui", "app", "help", "support", "docs", "wday", "career", "status", "blog", "marketplace", "partners", "go", "info", "robots", "sitemap", "favicon", "cdn", "login", "developers"]);

export function findBoards(text: string): { kind: BoardKind; id: string }[] {
  const out = new Map<string, { kind: BoardKind; id: string }>();
  for (const [kind, re] of BOARD_PATTERNS) {
    for (const m of text.matchAll(re)) {
      if (kind === "workday" || kind === "oracle") {
        // Site names keep their case (Workday shows it that way), but one board is kept once whatever the case.
        const id = `${m[1].toLowerCase()}/${m[2]}`;
        if (!NOT_BOARDS.has(m[2].toLowerCase()) && !/^[a-z]{2}-[a-z]{2}$/i.test(m[2])) {
          const key = `${kind}:${id.toLowerCase()}`;
          if (!out.has(key)) out.set(key, { kind, id });
        }
        continue;
      }
      const id = decodeURIComponent(m[1]).replace(/[.]+$/, "");
      if (!id || NOT_BOARDS.has(id.toLowerCase())) continue;
      const key = `${kind}:${kind === "smartrecruiters" ? id : id.toLowerCase()}`;
      out.set(key, { kind, id: kind === "smartrecruiters" ? id : id.toLowerCase() });
    }
  }
  return [...out.values()];
}
