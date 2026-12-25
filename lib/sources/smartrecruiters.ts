// SmartRecruiters public Posting API (no key): https://developers.smartrecruiters.com/docs/posting-api
import type { Job } from "../types";
import { classifyRole, splitLocation } from "../normalize";
import { tidyCountry } from "../countries";
import { getJSON } from "./http";

interface SRPosting {
  id: string;
  name: string;
  releasedDate: string;
  company: { name: string; identifier: string };
  location: { city?: string; country?: string; remote?: boolean; hybrid?: boolean; fullLocation?: string };
  typeOfEmployment?: { label?: string };
  department?: { label?: string };
  function?: { label?: string };
}

export function mapSmartRecruiters(p: SRPosting, board: string): Job {
  // The posting carries the employer's real name ("Bosch Group"); the board id ("boschgroup") is only a fallback.
  const company = p.company?.name?.trim() || board;
  const mode = p.location?.remote ? "Remote" : p.location?.hybrid ? "Hybrid" : "Onsite";
  const country = tidyCountry((p.location?.country || "").toUpperCase()) || splitLocation(p.location?.fullLocation, mode).country;
  return {
    id: `sr-${p.id}`,
    title: p.name.trim(),
    company,
    city: mode === "Remote" ? "Remote" : p.location?.city || country || "—",
    country: country || (mode === "Remote" ? "Worldwide" : "—"),
    mode,
    role: classifyRole(p.name, `${p.department?.label || ""} ${p.function?.label || ""}`),
    type: p.typeOfEmployment?.label || "Full Time",
    pay: null,
    postedAt: new Date(p.releasedDate).toISOString(),
    source: `${board} careers (SmartRecruiters)`,
    url: `https://jobs.smartrecruiters.com/${p.company.identifier}/${p.id}`,
    skills: [],
    summary: `${company} is hiring a ${p.name.trim()}${p.location?.fullLocation ? ` in ${p.location.fullLocation}` : ""}.`,
  };
}

export async function fetchSmartRecruiters(identifier: string, company: string, max = 200): Promise<Job[]> {
  const out: Job[] = [];
  for (let offset = 0; offset < max; offset += 100) {
    const data = await getJSON<{ content: SRPosting[]; totalFound: number }>(`https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(identifier)}/postings?limit=100&offset=${offset}`);
    out.push(...data.content.map((p) => mapSmartRecruiters(p, company)));
    if (offset + 100 >= data.totalFound) break;
  }
  return out;
}
