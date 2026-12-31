// The crawl's database steps, written so memory use stays flat however many jobs there are:
// jobs are saved as each source finishes, and the rest (closing removed jobs, dropping repeats,
// the size cap, skill counts) runs as SQL inside Postgres instead of on a list held in memory.
import type { Job } from "./types";
import { fromRow, jobsKey, lostConnection, moveCountries, q, toRow, upsertJobs } from "./db";
import { usdYearly, type SkillDetail } from "./skills";

const DAY = 86400000;

/** Start a crawl: forget which ids the last crawl saw. */
export async function startCrawl() {
  await q("truncate ingest_seen");
}

/**
 * Run a statement again if Postgres picked it to break a deadlock with another batch being saved at the same time, or
 * if the connection was lost: one lost save would otherwise end the whole source (all of Germany, for example).
 */
async function retry<T>(fn: () => Promise<T>, tries = 3, wait = Number(process.env.DB_RETRY_WAIT_MS) || 15_000): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e) {
      const lost = lostConnection(e) && !/deadlock|could not serialize/i.test(e instanceof Error ? e.message : String(e));
      if (i + 1 >= (lost ? 20 : tries) || !(lost || /deadlock|could not serialize/i.test(e instanceof Error ? e.message : String(e)))) throw e;
      if (lost) console.warn(`  Database connection lost (${e instanceof Error ? e.message : e}); trying again`);
      await new Promise((r) => setTimeout(r, lost ? wait : 200 * (i + 1)));
    }
  }
}

/**
 * Save jobs fetched in this crawl and note them as seen. A job already stored keeps its first-seen date and its
 * earliest posting date; one that had closed and is listed again opens again. A row is only rewritten when
 * something changed or its last-seen date is 3+ days old, so the table doesn't bloat from rewriting every row.
 */
export async function saveSeen(jobs: Job[], now: string) {
  // One copy per id (Postgres refuses to update the same row twice in one statement); sorted so batches
  // saved at the same time lock rows in the same order.
  const byId = new Map<string, Job>();
  for (const j of jobs) byId.set(j.id, j);
  const list = [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : 1)).map((j) => ({ ...j, expiredAt: undefined, firstSeen: now, lastSeen: now }));
  if (!list.length) return;
  const cols = Object.keys(toRow(list[0]));
  const keep = new Set(["id", "first_seen", "posted_at"]);
  // Lists without descriptions would wipe what lib/filldetails.ts read from the job's own page since the last crawl.
  const FILLED = new Set(["details", "summary", "skills", "pay"]);
  const filled = "excluded.details is null and jobs.details is not null and jobs.title = excluded.title";
  const set = [
    ...cols.filter((c) => !keep.has(c)).map((c) => `${c} = ${FILLED.has(c) ? `case when ${filled} then jobs.${c} else excluded.${c} end` : `excluded.${c}`}`),
    "first_seen = coalesce(jobs.first_seen, jobs.last_seen, excluded.first_seen)",
    "posted_at = least(jobs.posted_at, excluded.posted_at)",
  ].join(", ");
  const cmp = cols.filter((c) => !keep.has(c) && c !== "last_seen");
  const changed = `(${cmp.map((c) => `jobs.${c}`).join(",")}) is distinct from (${cmp.map((c) => `excluded.${c}`).join(",")}) or jobs.first_seen is null or excluded.posted_at < jobs.posted_at or jobs.last_seen is null or jobs.last_seen < excluded.last_seen - interval '3 days'`;
  const key = await jobsKey();
  for (let i = 0; i < list.length; i += 400) {
    const part = list.slice(i, i + 400);
    await retry(() => moveCountries(part));
    await retry(() => q(`insert into jobs (${cols.join(",")}) select ${cols.join(",")} from json_populate_recordset(null::jobs, $1::json) on conflict ${key} do update set ${set} where ${changed}`, [JSON.stringify(part.map(toRow))]));
    await retry(() => q("insert into ingest_seen (id) select unnest($1::text[]) on conflict do nothing", [part.map((j) => j.id)]));
  }
}

const notSeen = "not exists (select 1 from ingest_seen s where s.id = jobs.id)";

/**
 * Close jobs missing from this crawl: straight away when their feed was read in full, or when nobody has seen
 * them for `staleDays`. Returns the open ones we couldn't confirm, oldest first, so their links can be checked.
 */
export async function closeMissing(completeFeeds: string[], now: string, staleDays: number, verifyLimit: number) {
  const byFeed = await q<{ n: number }>(
    `with u as (update jobs set expired_at = $2 where expired_at is null and feed = any($1::text[]) and ${notSeen} returning 1) select count(*)::int as n from u`,
    [completeFeeds, now],
  );
  const stale = await q<{ n: number }>(
    `with u as (update jobs set expired_at = $1 where expired_at is null and coalesce(last_seen, posted_at) < $2 and ${notSeen} returning 1) select count(*)::int as n from u`,
    [now, new Date(Date.parse(now) - staleDays * DAY).toISOString()],
  );
  const [{ n: unconfirmed }] = await q<{ n: number }>(`select count(*)::int as n from jobs where expired_at is null and ${notSeen}`);
  const toVerify = await q<{ id: string; url: string }>(`select id, url from jobs where expired_at is null and ${notSeen} order by coalesce(last_seen, posted_at), id limit $1`, [verifyLimit]);
  return { closedByFeed: byFeed[0].n, closedStale: stale[0].n, unconfirmed, toVerify };
}

/** Delete closed jobs from feeds whose terms say a job must be removed once it is no longer listed. */
/** Delete the closed jobs of these feeds, or all of their jobs when `all` is set (for a feed that has been turned off). */
export async function deleteClosed(feeds: string[], all = false): Promise<number> {
  const [{ n }] = await q<{ n: number }>(`with d as (delete from jobs where feed = any($1::text[])${all ? "" : " and expired_at is not null"} returning 1) select count(*)::int as n from d`, [feeds]);
  return n;
}

export async function closeIds(ids: string[], now: string) {
  for (let i = 0; i < ids.length; i += 2000) await q("update jobs set expired_at = $2 where id = any($1::text[]) and expired_at is null", [ids.slice(i, i + 2000), now]);
}

/**
 * Re-tidy places and skills on jobs not fetched in this crawl, a page at a time, but only after the place or skill
 * rules changed (`version` is a hash of their code). Jobs fetched today were tidied on the way in.
 */
export async function retidy(version: string, fix: (j: Job) => Job) {
  const [meta] = await q<{ value: string }>("select value from ingest_meta where key = 'tidy_version'");
  if (meta?.value === version) return { checked: 0, changed: 0, skipped: true };
  let checked = 0, changed = 0;
  for (let last = ""; ; ) {
    const page = await q<Record<string, unknown> & { id: string; dkey: string | null }>(`select * from jobs where id > $1 and ${notSeen} order by id limit 2000`, [last]);
    const out: Job[] = [];
    for (const r of page) {
      const j = fromRow(r as never);
      const t = fix(j);
      if (r.dkey == null || t.city !== j.city || t.country !== j.country || (t.region ?? null) !== (j.region ?? null) || t.skills.join("|") !== j.skills.join("|")) out.push(t);
    }
    if (out.length) await upsertJobs(out);
    checked += page.length;
    changed += out.length;
    if (page.length < 2000) break;
    last = page[page.length - 1].id;
  }
  await q("insert into ingest_meta (key, value) values ('tidy_version', $1) on conflict (key) do update set value = excluded.value", [version]);
  return { checked, changed, skipped: false };
}

/**
 * Tidy-up after a crawl, all inside Postgres: drop open jobs older than `maxAgeDays` and closed ones older than
 * `keepExpiredDays`, keep one copy of an opening listed on several sources (an open copy beats a closed one, then the
 * newest), and keep at most `max` jobs (open ones first, newest first). The newest `protect` jobs of each country go
 * last, so when room runs out it is Germany and the United States that give way, not a country with 2,000 jobs.
 */
export async function prune(now: string, o: { maxAgeDays: number; keepExpiredDays: number; max: number; protect?: number }) {
  const t = Date.parse(now);
  const count = async (sql: string, p: unknown[] = []) => (await q<{ n: number }>(`with d as (${sql} returning 1) select count(*)::int as n from d`, p))[0].n;
  const old = await count("delete from jobs where expired_at is null and posted_at < $1", [new Date(t - o.maxAgeDays * DAY).toISOString()]);
  const closed = await count("delete from jobs where expired_at < $1", [new Date(t - o.keepExpiredDays * DAY).toISOString()]);
  const repeats = await count(
    `delete from jobs j using (
       select id, country from (
         select id, country, row_number() over (partition by dkey order by (expired_at is null) desc, posted_at desc, id) as rn
         from jobs where dkey in (select dkey from jobs where dkey is not null group by dkey having count(*) > 1)
       ) x where rn > 1
     ) d where j.id = d.id and j.country = d.country`,
  );
  const newest = "(case when expired_at is null then posted_at else expired_at end) desc, id";
  const [{ n: stored }] = await q<{ n: number }>("select count(*)::int as n from jobs");
  const overCap = stored <= o.max ? 0 : await count(
    `delete from jobs j using (
       select id, country from (
         select id, country, expired_at, posted_at, row_number() over (partition by country, (expired_at is not null) order by ${newest}) as rn from jobs
       ) x order by (expired_at is not null), (rn > $2), ${newest} offset $1
     ) d where j.id = d.id and j.country = d.country`,
    [o.max, o.protect ?? 0],
  );
  const [s] = await q<{ open: number; expired: number; fresh: number }>(
    "select count(*) filter (where expired_at is null)::int as open, count(*) filter (where expired_at is not null)::int as expired, count(*) filter (where first_seen = $1)::int as fresh from jobs",
    [now],
  );
  return { old, closed, repeats, overCap, ...s };
}

/** The newest jobs, for the small backup file the site falls back to when the database is down. */
export async function newestJobs(n: number): Promise<Job[]> {
  return (await q("select * from jobs order by posted_at desc, id limit $1", [n])).map((r) => fromRow(r as never));
}

export type SkillMonth = { jobs: number; skills: Record<string, number>; info: Record<string, SkillDetail> };

/**
 * This month's skill counts and who hires for each skill (same shape as recordSkillStats in lib/skills.ts),
 * counted by Postgres so the crawl never loads every job. Skills asked for together are counted on a sample
 * of about 200,000 jobs when there are more, and scaled up.
 */
export async function skillMonthFromDb(): Promise<SkillMonth> {
  const open = "expired_at is null";
  const [{ n: jobs }] = await q<{ n: number }>(`select count(*)::int as n from jobs where ${open}`);
  const counts = await q<{ s: string; n: number; remote: number }>(
    `select s, count(*)::int as n, count(*) filter (where mode = 'Remote')::int as remote from jobs cross join lateral unnest(skills) s where ${open} group by s`,
  );
  const top = (expr: string, n: number, from = `jobs cross join lateral unnest(skills) s where ${open}`) =>
    q<{ s: string; k: string; n: number }>(
      `select s, k, n from (
         select s, k, count(*)::int as n, row_number() over (partition by s order by count(*) desc, k) as r
         from (select s, ${expr} as k from ${from}) t where k is not null and k <> '' and k <> '—' group by s, k
       ) x where r <= ${n}`,
    );
  const every = Math.max(1, Math.ceil(jobs / 200000));
  const [roles, companies, countries, paired] = await Promise.all([
    top("role", 4),
    top("company", 8),
    top("case when mode = 'Remote' and (country = 'Worldwide' or country = '' or country is null) then 'Remote (anywhere)' else country end", 6),
    top("o", 6, `jobs cross join lateral unnest(skills) s cross join lateral unnest(skills) o where ${open} and s <> o${every > 1 ? ` and abs(hashtext(id)) % ${every} = 0` : ""}`),
  ]);
  const pay = new Map<string, number[]>();
  for (let last = ""; ; ) {
    const page = await q<{ id: string; skills: string[]; pay: string }>(`select id, skills, pay from jobs where ${open} and pay is not null and (pay like '%$%' or pay like '%USD%') and id > $1 order by id limit 20000`, [last]);
    for (const r of page) {
      const usd = usdYearly(r.pay);
      if (usd) for (const s of r.skills) (pay.get(s) ?? pay.set(s, []).get(s)!).push(usd);
    }
    if (page.length < 20000) break;
    last = page[page.length - 1].id;
  }
  const group = (rows: { s: string; k: string; n: number }[], scale = 1) => {
    const m = new Map<string, [string, number][]>();
    for (const r of rows.sort((a, b) => b.n - a.n || a.k.localeCompare(b.k))) (m.get(r.s) ?? m.set(r.s, []).get(r.s)!).push([r.k, r.n * scale]);
    return m;
  };
  const R = group(roles), C = group(companies), K = group(countries), P = group(paired, every);
  const skills: Record<string, number> = {};
  const info: Record<string, SkillDetail> = {};
  for (const c of counts) {
    skills[c.s] = c.n;
    const p = (pay.get(c.s) ?? []).sort((x, y) => x - y);
    info[c.s] = {
      roles: R.get(c.s) ?? [], companies: C.get(c.s) ?? [], countries: K.get(c.s) ?? [], paired: P.get(c.s) ?? [], n: c.n, remote: c.remote,
      ...(p.length >= 5 ? { payUsd: { median: Math.round(p[Math.floor(p.length / 2)] / 1000) * 1000, jobs: p.length } } : {}),
    };
  }
  return { jobs, skills, info };
}

/** The old single table kept from before the country split. It never grows, and old job links still read it. */
const OLD_TABLE = "jobs_before_split";

/** Size of this database in MB, without the old table, so that table never makes the crawl delete current jobs. */
export async function dbSizeMb(): Promise<number> {
  const [{ mb }] = await q<{ mb: number }>(
    "select round((pg_database_size(current_database()) - coalesce(pg_total_relation_size(to_regclass($1)), 0)) / 1048576.0)::int as mb",
    [OLD_TABLE],
  ).catch(() => [{ mb: -1 }]);
  return mb;
}
