import type { Job } from "./types";

/** What the jobs list needs, without summaries. */
export type LiteJob = Omit<Job, "summary" | "details" | "feed" | "firstSeen" | "lastSeen">;

export const toLite = ({ summary: _s, details: _d, feed: _f, firstSeen: _a, lastSeen: _b, ...j }: Job): LiteJob => j;
