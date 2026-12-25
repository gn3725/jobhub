/**
 * Saved job totals per country, place, field and work mode (job_counts) and per country and skill (job_skill_counts).
 * The crawl works them out once at its end; the website adds up a few small rows instead of counting jobs per visit.
 */
import { q } from "./db";
import { LEVEL_SQL, LEVELS, type Level } from "./level";
import type { Filters } from "./store";

/** Let every login that can read jobs (the website's) read a table of totals too. */
export async function shareWithReaders(table: string) {
  const rows = await q<{ who: string }>(
    `select distinct case when a.grantee = 0 then 'public' else quote_ident(r.rolname) end as who
     from pg_class c cross join lateral aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee
     where c.oid = to_regclass('jobs') and a.privilege_type = 'SELECT'
     union select quote_ident(tableowner) from pg_tables where tablename = 'jobs' and schemaname = current_schema()`,
  );
  for (const r of rows) await q(`grant select on ${table} to ${r.who}`);
}

/** Made here, not in db/schema.sql, so the "Save site counts" workflow can fill them without waiting for a crawl. */
const TABLES = [
  "create table if not exists job_counts (ver text not null, country text not null, region text not null, city text not null, role text not null, mode text not null, n int not null)",
  "create index if not exists job_counts_country on job_counts (ver, country)",
  "create table if not exists job_skill_counts (ver text not null, country text not null, skill text not null, n int not null)",
  "create index if not exists job_skill_counts_skill on job_skill_counts (ver, skill, country)",
];

/** Everything the site-wide totals are added up from, read in one pass (tallyJobs). */
export interface Tally {
  open: number;
  expired: number;
  /** Open, or closed in the last 30 days (the sitemap). */
  inSitemap: number;
  lastSeen: string | null;
  /** Open jobs per country, region, city, field and mode. */
  groups: { country: string; region: string | null; city: string; role: string; mode: string; n: number }[];
  /** Open jobs per skill and place, and how many of them are remote. */
  skills: { skill: string; country: string; region: string | null; city: string; n: number; remote: number }[];
  levels: { level: Level; country: string; n: number }[];
}

/** 8 MB at a time. */
const PAGES = 1000;
const TRIES = 6;

/**
 * Read the whole jobs table once, a few pages at a time in the order they lie on disk, and tally everything the site's
 * totals need. It replaces about ten full reads, and a dropped connection costs one small step, not the whole count.
 * (Jobs only change during the crawl, so the steps add up to one consistent picture.)
 */
export async function tallyJobs(log: (m: string) => void = () => {}, opts: { pages?: number; pause?: number } = {}): Promise<Tally> {
  const again = async <T>(what: string, fn: () => Promise<T>): Promise<T> => {
    for (let i = 1; ; i++) {
      try {
        return await fn();
      } catch (e) {
        if (i >= TRIES) throw e;
        log(`${what}: ${e instanceof Error ? e.message : e}. Trying again (${i})`);
        await new Promise((r) => setTimeout(r, opts.pause ?? 10_000 * i));
      }
    }
  };
  // The table itself, or each country's table once it is split. Reading by page range needs Postgres 14.
  const tables = await again("List", () =>
    q<{ t: string; pages: number; v: number }>(
      "select relid::regclass::text as t, ceil(pg_relation_size(relid) / current_setting('block_size')::numeric)::int as pages, current_setting('server_version_num')::int as v from (select relid from pg_partition_tree('jobs') where isleaf union select oid from pg_class where oid = 'jobs'::regclass and relkind = 'r') x",
    ),
  );
  const out: Tally = { open: 0, expired: 0, inSitemap: 0, lastSeen: null, groups: [], skills: [], levels: [] };
  const groups = new Map<string, Tally["groups"][number]>(), skills = new Map<string, Tally["skills"][number]>(), levels = new Map<string, Tally["levels"][number]>();
  const total = tables.reduce((a, t) => a + t.pages, 0);
  let done = 0, said = Date.now();
  for (const { t, pages, v } of tables) {
    const step = v >= 140000 ? opts.pages ?? PAGES : Math.max(pages, 1);
    for (let from = 0; from < pages; from += step) {
      const where = v >= 140000 ? `where ctid >= '(${from},0)'::tid and ctid < '(${from + step},0)'::tid` : "";
      const rows = await again(`Pages ${from}+ of ${t}`, () =>
        q<{ country: string; region: string | null; city: string; role: string; mode: string; skills: string[] | null; closed: boolean; recent: boolean; intern: boolean; entry: boolean; seen: string | null; n: number }>(
          `select country, region, city, role, mode, skills, expired_at is not null as closed, expired_at is null or expired_at > now() - interval '30 days' as recent,
             ${LEVEL_SQL.intern} as intern, ${LEVEL_SQL.entry} as entry, max(last_seen)::text as seen, count(*)::int as n
           from ${t} ${where} group by 1, 2, 3, 4, 5, 6, 7, 8, 9, 10`,
        ),
      );
      for (const r of rows) {
        if (r.seen && (!out.lastSeen || Date.parse(r.seen) > Date.parse(out.lastSeen))) out.lastSeen = r.seen;
        if (r.recent) out.inSitemap += r.n;
        if (r.closed) {
          out.expired += r.n;
          continue;
        }
        out.open += r.n;
        const place = `${r.country}\n${r.region ?? "\t"}\n${r.city}`;
        const g = `${place}\n${r.role}\n${r.mode}`;
        const had = groups.get(g);
        if (had) had.n += r.n;
        else groups.set(g, { country: r.country, region: r.region, city: r.city, role: r.role, mode: r.mode, n: r.n });
        for (const skill of r.skills ?? []) {
          const k = `${skill}\n${place}`;
          let s = skills.get(k);
          if (!s) skills.set(k, (s = { skill, country: r.country, region: r.region, city: r.city, n: 0, remote: 0 }));
          s.n += r.n;
          if (r.mode === "Remote") s.remote += r.n;
        }
        for (const level of LEVELS) {
          if (!r[level]) continue;
          const k = `${level}\n${r.country}`;
          let l = levels.get(k);
          if (!l) levels.set(k, (l = { level, country: r.country, n: 0 }));
          l.n += r.n;
        }
      }
      done += Math.min(step, pages - from);
      if (Date.now() - said > 60_000) {
        log(`Read ${Math.round((100 * done) / total)}% of the jobs`);
        said = Date.now();
      }
    }
  }
  return { ...out, groups: [...groups.values()], skills: [...skills.values()], levels: [...levels.values()] };
}

/** Add up a number per key. */
export function sumBy<T>(rows: T[], key: (r: T) => string, n: (r: T) => number): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + n(r));
  return m;
}

/** Save the totals for this data version. The version the website is using now is kept until the next run. */
export async function buildCounts(version: string, t: Tally) {
  for (const sql of TABLES) await q(sql);
  const keep = "ver <> $1 and ver <> coalesce((select value from ingest_meta where key = 'data_version'), '')";
  for (const table of ["job_counts", "job_skill_counts"]) {
    await shareWithReaders(table).catch((e) => console.warn(`! Could not share ${table}: ${e instanceof Error ? e.message : e}`));
    await q(`delete from ${table} where ver = $1 or (${keep})`, [version]);
  }
  const perSkill = [...sumBy(t.skills, (s) => `${s.country}\n${s.skill}`, (s) => s.n)].map(([k, n]) => ({ country: k.split("\n")[0], skill: k.split("\n")[1], n }));
  // job_counts last: the website uses the totals once it finds rows there.
  for (let i = 0; i < perSkill.length; i += 5000)
    await q("insert into job_skill_counts (ver, country, skill, n) select $1, country, skill, n from json_populate_recordset(null::job_skill_counts, $2::json)", [version, JSON.stringify(perSkill.slice(i, i + 5000))]);
  await q("insert into job_counts (ver, country, region, city, role, mode, n) select $1, country, coalesce(region, ''), city, role, mode, n from json_populate_recordset(null::job_counts, $2::json)", [version, JSON.stringify(t.groups)]);
}

/** Not built yet, or this login can't read them: the caller counts the jobs instead. Anything else is a real failure. */
const orNull = (e: unknown) => {
  if (["42P01", "42501"].includes((e as { code?: string }).code ?? "")) return null;
  throw e;
};

/** How many open jobs match, from the saved totals; null when they can't answer (word searches, closed jobs, levels). */
export async function savedCount(f: Filters, version: string): Promise<number | null> {
  if (!version || f.q || f.closed || f.level) return null;
  const params: unknown[] = [version];
  const where = ["ver = $1"];
  const add = (sql: string, v: unknown) => {
    params.push(v);
    where.push(sql.replaceAll("?", `$${params.length}`));
  };
  const on = (v?: string) => !!v && v !== "All";
  if (on(f.country)) add("country = ?", f.country);
  let table = "job_counts";
  if (f.skill) {
    if (on(f.mode) || on(f.role) || f.place || f.region || f.cities?.length) return null;
    table = "job_skill_counts";
    add("skill = ?", f.skill);
  }
  if (on(f.mode)) add("mode = ?", f.mode);
  if (on(f.role)) add("role = ?", f.role);
  if (f.place) add("(region = ? or city = ?)", f.place);
  if (f.region) add("region = ?", f.region);
  if (f.cities?.length) add("city = any(?::text[])", f.cities);
  const rows = await q<{ built: boolean; n: number }>(
    `select exists (select 1 from job_counts where ver = $1) as built, (select coalesce(sum(n), 0)::int from ${table} where ${where.join(" and ")}) as n`,
    params,
  ).catch(orNull);
  return rows?.[0]?.built ? rows[0].n : null;
}

/** Open jobs per state and city in one country; null when there are no saved totals for this version. */
export async function savedPlaces(country: string, version: string): Promise<{ region: string | null; city: string; n: number }[] | null> {
  if (!version) return null;
  const rows = await q<{ region: string | null; city: string; n: number }>(
    "select region, city, sum(n)::int as n from job_counts where ver = $1 and country = $2 group by region, city",
    [version, country],
  ).catch(orNull);
  return rows?.length ? rows : null;
}
