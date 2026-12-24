// Postgres storage (AWS RDS or any standard Postgres) over node-postgres.
// Used when DATABASE_URL is set; otherwise the site falls back to data/jobs.json.
// Remote databases are reached over SSL. Set DB_SSL_CA to the RDS certificate bundle (global-bundle.pem) to also verify the server.
import { readFileSync } from "node:fs";
import { Pool, type ClientBase } from "pg";
import { attachDatabasePool } from "@vercel/functions";
import type { Job, JobSection, Role, WorkMode } from "./types";
import type { LiteJob } from "./lite";
import { dedupeKey } from "./dedupe";

/**
 * Accept the connection string the way people tend to copy it: with `DATABASE_URL=` in front,
 * inside quotes, or as a `psql '...'` command. Returns "" if there's no postgres URL in it.
 */
export function cleanDbUrl(raw: string | undefined): string {
  const m = (raw || "").match(/postgres(?:ql)?:\/\/[^\s'"`]+/);
  return m ? m[0] : "";
}

/**
 * On Vercel the database is used only when USE_DB_ON_VERCEL=1. The private RDS can't be reached from there, so until the
 * site has moved to Supabase (docs/move-to-vercel-supabase.md) Vercel builds use data/jobs.json.
 */
const vercelWithoutDb = () => !!process.env.VERCEL && !process.env.USE_DB_ON_VERCEL;
export const hasDb = () => runner !== null || (!vercelWithoutDb() && !!cleanDbUrl(process.env.DATABASE_URL));

let pool: Pool | null = null;
/** True inside the running website (Next.js sets NEXT_RUNTIME), false for the crawler and scripts. */
export const isWebsite = (env: Record<string, string | undefined> = process.env) => !!env.NEXT_RUNTIME && !(Number(env.DB_QUERY_TIMEOUT_MS) > 0);
/** Read the RDS certificate bundle. If it can't be read (wrong path, no permission), say so loudly and still connect
 *  over SSL without verifying the server, instead of failing every query and quietly showing the backup jobs file. */
export function readCa(file: string | undefined, read: (f: string) => string = (f) => readFileSync(f, "utf8")): string | undefined {
  if (!file) return undefined;
  // Vercel has no place for a certificate file: there the setting holds the certificate's text itself.
  if (file.includes("-----BEGIN CERTIFICATE-----")) return file.replace(/\\n/g, "\n");
  try {
    return read(file);
  } catch (e) {
    console.error(`DB_SSL_CA could not be read (${e instanceof Error ? e.message : e}); connecting with SSL but without certificate checks. Fix the path or file permissions.`);
    return undefined;
  }
}
/**
 * Supabase's shared pooler. Port 6543 (transaction mode, for the website) hands the connection to someone else after every
 * query, so nothing may be set "for the session" there. Port 5432 (session mode) is for the crawler and scripts.
 */
export const isSupabasePooler = (url: string) => /@[^/@]*\.pooler\.supabase\.com(:|\/|$)/.test(url);

/** Any Supabase address, pooled or direct. */
export const isSupabase = (url: string) => /@[^/@]*\.supabase\.(com|co)(:|\/|$)/.test(url);

/** Connection limits. On EC2 one long-lived server holds 12; on Vercel each running copy of the site has its own few. */
export const poolMax = (site: boolean, env: Record<string, string | undefined> = process.env) => Number(env.DB_POOL_MAX) || (site ? (env.VERCEL ? 4 : 12) : 5);

export function db() {
  const url = cleanDbUrl(process.env.DATABASE_URL);
  if (!url) throw new Error("DATABASE_URL is not set");
  if (pool) return pool;
  const ca = readCa(process.env.DB_SSL_CA);
  const local = /@(localhost|127\.0\.0\.1)(:|\/)/.test(url);
  const site = isWebsite();
  const pooler = isSupabasePooler(url);
  const statementMs = site ? Number(process.env.DB_STATEMENT_TIMEOUT_MS) || 25_000 : 0;
  pool = new Pool({
    // SSL comes from the settings below, not from ?sslmode= in the URL.
    connectionString: url.replace(/([?&])sslmode=[^&]*&?/, "$1").replace(/[?&]$/, ""),
    ssl: local ? undefined : ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false },
    // The website gets more connections: Googlebot asks for many pages at once, and with 5 they queued behind each other.
    max: poolMax(site),
    // On Vercel give connections back quickly, so copies of the site that are no longer busy don't hold the database's few.
    idleTimeoutMillis: process.env.VERCEL ? 5_000 : 30_000,
    // Notice a connection that died silently (network blip, RDS failover) instead of waiting on it forever.
    keepAlive: true,
    // A page that can't get a connection in 15 s should fail (the last good copy keeps being served) rather than hang for a minute.
    connectionTimeoutMillis: Number(process.env.DB_CONNECT_TIMEOUT_MS) || (site ? 15_000 : 60_000),
    // Website only: a page query that runs past 25 s is stopped in the database, so one runaway query can't hold
    // connections and slow every other page. The crawler and scripts (index builds) have no such limit.
    // Through Supabase's pooler the limit comes from the website's own login instead (scripts/copy-db.ts sets it).
    ...(statementMs > 0 && !pooler ? { options: `-c statement_timeout=${statementMs}` } : {}),
    // The crawler sets this so one stuck query fails (and the run moves on) instead of freezing the whole run.
    // The website leaves it unset: its page queries can be slow on a big table and must not fail.
    ...(Number(process.env.DB_QUERY_TIMEOUT_MS) > 0 ? { query_timeout: Number(process.env.DB_QUERY_TIMEOUT_MS) } : {}),
    allowExitOnIdle: true, // let scripts (ingest, db:setup) exit as soon as they finish
    // Supabase stops any query after 2 minutes unless told otherwise; the crawl's clean-up and index builds take longer.
    ...(isSupabase(url) && !site ? { onConnect: async (c: ClientBase) => void (await c.query("set statement_timeout = 0")) } : {}),
  });
  // Vercel pauses a copy of the site between visits: this closes its idle connections first, so none are left dangling.
  if (process.env.VERCEL) attachDatabasePool(pool);
  return pool;
}
type Runner = (text: string, params: unknown[]) => Promise<unknown[]>;
let runner: Runner | null = null;
/** Tests can point queries at a local Postgres. */
export const setRunner = (r: Runner | null) => (runner = r);
export const q = <T = Record<string, unknown>>(text: string, params: unknown[] = []) =>
  (runner ? runner(text, params) : db().query(text, params).then((r) => r.rows)) as Promise<T[]>;
/** Like q, but gives up after `ms` (for the search box, so it can say "try again" instead of hanging). Only searches
 *  use this: page queries like the home page totals can be slow on a big table and must not fail. */
export async function qTimed<T = Record<string, unknown>>(text: string, params: unknown[], ms: number): Promise<T[]> {
  if (runner) return (await runner(text, params)) as T[];
  const c = await db().connect();
  let broken: Error | undefined;
  try {
    // The limit lives inside a transaction, so it can't leak into the next query (or another visitor's, on a shared pooler).
    await c.query("begin read only");
    await c.query(`set local statement_timeout = ${Math.max(1, Math.round(ms))}`);
    const { rows } = await c.query(text, params);
    await c.query("commit");
    return rows as T[];
  } catch (e) {
    await c.query("rollback").catch((r: Error) => (broken = r));
    throw e;
  } finally {
    c.release(broken);
  }
}
export const isTimeout = (e: unknown) => (e as { code?: string }).code === "57014" || /query read timeout|timeout/i.test(e instanceof Error ? e.message : "");

type Row = {
  id: string; title: string; company: string; city: string; region?: string | null; country: string; mode: string; role: string; type: string; pay: string | null;
  posted_at: string | Date; source: string; feed: string | null; url: string; skills: string[]; summary?: string; details?: JobSection[] | null;
  first_seen: string | Date | null; last_seen: string | Date | null; expired_at: string | Date | null;
};
const iso = (v: string | Date | null | undefined) => (v == null ? undefined : new Date(v).toISOString());

export function fromRow(r: Row): Job {
  return {
    id: r.id, title: r.title, company: r.company, city: r.city, ...(r.region ? { region: r.region } : {}), country: r.country, mode: r.mode as WorkMode, role: r.role as Role, type: r.type, pay: r.pay,
    postedAt: iso(r.posted_at)!, source: r.source, url: r.url, skills: r.skills ?? [], summary: r.summary ?? "", ...(r.details?.length ? { details: r.details } : {}),
    ...(r.feed ? { feed: r.feed } : {}), ...(r.first_seen ? { firstSeen: iso(r.first_seen) } : {}), ...(r.last_seen ? { lastSeen: iso(r.last_seen) } : {}), ...(r.expired_at ? { expiredAt: iso(r.expired_at) } : {}),
  };
}
export const searchText = (j: Job) => [j.title, j.company, j.city, j.region ?? "", j.country, j.role, ...j.skills].join(" ").toLowerCase();
export function toRow(j: Job) {
  return {
    id: j.id, title: j.title, company: j.company, city: j.city, region: j.region ?? null, country: j.country, mode: j.mode, role: j.role, type: j.type, pay: j.pay,
    posted_at: j.postedAt, source: j.source, feed: j.feed ?? null, url: j.url, skills: j.skills, summary: j.summary, details: j.details ?? null,
    first_seen: j.firstSeen ?? null, last_seen: j.lastSeen ?? null, expired_at: j.expiredAt ?? null, search: searchText(j), dkey: dedupeKey(j),
  };
}

export const LITE_COLS = "id,title,company,city,region,country,mode,role,type,pay,posted_at,source,url,skills,expired_at,null as feed,null as first_seen,null as last_seen";
export const toLiteRow = (r: Row): LiteJob => {
  const { summary: _s, details: _d, feed: _f, firstSeen: _a, lastSeen: _b, ...j } = fromRow(r);
  return j;
};

/** Create tables and indexes if they don't exist yet. */
export async function setupSchema(sqlText: string) {
  for (const stmt of sqlText.replace(/--.*$/gm, "").split(";").map((s) => s.trim()).filter(Boolean)) {
    // Indexes only make things faster: if one can't be made (e.g. the login doesn't own the table), carry on without it.
    if (/^create index/i.test(stmt)) await q(stmt).catch((e) => console.warn(`! Skipped index: ${e instanceof Error ? e.message : e}`));
    // A login that doesn't own the table or a function (e.g. the website's) can't change them: the crawl's login does.
    else await q(stmt).catch((e) => {
      if ((e as { code?: string }).code !== "42501") throw e;
      console.warn(`! Skipped (this login doesn't own it): ${stmt.split("\n")[0].slice(0, 80)}`);
    });
  }
}

/** Insert or update jobs, 400 at a time. */
export async function upsertJobs(jobs: Job[]) {
  const cols = Object.keys(toRow(jobs[0] ?? ({ skills: [] } as unknown as Job)));
  const set = cols.filter((c) => c !== "id").map((c) => `${c} = excluded.${c}`).join(", ");
  // Rewrite a row only when something changed, or its "last seen" date is 3+ days old. Every rewrite leaves an old
  // copy behind until Postgres cleans up, so rewriting all rows twice a day was filling the free 512 MB.
  const cmp = cols.filter((c) => c !== "id" && c !== "last_seen");
  const changed = `(${cmp.map((c) => `jobs.${c}`).join(",")}) is distinct from (${cmp.map((c) => `excluded.${c}`).join(",")}) or jobs.last_seen is null or jobs.last_seen < excluded.last_seen - interval '3 days'`;
  for (let i = 0; i < jobs.length; i += 400) {
    const batch = JSON.stringify(jobs.slice(i, i + 400).map(toRow));
    await q(`insert into jobs (${cols.join(",")}) select ${cols.join(",")} from json_populate_recordset(null::jobs, $1::json) on conflict (id) do update set ${set} where ${changed}`, [batch]);
  }
}

export async function deleteJobs(ids: string[]) {
  for (let i = 0; i < ids.length; i += 2000) await q("delete from jobs where id = any($1::text[])", [ids.slice(i, i + 2000)]);
}
