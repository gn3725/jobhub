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

export async function fetchAdzuna(cc: string, what: string, appId: string, appKey: string, results = 50): Promise<Job[]> {
  const q = new URLSearchParams({ app_id: appId, app_key: appKey, results_per_page: String(results), what, "content-type": "application/json" });
  const data = await getJSON<{ results: AdzunaJob[] }>(`https://api.adzuna.com/v1/api/jobs/${cc}/search/1?${q}`);
  return data.results.map((a) => mapAdzuna(a, cc));
}
