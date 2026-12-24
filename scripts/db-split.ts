/**
 * Runs db/split-by-country.sql from GitHub Actions ("Split jobs by country"), with a read-only check in front of it.
 *   DATABASE_URL=postgres://<the crawler's login>... npx tsx scripts/db-split.ts check | split | undo
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { db, hasDb } from "../lib/db";

/** 5 places x 100 pages (4 MB): well under a second on a healthy database. */
const SLOW_MS = 10_000;
/** The split gives up and rolls back after this long (MAX_MINUTES), so a slow run can't reach into the crawl. */
const MAX_MINUTES = Number(process.env.MAX_MINUTES) || 300;
/** gopi chose on Dec 24 2026 to go ahead on the slow database: with GO_AHEAD_SLOW=true slowness is only reported. */
const slowIsFine = process.env.GO_AHEAD_SLOW === "true";

async function main() {
  const step = process.argv[2];
  if (!["check", "split", "undo"].includes(step)) throw new Error("Say which step: check, split or undo.");
  if (!hasDb()) throw new Error("Set DATABASE_URL first.");
  const c = await db().connect();
  c.on("notice", (n) => console.log(`  ${n.message}`));
  const rows = async (sql: string) => (await c.query(sql)).rows;
  const started = Date.now();
  const runFile = async (file: string) => {
    // The time limit sits in Postgres (17+), and Postgres also checks that this script is still there: if the runner
    // dies, the work is rolled back instead of carrying on unseen with the table locked.
    await c.query("set client_connection_check_interval = '10s'").catch(() => {});
    await c.query(`set transaction_timeout = '${Math.round(MAX_MINUTES * 60_000)}ms'`).catch(() => console.log("  (this Postgres has no transaction time limit)"));
    console.log(`Running db/${file}, for at most ${MAX_MINUTES} minutes. If it stops for any reason, nothing has changed.`);
    const res = (await c.query(readFileSync(path.resolve(__dirname, "../db", file), "utf8"))) as unknown as { command: string; rows: Record<string, unknown>[] }[];
    console.log(`Done in ${Math.round((Date.now() - started) / 1000)} s`);
    return res;
  };
  if (step === "undo") return void (await runFile("split-by-country-undo.sql"));

  // Everything below only reads.
  await c.query("set statement_timeout = '600s'");
  const stop: string[] = [];
  const [s] = await rows(`select current_setting('server_version_num')::int as v, current_setting('server_version') as version, current_setting('shared_buffers') as cache,
      current_user as me, r.rolname as owner, pg_has_role(current_user, c.relowner, 'usage') as mine, has_schema_privilege(c.relowner, 'public', 'create') as can_create,
      pg_has_role(current_user, c.relowner, case when current_setting('server_version_num')::int >= 160000 then 'set' else 'member' end) as can_act,
      c.relkind = 'p' as split, to_regclass('jobs_before_split') is not null as old_there, to_regclass('jobs_new') is not null as new_there,
      pg_total_relation_size(c.oid) as bytes, pg_size_pretty(pg_total_relation_size(c.oid)) as size, (pg_relation_size(c.oid) / 8192)::int as pages, greatest(c.reltuples, 0)::bigint as about
    from pg_class c join pg_roles r on r.oid = c.relowner where c.oid = to_regclass('public.jobs')`);
  if (!s) throw new Error("There is no jobs table in this database.");
  console.log(`Postgres ${s.version}, cache ${s.cache}, login ${s.me}, jobs table owned by ${s.owner}`);
  if (s.split) {
    console.log("The jobs table is already split by country.");
    if (step === "split") throw new Error("Nothing to do.");
    return;
  }
  console.log(`jobs: about ${s.about} jobs, ${s.size}`);
  if (s.v < 120000) stop.push("Postgres 12 or newer is needed.");
  if (!s.mine) stop.push(`The login ${s.me} doesn't own the jobs table (${s.owner} does).`);
  // The SQL makes the new tables as the owner of the old one, so that nothing changes for the crawl and the website.
  if (s.mine && !s.can_act) stop.push(`The login ${s.me} may not act as ${s.owner} ("set role").`);
  if (!s.can_create) stop.push(`${s.owner} may not create tables in this database.`);
  if (s.old_there || s.new_there) stop.push("jobs_before_split or jobs_new already exists. Look at it first.");
  const deps = await rows(`select conname::text as name from pg_constraint where confrelid = to_regclass('jobs')
    union all select tgname::text from pg_trigger where tgrelid = to_regclass('jobs') and not tgisinternal
    union all select distinct r.ev_class::regclass::text from pg_depend d join pg_rewrite r on r.oid = d.objid where d.refobjid = to_regclass('jobs') and d.classid = 'pg_rewrite'::regclass
    union all select c.relname::text from pg_index i join pg_class c on c.oid = i.indexrelid where i.indrelid = to_regclass('jobs') and i.indisunique and not i.indisprimary`);
  if (deps.length) stop.push(`These depend on the jobs table and need a look first: ${deps.map((d) => d.name).join(", ")}.`);
  const busy = await rows(`select a.usename, a.state, round(extract(epoch from now() - a.xact_start))::int as secs from pg_locks l join pg_stat_activity a on a.pid = l.pid
    where l.relation = to_regclass('jobs') and l.pid <> pg_backend_pid() and l.mode in ('RowExclusiveLock', 'ShareUpdateExclusiveLock', 'ShareRowExclusiveLock', 'ExclusiveLock', 'AccessExclusiveLock') and l.granted`);
  if (busy.length) stop.push("Something is writing to or cleaning up the jobs table right now (a crawl or a vacuum). Wait for it to finish.");
  const long = await rows("select count(*)::int as n from pg_stat_activity where state = 'active' and pid <> pg_backend_pid() and datname = current_database() and now() - query_start > interval '60 seconds'");
  console.log(`Queries running longer than a minute: ${long[0].n}`);
  // Postgres can't see the server's free disk, only what the databases use. The rest has to be read in the RDS console.
  const used = await rows("select sum(pg_database_size(oid))::bigint as b from pg_database where has_database_privilege(oid, 'connect')").catch(() => [{ b: null }]);
  const gb = (b: unknown) => `${(Number(b) / 2 ** 30).toFixed(1)} GB`;
  if (used[0].b) console.log(`Databases this login can see use ${gb(used[0].b)}`);
  console.log(`Free storage needed: at least ${gb(Number(s.bytes) * 1.5 + 2 ** 30)} (RDS console > database-1 > Monitoring > FreeStorageSpace)`);
  const t = Date.now();
  let failed = false;
  for (let i = 0; i < 5 && !failed; i++) {
    const from = Math.floor(Math.random() * Math.max(1, s.pages - 100));
    // Listing the pages one by one works on every Postgres version and never reads the whole table.
    await c.query(`select count(*) from jobs where ctid = any(array(select format('(%s,1)', p)::tid from generate_series(${from}, ${from + 99}) p))`).catch(() => (failed = true));
  }
  const ms = Date.now() - t;
  console.log(`Reading 500 pages took ${ms} ms${failed ? " and gave up" : ""}`);
  if ((failed || ms > SLOW_MS) && slowIsFine) console.log("The database is slow. Going ahead anyway, as asked.");
  else if (failed || ms > SLOW_MS) stop.push("The database is too slow right now: a tiny read took too long, so copying every job could take many hours.");
  if (stop.length) throw new Error(stop.join("\n"));
  console.log("Check passed.");
  if (step === "split") {
    const res = await runFile("split-by-country.sql");
    console.table(res[res.length - 1].rows.slice(0, 20));
  }
}
main().then(
  () => process.exit(0),
  (e) => {
    console.error(e instanceof Error ? e.message.replace(/postgres(ql)?:\/\/\S+/g, "postgres://…") : e);
    process.exit(1);
  },
);
