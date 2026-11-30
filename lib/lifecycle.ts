import type { Job } from "./types";

/** How one feed did this run. `complete` means we got every opening it lists, not just the newest few. */
export interface FeedStatus {
  ok: boolean;
  complete: boolean;
}

export interface ReconcileOptions {
  /** A job not seen for this many days (and not confirmed open) is treated as removed. */
  staleDays?: number;
  /** Expired jobs stay on the site this many days, then are dropped. */
  keepExpiredDays?: number;
}

const DAY = 86400000;

/**
 * Combine yesterday's jobs with today's fetch.
 * - Jobs fetched today are open (lastSeen = now). If one had expired and is back, it is open again.
 * - A job missing today is marked expired when its feed was read in full without errors,
 *   or when nobody has seen it for `staleDays`. Otherwise it stays open and is returned in
 *   `toVerify`, so the caller can check its link.
 * - Expired jobs are kept for `keepExpiredDays`, then dropped.
 */
export function reconcile(prev: Job[], fresh: Job[], feeds: Map<string, FeedStatus>, now: string, opts: ReconcileOptions = {}): { jobs: Job[]; toVerify: Job[] } {
  const staleDays = opts.staleDays ?? 21;
  const keepExpiredDays = opts.keepExpiredDays ?? 30;
  const t = Date.parse(now);
  const before = new Map(prev.map((j) => [j.id, j]));
  const jobs: Job[] = [];
  const toVerify: Job[] = [];
  const seen = new Set<string>();

  for (const j of fresh) {
    if (seen.has(j.id)) continue;
    seen.add(j.id);
    const old = before.get(j.id);
    const { expiredAt: _e, ...rest } = j;
    jobs.push({
      ...rest,
      postedAt: old && old.postedAt < j.postedAt ? old.postedAt : j.postedAt,
      firstSeen: old?.firstSeen ?? old?.lastSeen ?? now,
      lastSeen: now,
    });
  }

  for (const j of prev) {
    if (seen.has(j.id)) continue;
    seen.add(j.id);
    if (j.expiredAt) {
      if (t - Date.parse(j.expiredAt) <= keepExpiredDays * DAY) jobs.push(j);
      continue;
    }
    const feed = j.feed ? feeds.get(j.feed) : undefined;
    const lastSeen = Date.parse(j.lastSeen ?? j.postedAt);
    if ((feed?.ok && feed.complete) || !(t - lastSeen <= staleDays * DAY)) {
      jobs.push({ ...j, expiredAt: now });
    } else {
      jobs.push(j);
      toVerify.push(j);
    }
  }
  return { jobs, toVerify };
}

/** Mark the given ids expired. */
export function expire(jobs: Job[], ids: Set<string>, now: string): Job[] {
  return jobs.map((j) => (ids.has(j.id) && !j.expiredAt ? { ...j, expiredAt: now } : j));
}
