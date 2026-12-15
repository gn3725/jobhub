// More free job feeds that need no key. Each job links back to the source's own page, and the source is named on it.
import type { Job, WorkMode } from "../types";
import { classifyRole, decodeEntities, detectMode, extractSkills, htmlToText, splitLocation, summarize } from "../normalize";
import { withDetails } from "../details";
import { getJSON } from "./http";
import { noteBoards } from "./discover";

const iso = (v: string | number | undefined | null) => {
  const t = typeof v === "number" ? (v < 1e12 ? v * 1000 : v) : Date.parse(v || "");
  return new Date(Number.isFinite(t) ? t : Date.now()).toISOString();
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* Working Nomads: public JSON https://www.workingnomads.com/api/exposed_jobs/ (remote jobs, one list, no key). */
export interface WorkingNomad { url: string; title: string; description?: string; company_name?: string; category_name?: string; tags?: string; location?: string; pub_date?: string }
export function mapWorkingNomads(w: WorkingNomad): Job | null {
  if (!w.url?.startsWith("https://") || !w.title?.trim()) return null;
  noteBoards(w.description);
  const text = htmlToText(w.description || "");
  const tags = (w.tags || "").split(",").map((t) => t.trim()).filter(Boolean);
  const loc = decodeEntities(w.location || "").trim();
  const id = w.url.match(/\/(\d+)\/?$/)?.[1] ?? w.url.replace(/[^a-z0-9]+/gi, "-").slice(-50);
  return withDetails({
    id: `wn-${id}`, title: decodeEntities(w.title).trim(), company: decodeEntities(w.company_name || "").trim() || "—", city: "Remote",
    country: !loc || /anywhere|worldwide|global/i.test(loc) ? "Worldwide" : loc.split(/,\s*/).slice(0, 2).join(", "), mode: "Remote",
    role: classifyRole(w.title, `${w.category_name ?? ""} ${tags.join(" ")}`), type: /intern/i.test(w.title) ? "Internship" : "Full Time",
    pay: null, postedAt: iso(w.pub_date), source: "Working Nomads", url: w.url, skills: extractSkills(text, tags), summary: summarize(text),
  }, w.description);
}
export async function fetchWorkingNomads(): Promise<Job[]> {
  const d = await getJSON<WorkingNomad[]>("https://www.workingnomads.com/api/exposed_jobs/", 60000);
  return (Array.isArray(d) ? d : []).map(mapWorkingNomads).filter((j): j is Job => !!j);
}

/* Get on Board: free public API https://www.getonbrd.com/api/v0 (tech jobs, mostly Latin America, no key).
   Their terms ask us to credit Get on Board, link to links.public_url, refresh daily, remove a job within 24 hours
   once it is no longer listed, and stay under 20 requests per 5 seconds. */
interface GobRef { data?: { id?: string | number; type?: string; attributes?: { name?: string } } | null }
export interface GobJob {
  id: string;
  attributes: {
    title: string; description?: string; projects?: string; functions?: string; benefits?: string; desirable?: string;
    remote?: boolean; remote_modality?: string; countries?: string[]; min_salary?: number | null; max_salary?: number | null;
    published_at?: number | string; category_name?: string; company?: GobRef; seniority?: GobRef;
  };
  links?: { public_url?: string };
}
export function gobMode(remote?: boolean, modality = ""): WorkMode {
  if (/hybrid/i.test(modality)) return "Hybrid";
  if (/no_remote|on_?site/i.test(modality)) return "Onsite";
  if (remote || /remote/i.test(modality)) return "Remote";
  return "Onsite";
}
export function mapGetOnBoard(g: GobJob, companies: Map<string, string> = new Map()): Job | null {
  const a = g.attributes;
  const url = g.links?.public_url;
  if (!url?.startsWith("https://") || !a?.title?.trim()) return null;
  const raw = [a.description, a.functions && `<h3>Responsibilities</h3>${a.functions}`, a.desirable && `<h3>Nice to have</h3>${a.desirable}`, a.benefits && `<h3>Benefits</h3>${a.benefits}`].filter(Boolean).join("");
  const text = htmlToText(raw);
  const mode = gobMode(a.remote, a.remote_modality);
  const countries = (a.countries || []).filter(Boolean);
  const cid = a.company?.data?.id;
  const company = a.company?.data?.attributes?.name?.trim() || (cid != null ? companies.get(String(cid)) : undefined) || "—";
  const where = countries.length ? countries.slice(0, 2).join(", ") : mode === "Remote" ? "Latin America" : "—";
  const { city, region } = mode === "Remote" ? { city: "Remote", region: undefined } : splitLocation(countries[0], mode);
  const pay = a.min_salary && a.max_salary ? `USD ${a.min_salary.toLocaleString("en")}–${a.max_salary.toLocaleString("en")} a month` : null;
  return withDetails({
    id: `gob-${String(g.id).replace(/[^a-z0-9]+/gi, "-").slice(-60)}`, title: decodeEntities(a.title).trim(), company, city: mode === "Remote" ? "Remote" : city, ...(region ? { region } : {}),
    country: where, mode, role: classifyRole(a.title, a.category_name), type: /intern|práctica|pasant/i.test(a.title) ? "Internship" : "Full Time",
    pay, postedAt: iso(a.published_at), source: "Get on Board", url, skills: extractSkills(text), summary: summarize(text),
  }, raw);
}
/** Reads every category in full, page by page, handing over each page as it comes. Throws if any page fails, so missing jobs are only closed after a full read. */
export async function* fetchGetOnBoard(maxPages = 50): AsyncIterable<Job[]> {
  const base = "https://www.getonbrd.com/api/v0";
  const gap = () => sleep(350); // 20 requests per 5 seconds allowed; stay well under
  const cats = await getJSON<{ data: { id: string }[] }>(`${base}/categories?per_page=100`, 30000);
  const companies = new Map<string, string>();
  const seen = new Set<string>();
  for (const c of cats.data ?? []) {
    for (let page = 1; page <= maxPages; page++) {
      await gap();
      const d = await getJSON<{ data: GobJob[]; meta?: { total_pages?: number } }>(
        `${base}/categories/${encodeURIComponent(c.id)}/jobs?per_page=100&page=${page}&expand=${encodeURIComponent('["company"]')}`, 30000);
      const list = (d.data ?? []).filter((g) => !seen.has(g.id));
      // When the company isn't expanded, look its name up once.
      for (const g of list) {
        const ref = g.attributes?.company?.data;
        const id = ref?.id != null ? String(ref.id) : null;
        if (id && !ref?.attributes?.name && !companies.has(id)) {
          await gap();
          const co = await getJSON<{ data?: { attributes?: { name?: string } } }>(`${base}/companies/${encodeURIComponent(id)}`, 20000).catch(() => null);
          companies.set(id, co?.data?.attributes?.name?.trim() || "—");
        }
        seen.add(g.id);
      }
      const jobs = list.map((g) => mapGetOnBoard(g, companies)).filter((j): j is Job => !!j);
      if (jobs.length) yield jobs;
      if (!d.data?.length || (d.meta?.total_pages ?? 0) <= page) break;
    }
  }
}
