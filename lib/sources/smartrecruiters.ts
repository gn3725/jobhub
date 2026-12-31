// SmartRecruiters public Posting API (no key): https://developers.smartrecruiters.com/docs/posting-api
import type { Job } from "../types";
import { classifyRole, splitLocation } from "../normalize";
import { tidyCountry } from "../countries";
import { getJSON } from "./http";
import { markPartial } from "./ats";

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

/**
 * A company's openings, newest first, up to `max`. When it has more than that, the rest would be cut off whatever the
 * country, so the openings in `countries` (ISO codes of the places the site has few jobs for) are read as well.
 */
export async function fetchSmartRecruiters(identifier: string, company: string, max = 200, countries: string[] = []): Promise<Job[]> {
  const read = async (limit: number, country = "", all = Infinity) => {
    const out: Job[] = [];
    let total = 0;
    for (let offset = 0; offset < limit; offset += 100) {
      const data = await getJSON<{ content: SRPosting[]; totalFound: number }>(`https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(identifier)}/postings?limit=100&offset=${offset}${country ? `&country=${country}` : ""}`);
      total = data.totalFound;
      // The same total as without a country means the filter was ignored: nothing new to read.
      if (total >= all) break;
      out.push(...data.content.map((p) => mapSmartRecruiters(p, company)));
      if (offset + 100 >= total) break;
    }
    return { out, total };
  };
  const { out, total } = await read(max);
  if (total <= max || !countries.length) return out;
  const byId = new Map(out.map((j) => [j.id, j]));
  for (const c of countries) for (const j of (await read(1000, c.toLowerCase(), total)).out) byId.set(j.id, j);
  return markPartial([...byId.values()]);
}
