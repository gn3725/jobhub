// Adzuna API (free key, many countries incl. India): https://developer.adzuna.com/
// Only runs when ADZUNA_APP_ID and ADZUNA_APP_KEY are set.
import type { Job } from "../types";
import { classifyRole, detectMode, extractSkills, summarize } from "../normalize";
import { getJSON } from "./http";

interface AdzunaJob {
  id: string;
  title: string;
  redirect_url: string;
  created: string;
  description: string;
  company: { display_name: string };
  location: { display_name: string; area: string[] };
  category: { label: string };
  contract_time?: string;
  salary_min?: number;
  salary_max?: number;
}

const COUNTRY_NAMES: Record<string, string> = { in: "India", gb: "United Kingdom", us: "United States", ca: "Canada", au: "Australia", de: "Germany", sg: "Singapore", nl: "Netherlands" };

export function mapAdzuna(a: AdzunaJob, cc: string): Job {
  const mode = detectMode(a.title, a.description);
  const country = COUNTRY_NAMES[cc] || cc.toUpperCase();
  const area = a.location?.area || [];
  return {
    id: `adzuna-${cc}-${a.id}`,
    title: a.title.replace(/<[^>]+>/g, "").trim(),
    company: a.company?.display_name || "Unknown company",
    city: mode === "Remote" ? "Remote" : area[area.length - 1] || a.location?.display_name || country,
    country,
    mode,
    role: classifyRole(a.title, a.category?.label),
    type: a.contract_time ? a.contract_time.replace(/_/g, " ") : "Full Time",
    pay: a.salary_min && a.salary_max ? `${Math.round(a.salary_min).toLocaleString("en")}–${Math.round(a.salary_max).toLocaleString("en")} (est.)` : null,
    postedAt: new Date(a.created).toISOString(),
    source: "Adzuna",
    url: a.redirect_url,
    skills: extractSkills(a.description),
    summary: summarize(a.description.replace(/<[^>]+>/g, "")),
  };
}

export interface AdzunaQuery {
  /** Keywords, e.g. "developer OR designer" */
  what?: string;
  /** Exact company name as Adzuna lists it, e.g. "Accenture" */
  company?: string;
  results?: number;
}

export async function fetchAdzuna(cc: string, query: AdzunaQuery, appId: string, appKey: string): Promise<Job[]> {
  const q = new URLSearchParams({ app_id: appId, app_key: appKey, results_per_page: String(query.results ?? 50), "content-type": "application/json", sort_by: "date" });
  if (query.what) q.set("what", query.what);
  if (query.company) q.set("company", query.company);
  const data = await getJSON<{ results: AdzunaJob[] }>(`https://api.adzuna.com/v1/api/jobs/${cc}/search/1?${q}`);
  const jobs = data.results.map((a) => mapAdzuna(a, cc));
  // Adzuna's company filter is a match, not exact: keep only that company's own listings.
  if (!query.company) return jobs;
  const want = query.company.toLowerCase();
  return jobs.filter((j) => j.company.toLowerCase().includes(want));
}
