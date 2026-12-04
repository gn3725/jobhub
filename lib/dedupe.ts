import type { Job } from "./types";

/** One key per opening: the same title, company and city on several sources is one job. The database keeps it in `dkey`. */
export const dedupeKey = (j: Pick<Job, "title" | "company" | "city">) => `${j.title}|${j.company}|${j.city}`.toLowerCase().replace(/[^a-z0-9|]/g, "");
const better = (a: Job, b: Job) => (!a.expiredAt !== !b.expiredAt ? !a.expiredAt : a.postedAt > b.postedAt);

/**
 * Drop repeats of the same opening seen on several sources (an open copy beats an expired one,
 * then the newest wins), drop open jobs posted more than `maxAgeDays` ago, newest first.
 * `max` keeps the site fast: open jobs are kept before expired ones.
 */
export function mergeJobs(lists: Job[][], maxAgeDays = 45, now = Date.now(), max = Infinity): Job[] {
  const seen = new Map<string, Job>();
  for (const job of lists.flat()) {
    if (!job.url?.startsWith("https://")) continue;
    const age = (now - Date.parse(job.postedAt)) / 86400000;
    if (!job.expiredAt && !(age <= maxAgeDays)) continue;
    const k = dedupeKey(job);
    const prev = seen.get(k);
    if (!prev || better(job, prev)) seen.set(k, job);
  }
  const all = [...seen.values()];
  const open = all.filter((j) => !j.expiredAt).sort((a, b) => b.postedAt.localeCompare(a.postedAt));
  const expired = all.filter((j) => j.expiredAt).sort((a, b) => b.expiredAt!.localeCompare(a.expiredAt!));
  return [...open, ...expired].slice(0, max).sort((a, b) => b.postedAt.localeCompare(a.postedAt));
}
