/**
 * After the weekly crawl: tell search engines that use IndexNow (Bing, Yandex, Seznam, Naver) which pages changed.
 *
 *   npm run indexnow
 *
 * Sends the main listing pages, the remote pages, and every job page that is new or closed since the last crawl
 * (newest first, at most MAX_JOBS). A failure is logged and never fails the workflow.
 */
import { changedJobs } from "../lib/store";
import { roleCounts, countryCounts } from "../lib/browse";
import { countryPath, rolePath } from "../lib/seo";
import { remoteIndex, remoteIndexable, remotePath } from "../lib/remote";
import { submitIndexNow } from "../lib/indexnow";

/** Job pages per run. Search engines ask for changed pages only; a week of new jobs is usually well under this. */
const MAX_JOBS = 40000;
/** A little more than a week, so a late crawl doesn't leave a gap. */
const SINCE_DAYS = 8;

async function main() {
  const since = new Date(Date.now() - SINCE_DAYS * 86400_000);
  const [jobs, roles, countries, remote] = await Promise.all([changedJobs(since, MAX_JOBS), roleCounts(), countryCounts(), remoteIndex()]);
  const hubs = ["/", "/jobs", "/remote-jobs", ...roles.map((r) => rolePath(r.name)), ...countries.map((c) => countryPath(c.name)), ...remoteIndexable(remote).map(remotePath)];
  const paths = [...hubs, ...jobs.map((j) => `/jobs/${encodeURIComponent(j.id)}`)];
  console.log(`IndexNow: ${hubs.length} listing pages, ${jobs.filter((j) => !j.closed).length} new jobs, ${jobs.filter((j) => j.closed).length} closed jobs`);
  const statuses = await submitIndexNow(paths);
  console.log(`IndexNow responses: ${statuses.join(", ") || "none"}`);
}

main()
  .catch((e) => console.warn("IndexNow skipped:", e instanceof Error ? e.message : e))
  // The database pool would keep the process alive; the work is done.
  .finally(() => process.exit(0));
