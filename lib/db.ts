// Postgres storage (AWS RDS or any standard Postgres) over node-postgres.
// Used when DATABASE_URL is set; otherwise the site falls back to data/jobs.json.
// Remote databases are reached over SSL. Set DB_SSL_CA to the RDS certificate bundle (global-bundle.pem) to also verify the server.
import { readFileSync } from "node:fs";
import { Pool } from "pg";
import type { Job, JobSection, Role, WorkMode } from "./types";
import type { LiteJob } from "./lite";
import { dedupeKey } from "./dedupe";
import { companyName, tidyPay } from "./format";

/**
 * Accept the connection string the way people tend to copy it: with `DATABASE_URL=` in front,
 * inside quotes, or as a `psql '...'` command. Returns "" if there's no postgres URL in it.
 */
export function cleanDbUrl(raw: string | undefined): string {
  const m = (raw || "").match(/postgres(?:ql)?:\/\/[^\s'"`]+/);
  return m ? m[0] : "";
}

/**
 * Vercel builds of this repo are leftovers (the site runs on EC2, and vercel.app redirects there): they can't reach
 * the private RDS database, so they use data/jobs.json, as before. USE_DB_ON_VERCEL=1 turns the database back on there.
 */
const vercelWithoutDb = () => !!process.env.VERCEL && !process.env.USE_DB_ON_VERCEL;
/**
 * `next build` never uses the database, so a deploy can't fail because the database is slow or down. It makes its pages
 * from data/jobs.json only to check that they render: the running site never serves them, because cache-handler.cjs
 * starts empty and doesn't read the build's pages. Every page is made from the database on its first visit.
 */
const building = () => process.env.NEXT_PHASE === "phase-production-build";
export const hasDb = () => runner !== null || (!vercelWithoutDb() && !building() && !!cleanDbUrl(process.env.DATABASE_URL));

let pool: Pool | null = null;
/** True inside the running website (Next.js sets NEXT_RUNTIME), false for the crawler and scripts. */
export const isWebsite = (env: Record<string, string | undefined> = process.env) => !!env.NEXT_RUNTIME && !(Number(env.DB_QUERY_TIMEOUT_MS) > 0);
/** Read the RDS certificate bundle. If it can't be read (wrong path, no permission), say so loudly and still connect
 *  over SSL without verifying the server, instead of failing every query and quietly showing the backup jobs file. */
export function readCa(file: string | undefined, read: (f: string) => string = (f) => readFileSync(f, "utf8")): string | undefined {
  if (!file) return undefined;
  try {
    return read(file);
  } catch (e) {
    console.error(`DB_SSL_CA could not be read (${e instanceof Error ? e.message : e}); connecting with SSL but without certificate checks. Fix the path or file permissions.`);
    return undefined;
  }
}
/**
 * Notice within about 20 seconds that a connection died silently (network blip, database restart). Without the delay
 * Linux only starts checking after two hours, and everything waiting on that connection hangs until then.
 */
export const KEEP_ALIVE = { keepAlive: true, keepAliveInitialDelayMillis: 10_000 };
/** Errors that mean "the connection is gone or the server is too busy", not "this SQL is wrong". */
export function lostConnection(e: unknown): boolean {
  const { code, message } = e as { code?: string; message?: string };
  return !code ? /connect|terminat|timeout|closed|not queryable/i.test(message ?? "") : /^(08|53|57P|55P03|40|ECONN|ETIMEDOUT|EPIPE|ENOTFOUND|EAI_AGAIN)/.test(code);
}
/** Where the database is and how to talk to it safely. */
export function dbAddress() {
  const url = cleanDbUrl(process.env.DATABASE_URL);
  if (!url) throw new Error("DATABASE_URL is not set");
  const ca = readCa(process.env.DB_SSL_CA);
  const local = /@(localhost|127\.0\.0\.1)(:|\/)/.test(url);
  return {
    // SSL comes from the setting below, not from ?sslmode= in the URL.
    connectionString: url.replace(/([?&])sslmode=[^&]*&?/, "$1").replace(/[?&]$/, ""),
    ssl: local ? undefined : ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false },
  };
}
export function db() {
  if (pool) return pool;
  const site = isWebsite();
  const statementMs = site ? Number(process.env.DB_STATEMENT_TIMEOUT_MS) || 25_000 : 0;
  pool = new Pool({
    ...dbAddress(),
    // Few connections: with a table per country each one needs about 45 MB in the database (it was 13 MB), and the
    // database has about 1 GB in all.
    max: Number(process.env.DB_POOL_MAX) || (site ? 4 : 2),
    idleTimeoutMillis: 30_000,
    ...KEEP_ALIVE,
    // A page that can't get a connection in 15 s should fail (the last good copy keeps being served) rather than hang for a minute.
    connectionTimeoutMillis: Number(process.env.DB_CONNECT_TIMEOUT_MS) || (site ? 15_000 : 60_000),
    // Website only: a page query that runs past 25 s is stopped in the database, so one runaway query can't hold
    // connections and slow every other page. The crawler and scripts (index builds) have no such limit.
    ...(statementMs > 0 ? { options: `-c statement_timeout=${statementMs}` } : {}),
    // The crawler sets this so one stuck query fails (and the run moves on) instead of freezing the whole run.
    // The website gives up a little after the database itself would have: no answer by then means the connection is
    // dead, and it must not keep one of the few places in the pool.
    ...(Number(process.env.DB_QUERY_TIMEOUT_MS) > 0 ? { query_timeout: Number(process.env.DB_QUERY_TIMEOUT_MS) } : site ? { query_timeout: statementMs + 10_000 } : {}),
    allowExitOnIdle: true, // let scripts (ingest, db:setup) exit as soon as they finish
  });
  // Without these, a connection lost at the wrong moment stops the whole program. The query on it still fails as usual.
  pool.on("error", (e) => console.error(`Database connection lost: ${e.message}`));
  pool.on("connect", (c) => c.on("error", () => {}));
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
  let dead = false;
  try {
    await c.query(`set statement_timeout = ${Math.max(1, Math.round(ms))}`);
    const { rows } = await c.query(text, params);
    await c.query("reset statement_timeout");
    return rows as T[];
  } catch (e) {
    // The database said no in time: the connection is fine. Anything else: throw the connection away, not back.
    dead = (e as { code?: string }).code !== "57014" || !(await c.query("reset statement_timeout").then(() => true, () => false));
    throw e;
  } finally {
    c.release(dead);
  }
}
export const isTimeout = (e: unknown) => (e as { code?: string }).code === "57014" || /query read timeout|timeout/i.test(e instanceof Error ? e.message : "");

type Row = {
  id: string; title: string; company: string; city: string; region?: string | null; country: string; mode: string; role: string; type: string; pay: string | null;
  posted_at: string | Date; source: string; feed: string | null; url: string; skills: string[]; summary?: string; details?: JobSection[] | null;
  first_seen: string | Date | null; last_seen: string | Date | null; expired_at: string | Date | null;
};
const iso = (v: string | Date | null | undefined) => (v == null ? undefined : new Date(v).toISOString());

/**
 * A job as the website shows it: tidy company name and pay. Only for pages, never for the crawl,
 * which must write back the names exactly as stored so its duplicate checks keep matching.
 */
export const shown = <T extends Pick<Job, "company" | "pay">>(j: T): T => ({ ...j, company: companyName(j.company), pay: tidyPay(j.pay) });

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
  const { summary: _s, details: _d, feed: _f, firstSeen: _a, lastSeen: _b, ...j } = shown(fromRow(r));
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

let conflictKey: string | null = null;
/**
 * What makes a job row unique. A jobs table split by country (db/split-by-country.sql) needs the country in its key.
 * Read once per process: the split never happens during a crawl.
 */
export async function jobsKey(): Promise<string> {
  if (!conflictKey) {
    const [r] = await q<{ k: string }>("select relkind::text as k from pg_class where oid = to_regclass('jobs')");
    conflictKey = r?.k === "p" ? "(id, country)" : "(id)";
  }
  return conflictKey;
}
/** For tests: look at the table again on the next call. */
export const recheckJobsKey = () => (conflictKey = null);

/** Jobs whose country changed move to their new country's part first, so saving them updates the row instead of adding a second. */
export async function moveCountries(jobs: Pick<Job, "id" | "country">[]) {
  if ((await jobsKey()) === "(id)") return;
  await q("update jobs set country = n.country from unnest($1::text[], $2::text[]) as n(id, country) where jobs.id = n.id and jobs.country <> n.country", [jobs.map((j) => j.id), jobs.map((j) => j.country)]);
}

/** Insert or update jobs, 400 at a time. */
export async function upsertJobs(jobs: Job[]) {
  const cols = Object.keys(toRow(jobs[0] ?? ({ skills: [] } as unknown as Job)));
  const set = cols.filter((c) => c !== "id").map((c) => `${c} = excluded.${c}`).join(", ");
  // Rewrite a row only when something changed, or its "last seen" date is 3+ days old. Every rewrite leaves an old
  // copy behind until Postgres cleans up, so rewriting all rows twice a day was filling the free 512 MB.
  const cmp = cols.filter((c) => c !== "id" && c !== "last_seen");
  const changed = `(${cmp.map((c) => `jobs.${c}`).join(",")}) is distinct from (${cmp.map((c) => `excluded.${c}`).join(",")}) or jobs.last_seen is null or jobs.last_seen < excluded.last_seen - interval '3 days'`;
  const key = await jobsKey();
  for (let i = 0; i < jobs.length; i += 400) {
    await moveCountries(jobs.slice(i, i + 400));
    const batch = JSON.stringify(jobs.slice(i, i + 400).map(toRow));
    await q(`insert into jobs (${cols.join(",")}) select ${cols.join(",")} from json_populate_recordset(null::jobs, $1::json) on conflict ${key} do update set ${set} where ${changed}`, [batch]);
  }
}

export async function deleteJobs(ids: string[]) {
  for (let i = 0; i < ids.length; i += 2000) await q("delete from jobs where id = any($1::text[])", [ids.slice(i, i + 2000)]);
}
