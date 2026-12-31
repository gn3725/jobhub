// Which pages have enough of their own to be worth a place in Google, and to carry ads.
// Google AdSense turned the site down for "low value content": most job pages held one sentence made from the title,
// because the source gives no description. Those pages stay on the site and in search here, but tell search engines
// not to list them ("noindex") and load no ad code. Pages with a real description are listed as before.
import type { Job } from "./types";
import { cleanSummary } from "./jobmeta";

/** Letters of real description (summary and key points) a job page needs. Real ones have about 1,000; made-up ones under 150. */
export const RICH_CHARS = 400;

export function isRichJob(job: Pick<Job, "summary" | "company" | "details">): boolean {
  const points = (job.details ?? []).reduce((n, s) => n + s.items.reduce((a, i) => a + i.length, 0), 0);
  return cleanSummary(job.summary, job.company).length + points >= RICH_CHARS;
}

/**
 * The same rule for the database, for the sitemaps. It counts the key points as stored (with their JSON punctuation),
 * so the bar is higher: a job it picks also passes isRichJob. The index jobs_rich_posted in db/schema.sql must match exactly.
 */
export const RICH_SQL = "length(summary) + coalesce(length(details::text), 0) >= 700";
