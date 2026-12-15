// Arbeitnow public job board API (mostly Europe, many remote): https://www.arbeitnow.com/api/job-board-api
import type { Job } from "../types";
import { classifyRole, detectMode, extractSkills, htmlToText, splitLocation, summarize } from "../normalize";
import { withDetails } from "../details";
import { getJSON } from "./http";
import { noteBoards } from "./discover";

interface ArbeitnowJob {
  slug: string;
  company_name: string;
  title: string;
  description: string;
  remote: boolean;
  url: string;
  tags: string[];
  job_types: string[];
  location: string;
  created_at: number;
}

export function mapArbeitnow(a: ArbeitnowJob): Job {
  noteBoards(a.description, a.url);
  const text = htmlToText(a.description || "");
  const mode = a.remote ? "Remote" : detectMode(a.title, a.location, a.job_types.join(" "));
  const { city, country, region } = splitLocation(a.location, mode);
  return withDetails({
    id: `arbeitnow-${a.slug}`,
    title: a.title.trim(),
    company: a.company_name.trim(),
    city,
    ...(region ? { region } : {}),
    // Arbeitnow locations are usually a bare German city; default the country when it is missing.
    country: country === "—" && city !== "—" && mode !== "Remote" ? "Germany" : country,
    mode,
    role: classifyRole(a.title, a.tags.join(" ")),
    type: a.job_types[0] || "Full Time",
    pay: null,
    postedAt: new Date(a.created_at * 1000).toISOString(),
    source: "Arbeitnow",
    url: a.url,
    skills: extractSkills(text, a.tags),
    summary: summarize(text),
  }, a.description);
}

export async function fetchArbeitnow(pages = 2): Promise<Job[]> {
  const out: Job[] = [];
  for (let p = 1; p <= pages; p++) {
    let data: { data: ArbeitnowJob[] };
    try {
      data = await getJSON<{ data: ArbeitnowJob[] }>(`https://www.arbeitnow.com/api/job-board-api?page=${p}`);
    } catch (e) {
      // A later page failing still leaves us the pages already read.
      if (p === 1) throw e;
      break;
    }
    out.push(...data.data.map(mapArbeitnow));
    if (data.data.length === 0) break;
    await new Promise((r) => setTimeout(r, 300));
  }
  return out;
}
