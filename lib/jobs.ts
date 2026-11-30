import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Job } from "./types";
import { sampleJobs } from "./sample";
import { tidyPlace } from "./places";

export interface JobData {
  updatedAt: string | null;
  isSample: boolean;
  jobs: Job[];
}

let cache: JobData | null = null;

/** Jobs written by `npm run ingest`, or sample data when none have been fetched yet. Server only. */
export function getJobData(): JobData {
  if (cache) return cache;
  const file = path.join(process.cwd(), "data/jobs.json");
  if (existsSync(file)) {
    const raw = JSON.parse(readFileSync(file, "utf8")) as { updatedAt: string; jobs: Job[] };
    // Re-tidy places so files written before state/province support read cleanly too.
    if (raw.jobs?.length) return (cache = { updatedAt: raw.updatedAt, isSample: false, jobs: raw.jobs.map(tidyPlace) });
  }
  return (cache = { updatedAt: null, isSample: true, jobs: sampleJobs() });
}

export const getJob = (id: string) => getJobData().jobs.find((j) => j.id === id);

export function similarJobs(job: Job, n = 3): Job[] {
  return getJobData()
    .jobs.filter((x) => x.id !== job.id && !x.expiredAt && (x.role === job.role || x.skills.some((s) => job.skills.includes(s))))
    .slice(0, n);
}
