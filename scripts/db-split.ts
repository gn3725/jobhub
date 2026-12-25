/**
 * Gives every country its own jobs table, from GitHub Actions ("Split jobs by country"). split works in small steps
 * (lib/splitjobs.ts) after a read-only check, and carries on where it stopped when it is run again.
 *   DATABASE_URL=postgres://<the crawler's login>... npx tsx scripts/db-split.ts check | split | empty | reset | undo | single | count-old | add-old
 * empty makes the country tables without copying any jobs and switches at once; the old table stays as jobs_before_split.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { db, dbAddress, hasDb } from "../lib/db";
import { fillFromOldTable } from "../lib/filljobs";
import { Splitter } from "../lib/splitjobs";

/** 5 places x 100 pages (4 MB): well under a second on a healthy database. */
const SLOW_MS = 10_000;
/** The split pauses after this long (MAX_MINUTES), so a slow run can't reach into the crawl. */
const MAX_MINUTES = Number(process.env.MAX_MINUTES) || 300;
/** gopi chose on Dec 24 2026 to go ahead on the slow database: with GO_AHEAD_SLOW=true slowness is only reported. */
const slowIsFine = process.env.GO_AHEAD_SLOW === "true";

async function main() {
  const step = process.argv[2];
  if (!["check", "split", "empty", "reset", "undo", "single", "count-old", "add-old"].includes(step)) throw new Error("Say which step: check, split, empty, reset, undo, single, count-old or add-old.");
  if (!hasDb()) throw new Error("Set DATABASE_URL first.");
  const splitter = new Splitter(dbAddress(), { empty: step === "empty", maxMinutes: MAX_MINUTES, log: (m) => console.log(`${new Date().toISOString().slice(11, 19)} ${m}`) });
  if (step === "count-old" || step === "add-old") {
    const r = await fillFromOldTable({ add: step === "add-old", log: (m) => console.log(`${new Date().toISOString().slice(11, 19)} ${m}`) });
    console.log(`${r.found} old jobs ${step === "add-old" ? "were added" : "could be added. Nothing was changed"}.`);
    return console.table(Object.entries(r.countries).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([country, jobs]) => ({ country, jobs })));
  }
  if (step === "reset") return void (await splitter.reset());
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
    await c.query(readFileSync(path.resolve(__dirname, "../db", file), "utf8"));
    console.log(`Done in ${Math.round((Date.now() - started) / 1000)} s`);
  };
  if (step === "single") return void (await runFile("back-to-single-table.sql"));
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
  // A recent restart, or many busy connections, explains lost connections and slow pages.
  const [up] = await rows("select date_trunc('second', pg_postmaster_start_time())::text as since, date_trunc('second', now())::text as now, current_setting('max_connections') as max");
  console.log(`Database running since ${up.since} (now ${up.now}), at most ${up.max} connections. Open now:`);
  console.table(await rows("select usename as login, state, coalesce(wait_event_type || ':' || wait_event, '') as waiting, count(*)::int as n, max(round(extract(epoch from now() - query_start)))::int as longest_secs from pg_stat_activity where backend_type = 'client backend' group by 1, 2, 3 order by n desc limit 20"));
  if (s.split) {
    console.log("The jobs table is already split by country.");
    if (step !== "check") throw new Error("Nothing to do.");
    return;
  }
  console.log(`jobs: about ${s.about} jobs, ${s.size}`);
  if (s.v < 120000) stop.push("Postgres 12 or newer is needed.");
  if (!s.mine) stop.push(`The login ${s.me} doesn't own the jobs table (${s.owner} does).`);
  // The SQL makes the new tables as the owner of the old one, so that nothing changes for the crawl and the website.
  if (s.mine && !s.can_act) stop.push(`The login ${s.me} may not act as ${s.owner} ("set role").`);
  if (!s.can_create) stop.push(`${s.owner} may not create tables in this database.`);
  const [note] = await rows("select value from ingest_meta where key = 'split_progress'");
  if (note) console.log(`An unfinished split is there and can carry on: ${note.value}`);
  if (s.old_there || (s.new_there && !note)) stop.push("jobs_before_split or jobs_new already exists. Look at it first.");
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
  for (let i = 0; i < 5 && !failed && step !== "empty"; i++) {
    const from = Math.floor(Math.random() * Math.max(1, s.pages - 100));
    // Listing the pages one by one works on every Postgres version and never reads the whole table.
    await c.query(`select count(*) from jobs where ctid = any(array(select format('(%s,1)', p)::tid from generate_series(${from}, ${from + 99}) p))`).catch(() => (failed = true));
  }
  const ms = Date.now() - t;
  if (step !== "empty") console.log(`Reading 500 pages took ${ms} ms${failed ? " and gave up" : ""}`);
  if ((failed || ms > SLOW_MS) && slowIsFine) console.log("The database is slow. Going ahead anyway, as asked.");
  else if (failed || ms > SLOW_MS) stop.push("The database is too slow right now: a tiny read took too long, so copying every job could take many hours.");
  if (stop.length) throw new Error(stop.join("\n"));
  console.log("Check passed.");
  if (step === "split" || step === "empty") {
    c.release();
    // An unfinished copy isn't wanted any more when the tables start empty.
    if (step === "empty") await splitter.reset();
    const end = await splitter.run();
    await splitter.close();
    if (end === "paused") throw new Error("Paused, not finished yet. The live table is as it was. Run the split again to carry on.");
    console.table((await db().query("select c.relname as country_table, greatest(c.reltuples, 0)::int as about_jobs from pg_inherits i join pg_class c on c.oid = i.inhrelid where i.inhparent = 'jobs'::regclass order by c.reltuples desc limit 20")).rows);
  }
}
main().then(
  () => process.exit(0),
  (e) => {
    console.error(e instanceof Error ? e.message.replace(/postgres(ql)?:\/\/\S+/g, "postgres://…") : e);
    process.exit(1);
  },
);
