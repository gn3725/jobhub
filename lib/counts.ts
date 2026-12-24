/**
 * Saved job totals per country, place, field and work mode (job_counts) and per country and skill (job_skill_counts).
 * The crawl works them out once at its end; the website adds up a few small rows instead of counting jobs per visit.
 */
import { q } from "./db";
import type { Filters } from "./store";

/** Let every login that can read jobs (the website's) read a table of totals too. */
async function shareWithReaders(table: string) {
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

/** Count everything for this data version. The version the website is using now is kept until the next run. */
export async function buildCounts(version: string) {
  for (const t of TABLES) await q(t);
  const keep = "ver <> $1 and ver <> coalesce((select value from ingest_meta where key = 'data_version'), '')";
  for (const t of ["job_counts", "job_skill_counts"]) {
    await shareWithReaders(t).catch((e) => console.warn(`! Could not share ${t}: ${e instanceof Error ? e.message : e}`));
    await q(`delete from ${t} where ver = $1 or (${keep})`, [version]);
  }
  await q(
    `insert into job_skill_counts (ver, country, skill, n) select $1, country, s, count(*) from jobs cross join lateral unnest(skills) s where expired_at is null group by country, s`,
    [version],
  );
  await q(
    `insert into job_counts (ver, country, region, city, role, mode, n)
     select $1, country, coalesce(region, ''), city, role, mode, count(*) from jobs where expired_at is null group by country, coalesce(region, ''), city, role, mode`,
    [version],
  );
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
