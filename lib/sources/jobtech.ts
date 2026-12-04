// Sweden's public employment service job ads (Arbetsförmedlingen / Platsbanken) through JobTech's open JobStream API.
// Free, no key (JobTech dropped API keys), open data. Every job links to its Platsbanken page.
// The stream lists ads changed in a time window; we read it one day at a time so no response is huge.
import type { Job } from "../types";
import { classifyRole, detectMode, extractSkills, summarize } from "../normalize";
import { withDetails } from "../details";
import { UA } from "./http";

const STREAM = "https://jobstream.api.jobtechdev.se/stream";

interface Label { label?: string | null }
export interface JobTechAd {
  id: string;
  removed?: boolean;
  headline?: string;
  webpage_url?: string | null;
  publication_date?: string;
  employer?: { name?: string | null; workplace?: string | null };
  workplace_address?: { municipality?: string | null; region?: string | null; country?: string | null; city?: string | null };
  description?: { text?: string | null; text_formatted?: string | null };
  employment_type?: Label;
  working_hours_type?: Label;
  occupation?: Label;
  occupation_field?: Label;
  salary_description?: string | null;
  remote_work?: boolean | null;
}

/** Swedish employment-type words to the English the site uses. */
function jobType(ad: JobTechAd): string {
  const t = `${ad.employment_type?.label || ""} ${ad.working_hours_type?.label || ""}`.toLowerCase();
  if (/deltid|part/.test(t)) return "Part Time";
  if (/sommar|säsong|season|tidsbegr|vikariat|temporary|fixed/.test(t)) return "Contract";
  return "Full Time";
}

export function mapJobTech(ad: JobTechAd): Job | null {
  if (ad.removed || !ad.headline) return null;
  const url = ad.webpage_url?.startsWith("https://") ? ad.webpage_url : `https://arbetsformedlingen.se/platsbanken/annonser/${encodeURIComponent(ad.id)}`;
  const a = ad.workplace_address || {};
  const text = ad.description?.text || "";
  const company = (ad.employer?.name || ad.employer?.workplace || "Employer in Sweden").trim();
  const mode = ad.remote_work ? "Remote" : detectMode(ad.headline, text.slice(0, 400));
  const country = !a.country || /^sverige$/i.test(a.country) ? "Sweden" : a.country;
  const city = mode === "Remote" ? "Remote" : a.city || a.municipality || a.region || country;
  return withDetails({
    id: `jobtech-${ad.id}`, title: ad.headline.trim(), company, city, ...(a.region ? { region: a.region.replace(/s?\s+län$/i, "") } : {}), country, mode,
    role: classifyRole(ad.headline, `${ad.occupation?.label || ""} ${ad.occupation_field?.label || ""}`), type: jobType(ad),
    pay: ad.salary_description && /\d/.test(ad.salary_description) ? ad.salary_description.slice(0, 80) : null,
    postedAt: new Date(ad.publication_date || Date.now()).toISOString(), source: "Arbetsförmedlingen (Platsbanken)", url,
    skills: extractSkills(`${ad.headline} ${text}`), summary: summarize(text),
  }, ad.description?.text_formatted || null);
}

const stamp = (t: number) => new Date(t).toISOString().slice(0, 19);

/** Ads published or changed in each of the last `days` days, one day per batch. Removed ads are left out. */
export async function* fetchJobTech(days = 60, now = Date.now()): AsyncGenerator<Job[]> {
  const end = Math.floor(now / 3600000) * 3600000;
  for (let d = days; d > 0; d--) {
    const from = end - d * 86400000, to = from + 86400000;
    const res = await fetch(`${STREAM}?date=${stamp(from)}&updated-before-date=${stamp(to)}`, {
      headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(120000),
    });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText} for JobTech stream`);
    const ads = (await res.json()) as JobTechAd[];
    yield ads.map(mapJobTech).filter((j): j is Job => !!j);
  }
}
