// Public job-board APIs that thousands of small and medium companies and agencies use.
// No keys needed; every job links to the company's own board.
import type { Job, WorkMode } from "../types";
import { classifyRole, detectMode, extractSkills, htmlToText, splitLocation, summarize } from "../normalize";
import { tidyCountry } from "../countries";
import { getJSON } from "./http";

const titleCase = (s: string) => s.replace(/[_-]+/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
const prettyName = (slug: string) => titleCase(slug.replace(/[^a-z0-9]+/gi, " ")).trim();

/* Ashby: https://developers.ashbyhq.com/docs/public-job-posting-api */
interface AshbyJob { id: string; title: string; location?: string; isRemote?: boolean; workplaceType?: string; publishedAt?: string; jobUrl: string; employmentType?: string; descriptionPlain?: string; department?: string; address?: { postalAddress?: { addressLocality?: string; addressCountry?: string } } }
export function mapAshby(a: AshbyJob, board: string, company = prettyName(board)): Job {
  const wt = (a.workplaceType || "").toLowerCase();
  const mode: WorkMode = a.isRemote || wt === "remote" ? "Remote" : wt === "hybrid" ? "Hybrid" : detectMode(a.title, a.location);
  const pa = a.address?.postalAddress;
  const loc = pa?.addressLocality ? `${pa.addressLocality}, ${pa.addressCountry || ""}` : a.location;
  const { city, country } = splitLocation(loc, mode);
  const text = a.descriptionPlain || "";
  return {
    id: `ashby-${a.id}`, title: a.title.trim(), company, city, country, mode, role: classifyRole(a.title, a.department), type: titleCase(a.employmentType || "Full Time"),
    pay: null, postedAt: new Date(a.publishedAt || Date.now()).toISOString(), source: `${company} careers (Ashby)`, url: a.jobUrl, skills: extractSkills(text), summary: summarize(text),
  };
}
export async function fetchAshby(board: string, company?: string): Promise<Job[]> {
  const d = await getJSON<{ jobs: AshbyJob[]; organizationName?: string }>(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board)}`);
  return d.jobs.filter((j) => j.jobUrl?.startsWith("https://")).map((j) => mapAshby(j, board, company || d.organizationName || prettyName(board)));
}

/* Workable: public account widget API */
interface WorkableJob { title: string; shortcode: string; url?: string; shortlink?: string; city?: string; country?: string; telecommuting?: boolean; workplace_type?: string; published_on?: string; created_at?: string; employment_type?: string; department?: string; description?: string }
export function mapWorkable(w: WorkableJob, account: string, company = prettyName(account)): Job {
  const wt = (w.workplace_type || "").toLowerCase();
  const mode: WorkMode = w.telecommuting || wt === "remote" ? "Remote" : wt === "hybrid" ? "Hybrid" : "Onsite";
  const country = tidyCountry(w.country || "");
  const text = htmlToText(w.description || "");
  return {
    id: `workable-${account}-${w.shortcode}`, title: w.title.trim(), company, city: mode === "Remote" ? "Remote" : w.city || country || "—", country: country || (mode === "Remote" ? "Worldwide" : "—"),
    mode, role: classifyRole(w.title, w.department), type: w.employment_type || "Full Time", pay: null, postedAt: new Date(w.published_on || w.created_at || Date.now()).toISOString(),
    source: `${company} careers (Workable)`, url: w.url || w.shortlink || `https://apply.workable.com/${account}/j/${w.shortcode}/`, skills: extractSkills(text), summary: summarize(text),
  };
}
export async function fetchWorkable(account: string, company?: string): Promise<Job[]> {
  const d = await getJSON<{ name?: string; jobs: WorkableJob[] }>(`https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(account)}?details=true`);
  return d.jobs.map((j) => mapWorkable(j, account, company || d.name || prettyName(account)));
}

/* Recruitee: https://docs.recruitee.com/reference/offers (public careers site API) */
interface RecruiteeOffer { id: number; title: string; careers_url: string; city?: string; country?: string; country_code?: string; remote?: boolean; hybrid?: boolean; published_at?: string; created_at?: string; employment_type_code?: string; department?: string; description?: string; company_name?: string }
export function mapRecruitee(r: RecruiteeOffer, sub: string, company = r.company_name || prettyName(sub)): Job {
  const mode: WorkMode = r.remote ? "Remote" : r.hybrid ? "Hybrid" : "Onsite";
  const country = tidyCountry(r.country || r.country_code || "");
  const text = htmlToText(r.description || "");
  return {
    id: `recruitee-${r.id}`, title: r.title.trim(), company, city: mode === "Remote" ? "Remote" : r.city || country || "—", country: country || (mode === "Remote" ? "Worldwide" : "—"),
    mode, role: classifyRole(r.title, r.department), type: titleCase(r.employment_type_code || "Full Time"), pay: null, postedAt: new Date(r.published_at || r.created_at || Date.now()).toISOString(),
    source: `${company} careers (Recruitee)`, url: r.careers_url, skills: extractSkills(text), summary: summarize(text),
  };
}
export async function fetchRecruitee(sub: string, company?: string): Promise<Job[]> {
  const d = await getJSON<{ offers: RecruiteeOffer[] }>(`https://${encodeURIComponent(sub)}.recruitee.com/api/offers/`);
  return d.offers.filter((o) => o.careers_url?.startsWith("https://")).map((o) => mapRecruitee(o, sub, company));
}

/* Finding boards: links to these systems inside any job URL or description. */
export type BoardKind = "greenhouse" | "lever" | "ashby" | "workable" | "recruitee" | "smartrecruiters";
const BOARD_PATTERNS: [BoardKind, RegExp][] = [
  ["greenhouse", /(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io\/(?:embed\/job_board\?for=)?([a-z0-9_-]+)/gi],
  ["lever", /jobs\.(?:eu\.)?lever\.co\/([a-z0-9_.-]+)/gi],
  ["ashby", /jobs\.ashbyhq\.com\/([a-z0-9_.%-]+)/gi],
  ["workable", /apply\.workable\.com\/([a-z0-9_-]+)/gi],
  ["recruitee", /([a-z0-9-]+)\.recruitee\.com/gi],
  ["smartrecruiters", /(?:jobs|careers)\.smartrecruiters\.com\/([A-Za-z0-9_-]+)/g],
];
const NOT_BOARDS = new Set(["embed", "api", "v1", "j", "jobs", "careers", "www", "static", "assets", "oneclick-ui", "app", "help", "support", "docs"]);

export function findBoards(text: string): { kind: BoardKind; id: string }[] {
  const out = new Map<string, { kind: BoardKind; id: string }>();
  for (const [kind, re] of BOARD_PATTERNS) {
    for (const m of text.matchAll(re)) {
      const id = decodeURIComponent(m[1]).replace(/[.]+$/, "");
      if (!id || NOT_BOARDS.has(id.toLowerCase())) continue;
      const key = `${kind}:${kind === "smartrecruiters" ? id : id.toLowerCase()}`;
      out.set(key, { kind, id: kind === "smartrecruiters" ? id : id.toLowerCase() });
    }
  }
  return [...out.values()];
}
