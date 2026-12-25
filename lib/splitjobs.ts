/**
 * Gives every country its own jobs table on a slow database: the same result as db/split-by-country.sql, but in small
 * steps. Each step is saved, so a dropped connection repeats one step and a stopped run carries on where it left off.
 * The live table is only read until the last moment, when the tables are renamed in one go.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { Client, type ClientConfig } from "pg";

const STATE = "split_progress";
interface State {
  /** Changes as soon as a crawl starts (it empties ingest_seen) or ends: then the copy would miss jobs. */
  mark: string;
  pages: number;
  next: number;
  rows: number;
}
export interface SplitOptions {
  log?: (m: string) => void;
  /** 8 KB pages per step. */
  pages?: number;
  /** Rest after each step, as a share of the time it took, so the website keeps getting its turn. */
  rest?: number;
  /** Stop between steps after this long; run again to carry on. */
  maxMinutes?: number;
  /** Seconds between tries after a lost connection. */
  retryWait?: number;
  /** Copy no jobs: make the tables empty and switch right away. The next crawl fills them. */
  empty?: boolean;
  /** For tests: stop after this many copy steps. */
  maxSteps?: number;
}
const MARK = "coalesce((select value from ingest_meta where key = 'data_version'), '') || ':' || pg_relation_filenode('ingest_seen')";
const STALE = "A crawl has run since the copy began, so the copy is out of date. Run the reset step, then split again.";
const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

/** Errors that mean "the connection is gone or the server is too busy", not "this SQL is wrong". */
const passing = (e: unknown) => {
  const { code, message } = e as { code?: string; message?: string };
  return !code ? /connect|terminat|timeout|closed|not queryable/i.test(message ?? "") : /^(08|53|57P|55P03|40|ECONN|ETIMEDOUT|EPIPE|ENOTFOUND|EAI_AGAIN)/.test(code);
};

export class Splitter {
  private c: Client | null = null;
  private log: (m: string) => void;
  constructor(private config: ClientConfig, private o: SplitOptions = {}) {
    this.log = o.log ?? (() => {});
  }
  private async client() {
    if (this.c) return this.c;
    const c = new Client({ connectionTimeoutMillis: 60_000, keepAlive: true, ...this.config });
    c.on("error", () => (this.c = null));
    await c.connect();
    await c.query("set statement_timeout = 0");
    // If this script dies, Postgres stops what it was doing for it.
    await c.query("set client_connection_check_interval = '10s'").catch(() => {});
    // A crash can lose the last step or two, but a step and its progress note are always lost together.
    await c.query("set synchronous_commit = off");
    await c.query("set default_statistics_target = 20");
    return (this.c = c);
  }
  async close() {
    const c = this.c;
    this.c = null;
    await c?.end().catch(() => {});
  }
  /** Run a step; when the connection drops or the server is too busy, connect again and repeat the step. */
  private async step<T>(what: string, fn: (c: Client) => Promise<T>): Promise<T> {
    for (let i = 1; ; i++) {
      try {
        return await fn(await this.client());
      } catch (e) {
        const again = passing(e) && i < 30;
        await this.close();
        if (!again) throw e;
        this.log(`${what}: ${(e as Error).message}. Trying again (${i})`);
        await wait(this.o.retryWait ?? 20);
      }
    }
  }
  private tx<T>(what: string, fn: (c: Client) => Promise<T>): Promise<T> {
    return this.step(what, async (c) => {
      await c.query("begin");
      const r = await fn(c);
      await c.query("commit");
      return r;
    });
  }
  private async one<T>(c: Client, sql: string, p: unknown[] = []): Promise<T> {
    return (await c.query(sql, p)).rows[0] as T;
  }
  private save = (c: Client, st: State) =>
    c.query("insert into ingest_meta (key, value) values ($1, $2) on conflict (key) do update set value = excluded.value", [STATE, JSON.stringify(st)]);
  private exists = async (c: Client, name: string) => (await this.one<{ x: boolean }>(c, "select to_regclass($1) is not null as x", [name])).x;

  /** Throw away an unfinished copy. The live table isn't touched. */
  async reset() {
    await this.tx("Reset", async (c) => {
      await c.query("drop table if exists jobs_new");
      await c.query("delete from ingest_meta where key = $1", [STATE]);
    });
    this.log("The unfinished copy was removed. The live table wasn't touched.");
  }

  async run(): Promise<"done" | "paused"> {
    const started = Date.now();
    const late = () => Date.now() - started > (this.o.maxMinutes ?? 300) * 60_000;
    const paused = () => {
      this.log("Time is up. Everything so far is saved: run the split again to carry on.");
      return "paused" as const;
    };
    let st = await this.step("Start", async (c) => {
      const s = await this.one<{ value: string } | undefined>(c, "select value from ingest_meta where key = $1", [STATE]);
      const { mark, split } = await this.one<{ mark: string; split: boolean }>(c, `select ${MARK} as mark, (select relkind = 'p' from pg_class where oid = 'jobs'::regclass) as split`);
      if (split) throw new Error("The jobs table is already split by country.");
      const had = s ? (JSON.parse(s.value) as State) : null;
      if (had && had.mark !== mark) throw new Error(STALE);
      if (!had && (await this.exists(c, "jobs_new"))) throw new Error("jobs_new is there without a progress note. Run the reset step first.");
      return had;
    });

    // 1. One empty table per country, the list taken from db/split-by-country.sql.
    if (st) this.log(`Carrying on: ${st.rows} jobs copied so far`);
    else {
      const parts = readFileSync(path.resolve(__dirname, "../db/split-by-country.sql"), "utf8").match(/^create table \w+\s+partition of jobs_new .*;$/gm)!;
      st = await this.tx("Create tables", async (c) => {
        const r = await this.one<{ owner: string; pages: number; mark: string }>(
          c,
          `select quote_ident(tableowner) as owner, ceil(pg_relation_size('jobs') / current_setting('block_size')::numeric)::int as pages, ${MARK} as mark from pg_tables where tablename = 'jobs' and schemaname = current_schema()`,
        );
        await c.query(`set local role ${r.owner}`);
        await c.query("create table jobs_new (like jobs including defaults including generated including storage) partition by list (country)");
        for (const p of parts) await c.query(p.replace(/;$/, " with (autovacuum_enabled = false)"));
        await c.query("reset role");
        const s: State = { mark: r.mark, pages: this.o.empty ? 0 : r.pages, next: 0, rows: 0 };
        await this.save(c, s);
        return s;
      });
      this.log(`${parts.length} tables created`);
    }

    // 2. Copy the jobs, a few megabytes at a time, in the order they lie on disk.
    const cols = await this.step("Columns", (c) =>
      this.one<{ x: string }>(c, "select string_agg(quote_ident(attname), ', ' order by attnum) as x from pg_attribute where attrelid = 'jobs'::regclass and attnum > 0 and not attisdropped and attgenerated = ''"),
    );
    let said = Date.now();
    for (let n = 0; st.next < st.pages; n++) {
      if (late() || (this.o.maxSteps != null && n >= this.o.maxSteps)) return paused();
      const t = Date.now();
      const from: State = st;
      st = await this.tx(`Copy from page ${from.next}`, async (c) => {
        // Read the note again: if the connection was lost right after a step was saved, that step must not run twice.
        const now = JSON.parse((await this.one<{ value: string }>(c, "select value from ingest_meta where key = $1 for update", [STATE])).value) as State;
        if (now.next !== from.next) return now;
        const to = now.next + (this.o.pages ?? 500);
        const r = await c.query(`insert into jobs_new (${cols.x}) select ${cols.x} from jobs where ctid >= '(${now.next},0)'::tid and ctid < '(${to},0)'::tid`);
        const s: State = { ...now, next: to, rows: now.rows + (r.rowCount ?? 0) };
        await this.save(c, s);
        return s;
      });
      if (Date.now() - said > 60_000 || st.next >= st.pages) {
        this.log(`Copied ${st.rows} jobs (${Math.min(100, Math.round((100 * st.next) / st.pages))}%)`);
        said = Date.now();
      }
      await wait(Math.min(10, ((Date.now() - t) / 1000) * (this.o.rest ?? 0.5)));
    }

    // 3. The same indexes as the live table: on the big countries one by one, then on all of them together, which
    //    picks up the ones already made.
    const big = await this.step("Sizes", async (c) => (await c.query("select relid::regclass::text as t from pg_partition_tree('jobs_new') where isleaf and pg_relation_size(relid) > 16 * 1048576 order by pg_relation_size(relid)")).rows.map((r) => r.t as string));
    const live = await this.step("Indexes", async (c) =>
      (await c.query("select c.relname as name, pg_get_indexdef(i.indexrelid) as def, i.indisunique as uniq from pg_index i join pg_class c on c.oid = i.indexrelid where i.indrelid = 'jobs'::regclass and not i.indisprimary and i.indisvalid order by 1")).rows as { name: string; def: string; uniq: boolean }[],
    );
    const uniq = live.find((x) => x.uniq);
    if (uniq) throw new Error(`Index ${uniq.name} is unique, which tables split by country can't keep.`);
    if (late()) return paused();
    await this.step("Main index", async (c) => {
      if (await this.exists(c, "jobs_new_pkey")) return;
      this.log("Building the main index");
      await c.query("alter table jobs_new add constraint jobs_new_pkey primary key (id, country)");
    });
    for (const ix of live) {
      const make = (name: string, table: string) =>
        this.step(`Index ${name}`, async (c) => {
          if (await this.exists(c, name)) return;
          this.log(`Building index ${name}`);
          await c.query(ix.def.replace(/^CREATE INDEX \S+ ON \S+/, () => `create index ${name} on ${table}`));
        });
      for (const t of big) {
        if (late()) return paused();
        if (!(await this.step("Look", (c) => this.exists(c, `${ix.name}_new`)))) await make(`${t}_${ix.name}`, t);
      }
      if (late()) return paused();
      await make(`${ix.name}_new`, "jobs_new");
    }

    // 4. The same access as before, and a small sample so Postgres plans searches well.
    await this.step("Access", async (c) => {
      const g = await c.query(
        `select case when a.grantee = 0 then 'public' else quote_ident(r.rolname) end as who, a.privilege_type as what
         from pg_class c cross join lateral aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee where c.oid = 'jobs'::regclass and a.grantee <> c.relowner`,
      );
      for (const r of g.rows) await c.query(`grant ${r.what} on jobs_new to ${r.who}`);
    });
    this.log("Sampling the new tables");
    await this.step("Sample", (c) => c.query("analyze jobs_new"));

    // 5. Switch over. Waits at most 5 s for its turn, so the website never queues up behind it, then tries again.
    await this.tx("Switch", async (c) => {
      // Lost the connection just after switching? Then it is already done.
      if ((await this.one<{ k: string }>(c, "select relkind::text as k from pg_class where oid = 'jobs'::regclass")).k === "p") return;
      await c.query("set local synchronous_commit = on");
      await c.query("set local lock_timeout = '5s'");
      await c.query("lock table jobs, jobs_new in access exclusive mode");
      if ((await this.one<{ mark: string }>(c, `select ${MARK} as mark`)).mark !== st!.mark) throw new Error(STALE);
      const names = async (t: string) => (await c.query("select quote_ident(c.relname) as n from pg_index i join pg_class c on c.oid = i.indexrelid where i.indrelid = $1::regclass", [t])).rows.map((r) => r.n as string);
      for (const n of await names("jobs")) await c.query(`alter index ${n} rename to ${n}_old`);
      for (const n of await names("jobs_new")) await c.query(`alter index ${n} rename to ${n === "jobs_new_pkey" ? "jobs_pkey" : n.replace(/_new$/, "")}`);
      await c.query("alter table jobs rename to jobs_before_split");
      await c.query("alter table jobs_new rename to jobs");
      await c.query("delete from ingest_meta where key = $1", [STATE]);
    });
    this.log(`Done: ${st.rows} jobs are now in a table per country. The old table is kept as jobs_before_split.`);
    // Back to normal upkeep, one table at a time.
    const parts = await this.step("Upkeep", async (c) => (await c.query("select relid::regclass::text as t from pg_partition_tree('jobs') where isleaf")).rows.map((r) => r.t as string));
    for (const t of parts) await this.step("Upkeep", (c) => c.query(`alter table ${t} reset (autovacuum_enabled)`));
    return "done";
  }
}
