// Lever Postings API (public, per company): https://github.com/lever/postings-api
import type { Job } from "../types";
import { classifyRole, detectMode, extractSkills, splitLocation, summarize } from "../normalize";
import { withDetails } from "../details";
import { getJSON } from "./http";

const slugName = (s: string) => s.replace(/[^a-z0-9]+/gi, " ").trim().replace(/\b\w/g, (c) => c.toUpperCase());

interface LeverPosting {
  id: string;
  text: string;
  hostedUrl: string;
  createdAt: number;
  descriptionPlain?: string;
  description?: string;
  lists?: { text: string; content: string }[];
  additional?: string;
  workplaceType?: "remote" | "hybrid" | "on-site" | "onsite" | "unspecified";
  categories: { location?: string; team?: string; commitment?: string; department?: string };
  country?: string;
  salaryRange?: { min: number; max: number; currency: string; interval: string };
}

/** Lever keeps the description, titled lists (e.g. "Responsibilities") and closing notes separately. */
const leverHtml = (l: LeverPosting) =>
  [l.description || l.descriptionPlain || "", ...(l.lists ?? []).map((x) => `<h3>${x.text}</h3><ul>${x.content}</ul>`), l.additional || ""].join("\n");

export function mapLever(l: LeverPosting, company: string): Job {
  const text = l.descriptionPlain || "";
  const wt = l.workplaceType;
  const mode = wt === "remote" ? "Remote" : wt === "hybrid" ? "Hybrid" : wt === "on-site" || wt === "onsite" ? "Onsite" : detectMode(l.text, l.categories.location);
  const { city, country, region } = splitLocation(l.categories.location, mode);
  const s = l.salaryRange;
  return withDetails({
    id: `lever-${l.id}`,
    title: l.text.trim(),
    company,
    city,
    ...(region ? { region } : {}),
    country: l.country && country === city ? l.country : country,
    mode,
    role: classifyRole(l.text, `${l.categories.team || ""} ${l.categories.department || ""}`),
    type: l.categories.commitment || "Full Time",
    pay: s ? `${s.currency} ${s.min.toLocaleString("en")}–${s.max.toLocaleString("en")} ${s.interval.replace("per-", "/ ")}` : null,
    postedAt: new Date(l.createdAt).toISOString(),
    source: `${company} careers (Lever)`,
    url: l.hostedUrl,
    skills: extractSkills(text),
    summary: summarize(text),
  }, leverHtml(l));
}

export async function fetchLever(site: string, company: string = slugName(site)): Promise<Job[]> {
  const data = await getJSON<LeverPosting[]>(`https://api.lever.co/v0/postings/${encodeURIComponent(site)}?mode=json`);
  return data.map((j) => mapLever(j, company));
}
