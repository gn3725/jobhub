/**
 * Splits the jobs table by country inside Postgres (list partitioning). It stays one table called "jobs": every query
 * keeps working, but a search inside India reads only India's part. Run it with scripts/db-partition.ts.
 *
 * The live table is only read while the split copy is built next to it ("jobs_new"), a little at a time. The swap is a
 * few renames in one transaction, and the old table is kept as "jobs_before_split" until someone drops it.
 */
export type Run = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

/** Countries with enough jobs for a part of their own. Everything else shares "jobs_p_other": more parts would make
 *  worldwide searches slower, because those have to look in every part. */
export const OWN_PART: [string, string][] = [
  ["Germany", "jobs_p_germany"],
  ["United States", "jobs_p_united_states"],
  ["United Kingdom", "jobs_p_united_kingdom"],
  ["India", "jobs_p_india"],
  ["Canada", "jobs_p_canada"],
  ["France", "jobs_p_france"],
  ["Sweden", "jobs_p_sweden"],
];
const NEW = "jobs_new";
const OLD = "jobs_before_split";
/** 8 KB pages copied per step (16 MB). */
const PAGES = 2000;
/** A healthy disk reads the 200 test pages in well under a second. */
const SLOW_MS = 5000;

/** Postgres can report a connection's last writes up to 10 s late, so wait that long before trusting its counters. */
const SETTLE_MS = 11_000;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const one = async <T>(run: Run, sql: string, p: unknown[] = []) => (await run<T & Record<string, unknown>>(sql, p))[0] as T;
const kind = async (run: Run, table: string) => (await one<{ k: string } | undefined>(run, "select relkind::text as k from pg_class where oid = to_regclass($1)", [table]))?.k;
export const isSplit = async (run: Run) => (await kind(run, "jobs")) === "p";
const getMeta = async (run: Run, key: string) => (await one<{ value: string } | undefined>(run, "select value from ingest_meta where key = $1", [key]))?.value;
const setMeta = (run: Run, key: string, value: string) => run("insert into ingest_meta (key, value) values ($1, $2) on conflict (key) do update set value = excluded.value", [key, value]);
const STATE = "partition_copy";
const SWAPPED = "partition_swapped_at_version";
interface State {
  /** Postgres' own counters of rows written to the live table when the copy began: if they move, the copy is out of date. */
  writes: string;
  pages: number;
  next: number;
  rows: number;
}
const getState = async (run: Run): Promise<State | null> => JSON.parse((await getMeta(run, STATE)) ?? "null");

async function writes(run: Run, table: string): Promise<string> {
  const r = await one<{ w: string }>(
    run,
    "select c.oid || ':' || pg_stat_get_tuples_inserted(c.oid) || ':' || pg_stat_get_tuples_updated(c.oid) || ':' || pg_stat_get_tuples_deleted(c.oid) as w from pg_class c where c.oid = to_regclass($1)",
    [table],
  );
  return r.w;
}
async function inTransaction(run: Run, fn: () => Promise<void>) {
  await run("begin");
  try {
    await fn();
    await run("commit");
  } catch (e) {
    await run("rollback").catch(() => {});
    throw e;
  }
}
const CHANGED = "The jobs table changed after the copy began (a crawl ran?), so the copy is out of date. Run the reset step, then copy again.";

/** Give a new table the same access as an existing one, so the website's login can read it. */
export async function copyGrants(run: Run, from: string, to: string) {
  const grants = await run<{ who: string; what: string }>(
    `select case when a.grantee = 0 then 'public' else quote_ident(r.rolname) end as who, string_agg(distinct a.privilege_type, ', ') as what
     from pg_class c cross join lateral aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee
     where c.oid = to_regclass($1) and a.grantee <> c.relowner group by 1`,
    [from],
  );
  for (const g of grants) await run(`grant ${g.what} on ${to} to ${g.who}`);
}

/** Read-only look at the database: what it is, how big, how fast it reads, and what stands in the way. */
export async function check(run: Run, log: (m: string) => void): Promise<string[]> {
  const stop: string[] = [];
  const s = await one<{ v: number; ver: string; mem: string; mine: boolean; size: string; total: string; pages: number; me: string }>(
    run,
    `select current_setting('server_version_num')::int as v, current_setting('server_version') as ver, current_setting('shared_buffers') as mem, current_user as me,
       pg_has_role(current_user, c.relowner, 'usage') as mine, pg_size_pretty(pg_total_relation_size(c.oid)) as size, pg_size_pretty(pg_database_size(current_database())) as total,
       (pg_relation_size(c.oid) / current_setting('block_size')::int)::int as pages
     from pg_class c where c.oid = to_regclass('jobs')`,
  );
  if (!s) return ["There is no jobs table in this database."];
  const split = await isSplit(run);
  log(`Postgres ${s.ver}, cache ${s.mem}, login ${s.me}`);
  log(`jobs: ${split ? "already split by country" : `${s.size}, one piece`}. Whole database: ${s.total}`);
  if (s.v < 140000) stop.push(`Postgres 14 or newer is needed (this is ${s.ver}).`);
  if (!s.mine) stop.push(`The login ${s.me} doesn't own the jobs table. Use the crawler's login (the DATABASE_URL secret in GitHub).`);
  if (split) return stop;
  log(`Free disk needed on RDS: at least as much again as the jobs table (${s.size}), plus 2 GB to spare.`);
  const deps = await run<{ name: string }>(
    `select conname::text as name from pg_constraint where confrelid = to_regclass('jobs')
     union all select tgname::text from pg_trigger where tgrelid = to_regclass('jobs') and not tgisinternal
     union all select polname::text from pg_policy where polrelid = to_regclass('jobs')
     union all select distinct r.ev_class::regclass::text from pg_depend d join pg_rewrite r on r.oid = d.objid where d.refobjid = to_regclass('jobs') and d.classid = 'pg_rewrite'::regclass`,
  );
  if (deps.length) stop.push(`Other database objects depend on the jobs table and would keep pointing at the old one: ${deps.map((d) => d.name).join(", ")}.`);
  const from = Math.floor(Math.random() * Math.max(1, s.pages - 200));
  const t = Date.now();
  await run(`select count(*) from jobs where ctid >= '(${from},0)'::tid and ctid < '(${from + 200},0)'::tid`);
  const ms = Date.now() - t;
  log(`Reading 200 pages took ${ms} ms`);
  if (ms > SLOW_MS) stop.push(`The database is still overloaded: a tiny read took ${Math.round(ms / 1000)} s. Upgrade it first, then try again.`);
  return stop;
}

/** Build the split copy next to the live table. Safe to stop and run again: it carries on where it left off. */
export async function copy(run: Run, log: (m: string) => void, opts: { pages?: number; rest?: number; maxSteps?: number; settle?: number } = {}): Promise<"ready" | "paused"> {
  if (await isSplit(run)) throw new Error("The jobs table is already split.");
  const pages = opts.pages ?? PAGES;
  let st = await getState(run);
  if (st && (await writes(run, "jobs")) !== st.writes) throw new Error(CHANGED);
  if (!st) {
    if (await kind(run, NEW)) throw new Error(`${NEW} exists but its progress note doesn't. Run the reset step, then copy again.`);
    const total = await one<{ n: number }>(run, "select ceil(pg_relation_size('jobs') / current_setting('block_size')::numeric)::int as n");
    await wait(opts.settle ?? SETTLE_MS);
    const w = await writes(run, "jobs");
    st = { writes: w, pages: total.n, next: 0, rows: 0 };
    await inTransaction(run, async () => {
      await run(`create table ${NEW} (like jobs including defaults including generated including storage) partition by list (country)`);
      for (const [country, part] of OWN_PART) await run(`create table ${part} partition of ${NEW} for values in ('${country.replaceAll("'", "''")}')`);
      await run(`create table jobs_p_other partition of ${NEW} default`);
      await setMeta(run, STATE, JSON.stringify(st));
    });
  }
  const cols = (await run<{ c: string }>("select quote_ident(attname) as c from pg_attribute where attrelid = 'jobs'::regclass and attnum > 0 and not attisdropped and attgenerated = '' order by attnum")).map((r) => r.c).join(", ");
  let steps = 0;
  let said = Date.now();
  while (st.next < st.pages) {
    if (opts.maxSteps != null && steps++ >= opts.maxSteps) return "paused";
    const t = Date.now();
    const next: State = { ...st, next: st.next + pages };
    await inTransaction(run, async () => {
      // Read in the order the rows lie on disk, which is the cheapest way through the table.
      const r = await one<{ n: number }>(
        run,
        `with c as (insert into ${NEW} (${cols}) select ${cols} from jobs where ctid >= '(${st!.next},0)'::tid and ctid < '(${next.next},0)'::tid returning 1) select count(*)::int as n from c`,
      );
      next.rows += r.n;
      await setMeta(run, STATE, JSON.stringify(next));
    });
    st = next;
    if (Date.now() - said > 30_000 || st.next >= st.pages) {
      log(`Copied ${st.rows} jobs (${Math.min(100, Math.round((100 * st.next) / st.pages))}%)`);
      said = Date.now();
    }
    // Rest as long as the step took, so the website keeps at least half of the disk.
    await wait(opts.rest ?? Math.min(30_000, Date.now() - t));
  }

  // The same indexes the live table has, built after the copy (much cheaper than keeping them up to date during it).
  if (!(await one(run, `select 1 as x from pg_constraint where conrelid = '${NEW}'::regclass and contype = 'p'`))) {
    log("Building the main index");
    await run(`alter table ${NEW} add constraint jobs_new_pkey primary key (id, country)`);
  }
  for (const ix of await liveIndexes(run)) {
    if (await kind(run, `${ix.name}_new`)) continue;
    log(`Building index ${ix.name}`);
    await run(ix.def.replace(/^CREATE INDEX \S+ ON \S+ /, `create index ${ix.name}_new on ${NEW} `));
  }
  await copyGrants(run, "jobs", NEW);
  log("Final check");
  await run(`vacuum (analyze) ${NEW}`);
  const { n } = await one<{ n: number }>(run, `select count(*)::int as n from ${NEW}`);
  if (n !== st.rows) throw new Error(`The copy has ${n} jobs but ${st.rows} were copied. Run the reset step, then copy again.`);
  if ((await writes(run, "jobs")) !== st.writes) throw new Error(CHANGED);
  log(`Ready: ${n} jobs. The website still uses the old table until the swap step.`);
  for (const p of await run<{ part: string; n: number; size: string }>(
    `select c.relname as part, greatest(0, c.reltuples)::int as n, pg_size_pretty(pg_total_relation_size(c.oid)) as size from pg_inherits i join pg_class c on c.oid = i.inhrelid where i.inhparent = '${NEW}'::regclass order by c.reltuples desc`,
  )) log(`  ${p.part}: about ${p.n} jobs, ${p.size}`);
  return "ready";
}
const liveIndexes = async (run: Run, table = "jobs") => {
  const all = await run<{ name: string; def: string; uniq: boolean }>(
    "select c.relname as name, pg_get_indexdef(i.indexrelid) as def, i.indisunique as uniq from pg_index i join pg_class c on c.oid = i.indexrelid where i.indrelid = to_regclass($1) and not i.indisprimary and i.indisvalid order by 1",
    [table],
  );
  const uniq = all.find((x) => x.uniq);
  if (uniq) throw new Error(`Index ${uniq.name} is unique, which a table split by country can't keep. Stopping.`);
  return all;
};

/** Rename one table's indexes; `to` gives the new name. */
async function renameIndexes(run: Run, table: string, to: (name: string) => string) {
  const ix = await run<{ name: string }>("select c.relname as name from pg_index i join pg_class c on c.oid = i.indexrelid where i.indrelid = to_regclass($1)", [table]);
  for (const { name } of ix) await run(`alter index ${name} rename to ${to(name)}`);
}
/** Take the locks without making the website queue behind us: give up after 3 s and try again. */
async function locked(run: Run, log: (m: string) => void, tables: string, fn: () => Promise<void>) {
  for (let i = 1; ; i++) {
    try {
      return await inTransaction(run, async () => {
        await run("set local lock_timeout = '3s'");
        await run(`lock table ${tables} in access exclusive mode`);
        await fn();
      });
    } catch (e) {
      if ((e as { code?: string }).code !== "55P03" || i >= 20) throw e;
      log(`The table is busy, trying again (${i})`);
      await wait(3000);
    }
  }
}

/** Put the split copy in place of the live table. Takes well under a second; the old table is kept. */
export async function swap(run: Run, log: (m: string) => void, settle = SETTLE_MS) {
  if (await isSplit(run)) throw new Error("The jobs table is already split.");
  const st = await getState(run);
  const ready = st && st.next >= st.pages && (await one(run, `select 1 as x from pg_constraint where conrelid = to_regclass('${NEW}') and contype = 'p'`));
  if (!st || !ready) throw new Error("The copy isn't finished. Run the copy step first.");
  if (await kind(run, OLD)) throw new Error(`${OLD} already exists. Look at it, and drop it with the cleanup step or by hand first.`);
  for (const ix of await liveIndexes(run)) if (!(await kind(run, `${ix.name}_new`))) throw new Error(`The copy has no ${ix.name} index yet. Run the copy step again.`);
  await wait(settle);
  await locked(run, log, `jobs, ${NEW}`, async () => {
    if ((await writes(run, "jobs")) !== st.writes) throw new Error(CHANGED);
    await renameIndexes(run, "jobs", (n) => `${n}_old`);
    await renameIndexes(run, NEW, (n) => (n === "jobs_new_pkey" ? "jobs_pkey" : n.replace(/_new$/, "")));
    await run(`alter table jobs rename to ${OLD}`);
    await run(`alter table ${NEW} rename to jobs`);
    await setMeta(run, SWAPPED, (await getMeta(run, "data_version")) ?? "");
  });
  log(`Done: jobs is now split by country. The old table is kept as ${OLD}.`);
}

/** Go back to the old table. Only before the next crawl: after that the old table is missing new jobs. */
export async function undo(run: Run, log: (m: string) => void) {
  if (!(await isSplit(run)) || !(await kind(run, OLD))) throw new Error(`Nothing to undo: ${OLD} isn't there.`);
  if ((await getMeta(run, SWAPPED)) !== ((await getMeta(run, "data_version")) ?? "")) throw new Error("A crawl has saved jobs since the swap, so the old table is out of date. Not going back.");
  await locked(run, log, `jobs, ${OLD}`, async () => {
    await renameIndexes(run, "jobs", (n) => (n === "jobs_pkey" ? "jobs_new_pkey" : `${n}_new`));
    await renameIndexes(run, OLD, (n) => n.replace(/_old$/, ""));
    await run(`alter table jobs rename to ${NEW}`);
    await run(`alter table ${OLD} rename to jobs`);
  });
  log("Back on the old table. The split copy is kept: swap again, or remove it with the reset step.");
}

/** Throw away the unfinished or unused copy. Never touches the live table. */
export async function reset(run: Run, log: (m: string) => void) {
  await run(`drop table if exists ${NEW}`);
  await run("delete from ingest_meta where key = $1", [STATE]);
  log("The copy was removed. The live table wasn't touched.");
}

/** Delete the old table once the split one has proved itself, to free the disk space. Can't be undone. */
export async function cleanup(run: Run, log: (m: string) => void) {
  if (!(await isSplit(run))) throw new Error("The jobs table isn't split, so nothing was deleted.");
  if (!(await kind(run, OLD))) return log("Nothing to clean up.");
  await run(`drop table ${OLD}`);
  await run("delete from ingest_meta where key = any($1::text[])", [[STATE, SWAPPED]]);
  log(`${OLD} was deleted.`);
}
