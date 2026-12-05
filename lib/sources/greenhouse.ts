// Greenhouse Job Board API (public, per company): https://developers.greenhouse.io/job-board.html
import type { Job } from "../types";
import { classifyRole, detectMode, extractSkills, htmlToText, splitLocation, summarize } from "../normalize";
import { withDetails } from "../details";
import { getJSON } from "./http";

const slugName = (s: string) => s.replace(/[^a-z0-9]+/gi, " ").trim().replace(/\b\w/g, (c) => c.toUpperCase());

interface GreenhouseJob {
  id: number;
  title: string;
  absolute_url: string;
  updated_at: string;
  first_published?: string;
  location: { name: string };
  content?: string;
  departments?: { name: string }[];
}

export function mapGreenhouse(g: GreenhouseJob, company: string): Job {
  const text = htmlToText(g.content || "");
  const mode = detectMode(g.title, g.location?.name);
  const { city, country, region } = splitLocation(g.location?.name, mode);
  return withDetails({
    id: `greenhouse-${g.id}`,
    title: g.title.trim(),
    company,
    city,
    ...(region ? { region } : {}),
    country,
    mode,
    role: classifyRole(g.title, g.departments?.map((d) => d.name).join(" ")),
    type: "Full Time",
    pay: null,
    postedAt: new Date(g.first_published || g.updated_at).toISOString(),
    source: `${company} careers (Greenhouse)`,
    url: g.absolute_url,
    skills: extractSkills(text),
    summary: summarize(text),
  }, g.content);
}

export async function fetchGreenhouse(board: string, company: string = slugName(board)): Promise<Job[]> {
  const data = await getJSON<{ jobs: GreenhouseJob[] }>(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs?content=true`, 60000);
  return data.jobs.map((j) => mapGreenhouse(j, company));
}
