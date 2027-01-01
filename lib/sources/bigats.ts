// Three more job systems with public job lists, used by large employers (Oracle Recruiting Cloud: banks, telecoms,
// hospitals, governments) by fast-growing small companies (Rippling) and by Indian companies (Keka). No keys; every job links to the
// company's own careers page, which is what the system's own careers site reads.
import type { Job, WorkMode } from "../types";
import { classifyRole, detectMode, extractSkills, htmlToText, splitLocation, summarize } from "../normalize";
import { withDetails } from "../details";
import { tidyCountry } from "../countries";
import { getJSON, getText } from "./http";

const titleCase = (s: string) => s.replace(/[_-]+/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()).trim();

/* Oracle Recruiting Cloud ("Candidate Experience"): board id "<host>/<site>", e.g. "jpmc.fa.oraclecloud.com/CX_1001",
   from careers pages at https://<host>/hcmUI/CandidateExperience/en/sites/<site>/jobs. */
export interface OracleReq {
  Id: string | number;
  Title?: string;
  PostedDate?: string;
  PrimaryLocation?: string;
  PrimaryLocationCountry?: string;
  WorkplaceTypeCode?: string;
  WorkplaceType?: string;
  ShortDescriptionStr?: string;
  JobFamily?: string;
  JobFunction?: string;
}
export function mapOracle(r: OracleReq, board: string, company: string): Job | null {
  const [host, site] = board.split("/");
  const title = (r.Title || "").trim();
  if (!title || r.Id == null) return null;
  const wt = `${r.WorkplaceTypeCode || ""} ${r.WorkplaceType || ""}`.toLowerCase();
  const loc = r.PrimaryLocation || "";
  const mode: WorkMode = wt.includes("remote") ? "Remote" : wt.includes("hybrid") ? "Hybrid" : detectMode(title, loc);
  const place = splitLocation(loc, mode);
  const country = place.country && place.country !== "—" ? place.country : tidyCountry(r.PrimaryLocationCountry || "") || place.country;
  const text = htmlToText(r.ShortDescriptionStr || "");
  return {
    id: `oracle-${host.split(".")[0]}-${r.Id}`, title, company, city: place.city, ...(place.region ? { region: place.region } : {}), country, mode,
    role: classifyRole(title, `${r.JobFamily ?? ""} ${r.JobFunction ?? ""}`), type: "Full Time", pay: null,
    postedAt: new Date(Date.parse(r.PostedDate || "") || Date.now()).toISOString(), source: `${company} careers (Oracle)`,
    url: `https://${host}/hcmUI/CandidateExperience/en/sites/${site}/job/${r.Id}`, skills: extractSkills(`${title} ${text}`),
    summary: text ? summarize(text) : `${company} is hiring a ${title}${loc ? ` in ${loc}` : ""}. See the full description on the company's careers site.`,
  };
}
/**
 * The employer's name from its careers page ("Careers at Findex -" -> "Findex"). An Oracle address only has a code
 * ("ejox" is CIMB Group), which must never be shown as a company name.
 */
export function oracleSiteName(html: string): string | undefined {
  const raw = html.match(/<meta[^>]*property="og:site_name"[^>]*content="([^"]*)"/i)?.[1] ?? html.match(/<title>([^<]*)/i)?.[1] ?? "";
  const words = "careers?|jobs?|job search|career site|careers site|career portal|recruitment|external|candidate experience|site";
  const name = htmlToText(raw).replace(/\s+/g, " ").trim()
    .replace(/^(careers?|jobs?|work|working) (at|with|in) /i, "")
    .replace(new RegExp(`(\\s*[-–|:]?\\s*\\b(${words})\\b)+[\\s\\-–|:]*$`, "i"), "")
    .replace(/^[\s\-–|:]+|[\s\-–|:]+$/g, "");
  return name.length > 1 && name.length <= 80 && !new RegExp(`^(${words}|oracle.*|home|welcome.*|untitled)$`, "i").test(name) ? name : undefined;
}
export async function fetchOracle(board: string, company?: string, max = 2000): Promise<Job[]> {
  const [host, site] = board.split("/");
  if (!host || !site) throw new Error(`bad Oracle board ${board}`);
  let name = company;
  const out: Job[] = [];
  const size = 25;
  for (let offset = 0; offset < max; ) {
    const finder = `findReqs;siteNumber=${encodeURIComponent(site)},limit=${size},offset=${offset},sortBy=POSTING_DATES_DESC`;
    const d = await getJSON<{ items?: { TotalJobsCount?: number; requisitionList?: OracleReq[] }[] }>(
      `https://${host}/hcmRestApi/resources/latest/recruitingCEJobRequisitions?onlyData=true&expand=requisitionList&finder=${finder}`, 30000);
    const item = d.items?.[0];
    const page = item?.requisitionList ?? [];
    if (page.length && !name) {
      name = oracleSiteName(await getText(`https://${host}/hcmUI/CandidateExperience/en/sites/${encodeURIComponent(site)}/jobs`, 30000, "text/html"));
      if (!name) throw new Error(`no company name on Oracle board ${board}`);
    }
    for (const r of page) {
      const j = mapOracle(r, board, name!);
      if (j) out.push(j);
    }
    offset += page.length;
    // Some sites send fewer than asked per page, so page by what came back and stop at the total.
    if (!page.length || offset >= (item?.TotalJobsCount ?? 0)) break;
  }
  return out.slice(0, max);
}

/* Rippling ATS: public board list at https://api.rippling.com/platform/api/ats/v1/board/<slug>/jobs
   (the data behind https://ats.rippling.com/<slug>/jobs). */
export interface RipplingJob { uuid?: string; id?: string; name?: string; title?: string; url?: string; department?: { label?: string } | null; workLocation?: { label?: string } | null; workLocations?: string[] }
export function mapRippling(r: RipplingJob, slug: string, company: string): Job | null {
  const id = r.uuid || r.id;
  const title = (r.name || r.title || "").trim();
  if (!id || !title) return null;
  const loc = r.workLocation?.label || r.workLocations?.[0] || "";
  const mode = detectMode(title, loc);
  const { city, country, region } = splitLocation(loc, mode);
  const url = r.url?.startsWith("https://") ? r.url : `https://ats.rippling.com/${slug}/jobs/${id}`;
  return {
    id: `rippling-${id}`, title, company, city, ...(region ? { region } : {}), country, mode, role: classifyRole(title, r.department?.label), type: "Full Time", pay: null,
    postedAt: new Date().toISOString(), source: `${company} careers (Rippling)`, url, skills: extractSkills(title),
    summary: `${company} is hiring a ${title}${loc ? ` in ${loc}` : ""}. See the full description on the company's careers page.`,
  };
}
export async function fetchRippling(slug: string, company?: string): Promise<Job[]> {
  const d = await getJSON<RipplingJob[] | { items?: RipplingJob[]; results?: RipplingJob[] }>(`https://api.rippling.com/platform/api/ats/v1/board/${encodeURIComponent(slug)}/jobs`);
  const list = Array.isArray(d) ? d : d.items ?? d.results ?? [];
  const name = company || titleCase(slug);
  return list.map((r) => mapRippling(r, slug, name)).filter((j): j is Job => !!j);
}

/* Keka (used by thousands of companies in India): the list behind https://<company>.keka.com/careers, which its
   robots.txt leaves open. */
export interface KekaJob { id: number; title?: string; description?: string; departmentName?: string; jobLocations?: { name?: string; city?: string; state?: string; countryName?: string; countryCode?: string }[]; jobType?: number; experience?: string; salaryRange?: { minimum?: number; maximum?: number; currency?: string }; publishedOn?: string; skillNames?: string[] }
export function mapKeka(k: KekaJob, sub: string, company: string): Job | null {
  const title = (k.title || "").trim();
  if (!k.id || !title) return null;
  const l = k.jobLocations?.[0];
  const loc = l ? [l.city || l.name, l.countryName].filter(Boolean).join(", ") : "";
  const text = htmlToText(k.description || "");
  const mode = detectMode(title, l?.name, text.slice(0, 200));
  const { city, country, region } = splitLocation(loc, mode);
  const s = k.salaryRange;
  return withDetails({
    id: `keka-${sub}-${k.id}`, title, company, city, ...(region ? { region } : {}), country, mode, role: classifyRole(title, k.departmentName), type: "Full Time",
    pay: s?.minimum && s.maximum ? `${s.currency || ""} ${s.minimum.toLocaleString("en")}–${s.maximum.toLocaleString("en")}`.trim() : null,
    postedAt: new Date(Date.parse(k.publishedOn || "") || Date.now()).toISOString(), source: `${company} careers (Keka)`,
    url: `https://${sub}.keka.com/careers/jobdetails/${k.id}`, skills: extractSkills(`${title} ${text}`, k.skillNames ?? []),
    summary: text ? summarize(text) : `${company} is hiring a ${title}${loc ? ` in ${loc}` : ""}.`,
  }, k.description);
}
export async function fetchKeka(sub: string, company?: string): Promise<Job[]> {
  const base = `https://${encodeURIComponent(sub)}.keka.com/careers/api`;
  const jobs = await getJSON<KekaJob[]>(`${base}/jobs/default/active`);
  if (!Array.isArray(jobs) || !jobs.length) return [];
  const name = company || (await getJSON<{ name?: string }>(`${base}/organization/default/careerportalinfo`).catch(() => null))?.name?.trim() || titleCase(sub);
  return jobs.map((j) => mapKeka(j, sub, name)).filter((j): j is Job => !!j);
}
