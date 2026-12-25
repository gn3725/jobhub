/**
 * Brings back jobs from the table kept from before the country split (jobs_before_split) that the last crawl didn't
 * find, a few megabytes at a time. Only jobs that are probably still open: open in the old table, seen in the last 21
 * days, not a repeat of a job that is already there, and not from a company board the crawl has just read, because a
 * job missing from such a board is closed. With `add` off it only counts.
 */
import type { PoolClient } from "pg";
import { db, lostConnection } from "./db";

const NOTE = "fill_progress";
export interface FillOptions {
  add: boolean;
  log?: (m: string) => void;
  pages?: number;
  rest?: number;
  retryWait?: number;
  /** Stop adding at this many jobs. */
  max?: number;
}
export async function fillFromOldTable(o: FillOptions): Promise<{ found: number; countries: Record<string, number> }> {
  const log = o.log ?? (() => {});
  const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
  const step = async <T>(fn: (c: PoolClient) => Promise<T>): Promise<T> => {
    for (let i = 1; ; i++) {
      let c: PoolClient | null = null;
      try {
        c = await db().connect();
        await c.query("begin");
        const r = await fn(c);
        await c.query("commit");
        c.release();
        return r;
      } catch (e) {
        c?.release(true);
        if (!lostConnection(e) || i >= 40) throw e;
        log(`${(e as Error).message}. Trying again (${i})`);
        await wait(o.retryWait ?? 20);
      }
    }
  };
  const start = await step(async (c) => {
    const pages = (await c.query("select ceil(pg_relation_size('jobs_before_split') / current_setting('block_size')::numeric)::int as n")).rows[0].n as number;
    const feeds = (await c.query("select distinct feed from jobs where feed like '%:%'")).rows.map((r) => r.feed as string);
    const cols = (await c.query("select string_agg(quote_ident(attname), ', ' order by attnum) as x from pg_attribute where attrelid = 'jobs_before_split'::regclass and attnum > 0 and not attisdropped and attgenerated = ''")).rows[0].x as string;
    const note = o.add ? (await c.query("select value from ingest_meta where key = $1", [NOTE])).rows[0]?.value : null;
    return { pages, feeds, cols, note: note ? (JSON.parse(note) as { next: number; found: number }) : null };
  });
  log(`${start.pages} pages to read, ${start.feeds.length} company boards were just read${start.note ? `, carrying on at page ${start.note.next}` : ""}`);
  let { next, found } = start.note ?? { next: 0, found: 0 };
  const countries: Record<string, number> = {};
  const pick = `from jobs_before_split o where o.ctid >= $2::tid and o.ctid < $3::tid and o.expired_at is null
    and coalesce(o.last_seen, o.posted_at) > now() - interval '21 days' and o.posted_at > now() - interval '90 days' and not (o.feed is not null and o.feed = any($1::text[]))
    and not exists (select 1 from ingest_seen s where s.id = o.id)
    and not exists (select 1 from jobs j where j.country = o.country and j.id = o.id)
    and (o.dkey is null or not exists (select 1 from jobs j where j.country = o.country and j.dkey = o.dkey))`;
  let said = Date.now();
  while (next < start.pages && found < (o.max ?? Infinity)) {
    const t = Date.now();
    const to = next + (o.pages ?? 500);
    const p = [start.feeds, `(${next},0)`, `(${to},0)`];
    const rows = await step(async (c) => {
      if (!o.add) return (await c.query(`select o.country, count(*)::int as n ${pick} group by 1`, p)).rows;
      // Saved in the same step as the jobs, so a repeated step adds nothing twice.
      const r = (await c.query(`with a as (insert into jobs (${start.cols}) select ${start.cols.split(", ").map((x) => `o.${x}`).join(", ")} ${pick} on conflict do nothing returning country) select country, count(*)::int as n from a group by 1`, p)).rows;
      const n = r.reduce((s, x) => s + x.n, 0);
      await c.query("insert into ingest_meta (key, value) values ($1, $2) on conflict (key) do update set value = excluded.value", [NOTE, JSON.stringify({ next: to, found: found + n })]);
      return r;
    });
    for (const r of rows as { country: string; n: number }[]) {
      countries[r.country] = (countries[r.country] ?? 0) + r.n;
      found += r.n;
    }
    next = to;
    if (Date.now() - said > 60_000 || next >= start.pages) {
      log(`${Math.min(100, Math.round((100 * next) / start.pages))}% read, ${found} jobs ${o.add ? "added" : "could be added"}`);
      said = Date.now();
    }
    await wait(Math.min(10, ((Date.now() - t) / 1000) * (o.rest ?? 0.5)));
  }
  if (o.add) await step((c) => c.query("delete from ingest_meta where key = $1", [NOTE]));
  return { found, countries };
}
