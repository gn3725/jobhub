// One place the site reads jobs from: Postgres when DATABASE_URL is set, else data/jobs.json.
import type { Job } from "./types";
import { toLite, type LiteJob } from "./lite";
import { getJobData } from "./jobs";
import { hasDb, LITE_COLS, q, fromRow, toLiteRow } from "./db";

let dbBroken = false;
/** Use the database when it's configured and working; otherwise fall back to data/jobs.json (e.g. before the first run creates the tables). */
function dbOn() {
  return hasDb() && !dbBroken;
}
function dbFailed(e: unknown) {
  dbBroken = true;
  console.error("Database query failed; using data/jobs.json:", e instanceof Error ? e.message.replace(/postgres\S+/g, "postgres://…") : e);
  setTimeout(() => (dbBroken = false), 60000).unref?.();
}

export interface Filters {
  q?: string;
  mode?: string;
  role?: string;
  country?: string;
  closed?: boolean;
  sort?: "new" | "az";
  offset?: number;
  limit?: number;
}
export interface SearchResult {
  total: number;
  jobs: LiteJob[];
}
export interface Overview {
  updatedAt: string | null;
  isSample: boolean;
  open: number;
  expired: number;
  countryCount: number;
  remotePct: number;
  countries: string[];
  roles: string[];
}

const REGIONS = ["Worldwide", "Europe", "Asia", "Americas", "EMEA", "APAC", "LATAM", "—"];
const clamp = (n: number, lo: number, hi: number, d: number) => (Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.floor(n))) : d);

export function parseFilters(p: URLSearchParams): Filters {
  const v = (k: string) => (p.get(k) || "").slice(0, 100);
  return {
    q: v("q"),
    mode: v("mode") || "All",
    role: v("role") || "All",
    country: v("country") || "All",
    closed: p.get("closed") === "1",
    sort: p.get("sort") === "az" ? "az" : "new",
    offset: clamp(Number(p.get("offset") ?? 0), 0, 100000, 0),
    limit: clamp(Number(p.get("limit") ?? 60), 1, 120, 60),
  };
}

/** The matching rules (the database query mirrors them). */
export function matches(j: Job | LiteJob, f: Filters): boolean {
  const term = (f.q || "").trim().toLowerCase();
  return (
    (f.closed || !j.expiredAt) &&
    (!f.mode || f.mode === "All" || j.mode === f.mode) &&
    (!f.role || f.role === "All" || j.role === f.role) &&
    (!f.country || f.country === "All" || j.country === f.country) &&
    (!term || [j.title, j.company, j.city, j.country, j.role, ...j.skills].join(" ").toLowerCase().includes(term))
  );
}

export async function getOverview(): Promise<Overview> {
  if (dbOn()) {
    try {
      const [s] = await q<{ open: number; expired: number; remote: number; updated: string | null }>(
        "select count(*) filter (where expired_at is null)::int as open, count(*) filter (where expired_at is not null)::int as expired, count(*) filter (where expired_at is null and mode = 'Remote')::int as remote, max(last_seen) as updated from jobs",
      );
      const countries = (await q<{ country: string }>("select country from jobs where expired_at is null group by country order by country")).map((r) => r.country);
      const roles = (await q<{ role: string }>("select role from jobs where expired_at is null group by role order by role")).map((r) => r.role);
      return {
        updatedAt: s.updated ? new Date(s.updated).toISOString() : null,
        isSample: false,
        open: s.open,
        expired: s.expired,
        remotePct: s.open ? Math.round((100 * s.remote) / s.open) : 0,
        countries: countries.filter((c) => c !== "—"),
        countryCount: countries.filter((c) => !REGIONS.includes(c)).length,
        roles,
      };
    } catch (e) {
      dbFailed(e);
    }
  }
  const { jobs, updatedAt, isSample } = getJobData();
  const open = jobs.filter((j) => !j.expiredAt);
  const countries = [...new Set(open.map((j) => j.country))].sort();
  return {
    updatedAt,
    isSample,
    open: open.length,
    expired: jobs.length - open.length,
    remotePct: open.length ? Math.round((100 * open.filter((j) => j.mode === "Remote").length) / open.length) : 0,
    countries: countries.filter((c) => c !== "—"),
    countryCount: countries.filter((c) => !REGIONS.includes(c)).length,
    roles: [...new Set(open.map((j) => j.role))].sort(),
  };
}

export async function searchJobs(f: Filters): Promise<SearchResult> {
  const offset = f.offset ?? 0;
  const limit = f.limit ?? 60;
  if (dbOn()) {
    try {
      const where: string[] = [];
      const params: unknown[] = [];
      const add = (sql: string, v: unknown) => {
        params.push(v);
        where.push(sql.replace("?", `$${params.length}`));
      };
      if (!f.closed) where.push("expired_at is null");
      if (f.mode && f.mode !== "All") add("mode = ?", f.mode);
      if (f.role && f.role !== "All") add("role = ?", f.role);
      if (f.country && f.country !== "All") add("country = ?", f.country);
      const term = (f.q || "").trim().toLowerCase();
      if (term) add("search like ?", `%${term.replace(/[\\%_]/g, (c) => "\\" + c)}%`);
      const w = where.length ? `where ${where.join(" and ")}` : "";
      const order = f.sort === "az" ? "title asc" : "posted_at desc";
      const [{ total }] = await q<{ total: number }>(`select count(*)::int as total from jobs ${w}`, params);
      const rows = await q(`select ${LITE_COLS} from jobs ${w} order by ${order}, id limit ${limit} offset ${offset}`, params);
      return { total, jobs: rows.map((r) => toLiteRow(r as never)) };
    } catch (e) {
      dbFailed(e);
    }
  }
  const all = getJobData().jobs.filter((j) => matches(j, f));
  const sorted = f.sort === "az" ? [...all].sort((a, b) => a.title.localeCompare(b.title)) : all;
  return { total: all.length, jobs: sorted.slice(offset, offset + limit).map(toLite) };
}

export async function getJob(id: string): Promise<Job | undefined> {
  if (dbOn()) {
    try {
      const [r] = await q("select * from jobs where id = $1", [id]);
      return r ? fromRow(r as never) : undefined;
    } catch (e) {
      dbFailed(e);
    }
  }
  return getJobData().jobs.find((j) => j.id === id);
}

export async function similarJobs(job: Job, n = 3): Promise<LiteJob[]> {
  if (dbOn()) {
    try {
      const rows = await q(
        `select ${LITE_COLS} from jobs where expired_at is null and id <> $1 and (role = $2 or skills && $3::text[]) order by posted_at desc limit ${n}`,
        [job.id, job.role, job.skills],
      );
      return rows.map((r) => toLiteRow(r as never));
    } catch (e) {
      dbFailed(e);
    }
  }
  return getJobData()
    .jobs.filter((x) => x.id !== job.id && !x.expiredAt && (x.role === job.role || x.skills.some((s) => job.skills.includes(s))))
    .slice(0, n)
    .map(toLite);
}

/** How many open jobs mention any skill in each group. */
export async function skillCounts(groups: string[][]): Promise<{ counts: number[]; total: number }> {
  if (dbOn()) {
    try {
      const [{ total }] = await q<{ total: number }>("select count(*)::int as total from jobs where expired_at is null");
      const counts = await Promise.all(
        groups.map(async (g) => (await q<{ n: number }>("select count(*)::int as n from jobs where expired_at is null and skills && $1::text[]", [g]))[0].n),
      );
      return { counts, total };
    } catch (e) {
      dbFailed(e);
    }
  }
  const open = getJobData().jobs.filter((j) => !j.expiredAt);
  return { counts: groups.map((g) => open.filter((j) => j.skills.some((x) => g.includes(x))).length), total: open.length };
}

/** Newest job ids to pre-render at build time; the rest render on first visit. */
export async function prerenderIds(n = 300): Promise<string[]> {
  if (hasDb()) return [];
  return getJobData().jobs.slice(0, n).map((j) => j.id);
}
