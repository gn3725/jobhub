import type { Job } from "./types";

/** What the jobs list needs, without summaries. */
export type LiteJob = Omit<Job, "summary">;

export const toLite = ({ summary: _s, ...j }: Job): LiteJob => j;
