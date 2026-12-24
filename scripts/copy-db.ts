/**
 * Copy the jobs from the current database (AWS RDS) to Supabase. Run by the "Copy jobs to Supabase" workflow.
 *   SOURCE_DATABASE_URL  the current database. Only read, in a read-only transaction; only jobhub's own tables.
 *   DATABASE_URL         Supabase (session pooler, port 5432, user postgres.<ref>).
 *   SITE_DB_PASSWORD     password for "jobhub_site", the website's read-only login, made here.
 *   MODE                 "check" (default): connect to both and report. "copy": rebuild the tables in Supabase and copy.
 * "copy" replaces jobhub's tables in Supabase, so it refuses any target that isn't Supabase (or this computer).
 * The workflow doesn't run it once the site uses Supabase (JOBS_DB = supabase).
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { Client } from "pg";
import { from as copyFrom, to as copyTo } from "pg-copy-streams";
import { cleanDbUrl, db, isSupabase, q, setupSchema } from "../lib/db";
import { saveSiteStats } from "../lib/store";

const TABLES = ["jobs", "ingest_meta"] as const; // ingest_seen is a scratch list each crawl rebuilds
const SITE_ROLE = "jobhub_site";
const SITE_TIMEOUT = "25s";
const isLocal = (url: string) => /@(localhost|127\.0\.0\.1)(:|\/)/.test(url);
const started = Date.now();
const log = (s: string) => console.log(`[${Math.round((Date.now() - started) / 1000)} s] ${s}`);

/** Same rows on both sides: how many, how many open, and a checksum over every id, title and link. */
const FINGERPRINT = `select count(*)::int as jobs, count(*) filter (where expired_at is null)::int as open,
  coalesce(sum(('x' || substr(md5(id || '|' || title || '|' || url), 1, 8))::bit(32)::bigint), 0)::text as sum from jobs`;

async function main() {
  const sourceUrl = cleanDbUrl(process.env.SOURCE_DATABASE_URL);
  const targetUrl = cleanDbUrl(process.env.DATABASE_URL);
  if (!sourceUrl) throw new Error("SOURCE_DATABASE_URL is not set (GitHub secret DATABASE_URL).");
  if (!targetUrl) throw new Error("DATABASE_URL is not set (GitHub secret SUPABASE_DB_URL).");
  if (!isSupabase(targetUrl) && !isLocal(targetUrl)) throw new Error("The target is not a Supabase address. Nothing was changed.");
  if (isSupabase(sourceUrl)) throw new Error("The source is already Supabase. Nothing was changed.");
  if (/:6543\//.test(targetUrl)) throw new Error("Use the Session pooler address (port 5432) for SUPABASE_DB_URL, not the Transaction one (6543). Nothing was changed.");
  const password = process.env.SITE_DB_PASSWORD || "";
  const copy = process.env.MODE === "copy";

  const source = new Client({
    connectionString: sourceUrl.replace(/([?&])sslmode=[^&]*&?/, "$1").replace(/[?&]$/, ""),
    ssl: isLocal(sourceUrl) ? undefined : { rejectUnauthorized: false },
    keepAlive: true,
    connectionTimeoutMillis: 60_000,
  });
  await source.connect();
  try {
    // One fixed view of the source for the whole copy, and no way to write to it.
    await source.query("begin isolation level repeatable read read only");
    const [s] = (await source.query("select current_setting('server_version') as v, pg_size_pretty(pg_total_relation_size('jobs')) as size, (select reltuples::bigint from pg_class where oid = 'jobs'::regclass) as about")).rows;
    log(`Source: Postgres ${s.v}, jobs table ${s.size}, about ${s.about} rows`);
    const [t] = await q<{ v: string; existing: string | null }>("select current_setting('server_version') as v, to_regclass('public.jobs')::text as existing");
    log(`Supabase: Postgres ${t.v}, ${t.existing ? "already has a jobs table (a copy replaces it)" : "empty"}`);
    if (password.length < 16) console.warn("! SUPABASE_SITE_PASSWORD is missing or shorter than 16 characters.");
    if (!copy) return log("Check finished. Nothing was changed.");
    if (password.length < 16) throw new Error("Set the GitHub secret SUPABASE_SITE_PASSWORD (16+ characters) first. Nothing was changed.");
    await copyAll(source, password);
  } finally {
    await source.end().catch(() => {});
  }
}

async function copyAll(source: Client, password: string) {
  const schema = await readFile(path.resolve(__dirname, "../db/schema.sql"), "utf8");
  // Tables first and indexes after the rows: much faster than keeping every index up to date during the copy.
  await q("drop table if exists jobs, ingest_seen, ingest_meta");
  await setupSchema(schema.replace(/^create index[^;]*;/gim, ""));

  for (const table of TABLES) {
    // Columns both sides have, minus generated ones (Supabase works those out itself).
    const cols = (
      await q<{ c: string }>("select column_name as c from information_schema.columns where table_schema = 'public' and table_name = $1 and is_generated = 'NEVER' order by ordinal_position", [table])
    ).map((r) => r.c);
    const has = new Set((await source.query("select attname from pg_attribute where attrelid = $1::regclass and attnum > 0 and not attisdropped", [table])).rows.map((r) => r.attname));
    const list = cols.filter((c) => has.has(c)).join(", ");
    const client = await db().connect();
    try {
      const out = source.query(copyTo(`copy (select ${list} from ${table}) to stdout`));
      const into = client.query(copyFrom(`copy ${table} (${list}) from stdin`));
      await pipeline(out, into);
      log(`${table}: ${into.rowCount} rows copied`);
      client.release();
    } catch (e) {
      client.release(e as Error);
      throw e;
    }
  }

  await setupSchema(schema);
  const want = [...schema.matchAll(/^create index if not exists (\w+)/gim)].map((m) => m[1]);
  const have = new Set((await q<{ i: string }>("select indexname as i from pg_indexes where schemaname = 'public'")).map((r) => r.i));
  const missing = want.filter((i) => !have.has(i));
  if (missing.length) throw new Error(`Indexes missing in Supabase: ${missing.join(", ")}`);
  await q("vacuum (analyze) jobs");
  log(`${want.length} indexes built`);

  const a = (await source.query(FINGERPRINT)).rows[0];
  const [b] = await q<typeof a>(FINGERPRINT);
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`The copy doesn't match. Source ${JSON.stringify(a)}, Supabase ${JSON.stringify(b)}`);
  log(`Copy matches the source: ${a.jobs} jobs, ${a.open} open`);

  await siteLogin(password);
  const version = (await q<{ value: string }>("select value from ingest_meta where key = 'data_version'"))[0]?.value ?? new Date().toISOString();
  const st = await saveSiteStats(version);
  if (st.failed.length) throw new Error(`Could not save site counts: ${st.failed.join(", ")}`);
  await q("insert into ingest_meta (key, value) values ('data_version', $1) on conflict (key) do nothing", [version]);
  const [{ size }] = await q<{ size: string }>("select pg_size_pretty(pg_database_size(current_database())) as size");
  log(`Done. Site counts saved. Supabase database is ${size}.`);
}

/** The website's own login: it can read jobs and nothing else, and its queries stop after 25 s. */
async function siteLogin(password: string) {
  const literal = `'${password.replace(/'/g, "''")}'`;
  if (/[\\\0]/.test(password)) throw new Error("SUPABASE_SITE_PASSWORD can't contain a backslash.");
  const [r] = await q("select 1 from pg_roles where rolname = $1", [SITE_ROLE]);
  try {
    await q(`${r ? "alter" : "create"} role ${SITE_ROLE} login password ${literal}`);
  } catch (e) {
    // Never print the statement: it holds the password.
    throw new Error(`Could not set up the ${SITE_ROLE} login (code ${(e as { code?: string }).code ?? "unknown"}).`);
  }
  await q(`alter role ${SITE_ROLE} set statement_timeout = '${SITE_TIMEOUT}'`);
  await q(`alter role ${SITE_ROLE} set default_transaction_read_only = on`);
  await q(`grant usage on schema public to ${SITE_ROLE}`);
  await q(`grant select on jobs, ingest_meta to ${SITE_ROLE}`);
  // Supabase can publish tables through its own web API: keep these out of it.
  for (const role of ["anon", "authenticated"])
    if ((await q("select 1 from pg_roles where rolname = $1", [role])).length) await q(`revoke all on jobs, ingest_seen, ingest_meta from ${role}`);
  log(`Website login ${SITE_ROLE} is ready (read-only)`);
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e instanceof Error ? e.message.replace(/postgres(ql)?:\/\/\S+/g, "postgres://…") : e);
    process.exit(1);
  },
);
