import type { Job } from "./types";

const key = (j: Job) => `${j.title}|${j.company}|${j.city}`.toLowerCase().replace(/[^a-z0-9|]/g, "");

/** Drop repeats of the same opening seen on several sources (keep the newest), drop stale ones, newest first. */
/** `max` keeps the newest openings so the site stays fast. */
export function mergeJobs(lists: Job[][], maxAgeDays = 45, now = Date.now(), max = Infinity): Job[] {
  const seen = new Map<string, Job>();
  for (const job of lists.flat()) {
    if (!job.url?.startsWith("https://")) continue;
    const age = (now - Date.parse(job.postedAt)) / 86400000;
    if (!(age <= maxAgeDays)) continue;
    const k = key(job);
    const prev = seen.get(k);
    if (!prev || prev.postedAt < job.postedAt) seen.set(k, job);
  }
  return [...seen.values()].sort((a, b) => b.postedAt.localeCompare(a.postedAt)).slice(0, max);
}
