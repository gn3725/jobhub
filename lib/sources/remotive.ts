// Remotive public API: https://remotive.com/api-documentation
// Terms: link back to the Remotive posting, credit Remotive as the source, and keep requests to a few per day.
import type { Job } from "../types";
import { classifyRole, extractSkills, htmlToText, splitLocation, summarize } from "../normalize";
import { withDetails } from "../details";
import { getJSON } from "./http";
import { noteBoards } from "./discover";

interface RemotiveJob {
  id: number;
  url: string;
  title: string;
  company_name: string;
  category: string;
  job_type: string;
  publication_date: string;
  candidate_required_location: string;
  salary: string;
  description: string;
  tags: string[];
}

export function mapRemotive(r: RemotiveJob): Job {
  noteBoards(r.description, r.url);
  const text = htmlToText(r.description || "");
  const { country } = splitLocation(r.candidate_required_location, "Remote");
  return withDetails({
    id: `remotive-${r.id}`,
    title: r.title.trim(),
    company: r.company_name.trim(),
    city: "Remote",
    country: country === "—" ? "Worldwide" : country,
    mode: "Remote",
    role: classifyRole(r.title, r.category),
    type: (r.job_type || "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) || "Full Time",
    pay: r.salary?.trim() || null,
    postedAt: new Date(r.publication_date).toISOString(),
    source: "Remotive",
    url: r.url,
    skills: extractSkills(text, r.tags),
    summary: summarize(text),
  }, r.description);
}

export async function fetchRemotive(limit = 150): Promise<Job[]> {
  const data = await getJSON<{ jobs: RemotiveJob[] }>(`https://remotive.com/api/remote-jobs?limit=${limit}`);
  return data.jobs.map(mapRemotive);
}
