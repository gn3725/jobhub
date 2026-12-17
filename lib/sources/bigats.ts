// Two more job systems with public job lists, used by large employers (Oracle Recruiting Cloud: banks, telecoms,
// hospitals, governments) and by fast-growing small companies (Rippling). No keys; every job links to the
// company's own careers page, which is what the system's own careers site reads.
import type { Job, WorkMode } from "../types";
import { classifyRole, detectMode, extractSkills, htmlToText, splitLocation, summarize } from "../normalize";
import { tidyCountry } from "../countries";
import { getJSON } from "./http";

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
export async function fetchOracle(board: string, company?: string, max = 2000): Promise<Job[]> {
  const [host, site] = board.split("/");
  if (!host || !site) throw new Error(`bad Oracle board ${board}`);
  const name = company || titleCase(host.split(".")[0]);
  const out: Job[] = [];
  const size = 25;
  for (let offset = 0; offset < max; ) {
    const finder = `findReqs;siteNumber=${encodeURIComponent(site)},limit=${size},offset=${offset},sortBy=POSTING_DATES_DESC`;
    const d = await getJSON<{ items?: { TotalJobsCount?: number; requisitionList?: OracleReq[] }[] }>(
      `https://${host}/hcmRestApi/resources/latest/recruitingCEJobRequisitions?onlyData=true&expand=requisitionList&finder=${finder}`, 30000);
    const item = d.items?.[0];
    const page = item?.requisitionList ?? [];
    for (const r of page) {
      const j = mapOracle(r, board, name);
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
