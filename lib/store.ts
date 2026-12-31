// One place the site reads jobs from: Postgres when DATABASE_URL is set, else data/jobs.json.
import type { Job } from "./types";
import { toLite, type LiteJob } from "./lite";
import { getJobData } from "./jobs";
import { hasDb, isTimeout, isWebsite, LITE_COLS, q, qTimed, fromRow, shown, toLiteRow } from "./db";
import { companyName } from "./format";
import { AREAS, COUNTRIES } from "./places";
import { SKILL_TERMS } from "./normalize";
import { memo, memoKeyed } from "./memo";
import { isLevel, LEVEL_SQL, LEVELS, type Level } from "./level";
import { buildCounts, savedCount, savedPlaces, shareWithReaders, sumBy, tallyJobs, type Tally } from "./counts";
import { cache } from "react";
import { isRichJob, RICH_SQL } from "./quality";

/** The database when it's configured; otherwise data/jobs.json (a local copy without a database). */
function dbOn() {
  return hasDb();
}

/**
 * When the jobs last changed: the weekly crawl writes it at the end of each run (ingest_meta.data_version). Site-wide
 * counts are kept until it changes (or for a day at most), so they are worked out about once a week instead of every
 * hour. Read at most every 10 minutes (one tiny row).
 */
let ver = { v: "", at: 0 };
export async function dataVersion(): Promise<string> {
  if (!hasDb() || Date.now() - ver.at < 600_000) return ver.v;
  ver = { v: ver.v, at: Date.now() };
  try {
    ver.v = (await q<{ value: string }>("select value from ingest_meta where key = 'data_version'"))[0]?.value ?? "";
  } catch {
    // Not readable yet (older database): the counts just fall back to their daily refresh.
  }
  return ver.v;
}
const DAY_MS = 86_400_000;

/**
 * A failed or slow query when the database is set up. It always fails the request (the page shows an error, and the
 * last good copy of a cached page keeps being served). It never answers from the backup file: that file holds only the
 * newest 3,000 jobs, so pages made from it said "3,000 open jobs" and were then cached for hours or a day.
 */
function dbFailed(e: unknown): never {
  if (isTimeout(e)) console.warn("Database query timed out:", e instanceof Error ? e.message : e);
  else console.error("Database query failed:", e instanceof Error ? e.message.replace(/postgres\S+/g, "postgres://…") : e);
  throw e instanceof Error ? e : new Error(String(e));
}

/**
 * Site-wide counts that read the whole jobs table (totals, per field, per place, sitemap starts). The weekly crawl works
 * them out once, with no time limit, and saves them in ingest_meta ("stats:<name>") with that run's data version. The
 * website reads that one row, also when it is from the crawl before. It counts for itself only when nothing was ever
 * saved (a new database). If the row can't be read, the page fails at once: counting the whole table on a database that
 * is already struggling only made it worse.
 * `from` works the same result out of one gentle pass over the table (tallyJobs), so the crawl doesn't read it ten times.
 */
const STATS: Record<string, { live: () => Promise<unknown>; from?: (t: Tally) => unknown }> = {};
function saved<T>(name: string, live: () => Promise<T>, from?: (t: Tally) => T | Promise<T>): () => Promise<T> {
  STATS[name] = { live, from };
  return async () => {
    if (isWebsite()) {
      const r = await q<{ value: string }>("select value from ingest_meta where key = $1", [`stats:${name}`]);
      if (r[0]) {
        try {
          return (JSON.parse(r[0].value) as { ver: string; v: T }).v;
        } catch {
          // A broken row: count live instead.
        }
      }
    }
    return live();
  };
}
/**
 * Run by the weekly crawl just before it writes the new data version: save every site-wide count for that version.
 * With `missingOnly`, counts already saved for this version are kept (a second try after some failed).
 */
export async function saveSiteStats(version: string, missingOnly = false): Promise<{ saved: string[]; failed: string[] }> {
  const out = { saved: [] as string[], failed: [] as string[] };
  // The crawl's login owns ingest_meta. Without this the website can't read the totals, and its home page fails.
  await shareWithReaders("ingest_meta").catch((e) => console.warn(`! Could not share the saved totals: ${e instanceof Error ? e.message : e}`));
  let tally: Promise<Tally> | null = null;
  const pass = () => (tally ??= tallyJobs((m) => console.log(`  ${m}`)));
  const have = new Set(missingOnly ? (await q<{ key: string }>("select key from ingest_meta where key like 'stats:%' and value::json->>'ver' = $1", [version])).map((r) => r.key.slice(6)) : []);
  for (const [name, { live, from }] of Object.entries(STATS)) {
    if (have.has(name)) {
      out.saved.push(name);
      continue;
    }
    try {
      const v = from ? await from(await pass()) : await live();
      await q("insert into ingest_meta (key, value) values ($1, $2) on conflict (key) do update set value = excluded.value", [`stats:${name}`, JSON.stringify({ ver: version, v })]);
      out.saved.push(name);
    } catch (e) {
      console.warn(`! Could not save ${name}: ${e instanceof Error ? e.message : e}`);
      out.failed.push(name);
    }
  }
  try {
    await buildCounts(version, await pass());
    out.saved.push("jobCounts");
  } catch (e) {
    console.warn(`! Could not save jobCounts: ${e instanceof Error ? e.message : e}`);
    out.failed.push("jobCounts");
  }
  return out;
}

export interface Filters {
  q?: string;
  mode?: string;
  role?: string;
  country?: string;
  /** A state/province or city inside the chosen country. */
  place?: string;
  /** Exactly this state/province/emirate (the landing page for a state). */
  region?: string;
  /** Any of these city names (spellings of one city, e.g. "Bengaluru" and "Bangalore"). */
  cities?: string[];
  /** Jobs that ask for this skill. */
  skill?: string;
  /** Internships or fresher/entry-level jobs, read from the title (lib/level.ts). */
  level?: Level;
  closed?: boolean;
  sort?: "new" | "az";
  offset?: number;
  limit?: number;
  /** false: skip counting (the page already knows the count, e.g. from the landing index); total is then 0. */
  count?: boolean;
}
export interface SearchResult {
  total: number;
  jobs: LiteJob[];
  /** More than `total` jobs match (a word search stops counting at 1,000). */
  more?: boolean;
}
export interface Overview {
  updatedAt: string | null;
  isSample: boolean;
  open: number;
  expired: number;
  countryCount: number;
  remotePct: number;
  /** Real countries first (most jobs first), then multi-country areas like "Worldwide" or "Europe". */
  countries: { name: string; count: number }[];
  roles: string[];
}
export interface Places {
  regions: { name: string; count: number }[];
  cities: { name: string; count: number }[];
}

/** Keep the country list to real countries and a few areas, ordered by how many jobs they have. */
function countryList(counts: Map<string, number>): { name: string; count: number }[] {
  const rows = [...counts].map(([name, count]) => ({ name, count }));
  const by = (a: { name: string; count: number }, b: { name: string; count: number }) => b.count - a.count || a.name.localeCompare(b.name);
  return [...rows.filter((r) => COUNTRIES.has(r.name)).sort(by), ...rows.filter((r) => AREAS.has(r.name)).sort(by)];
}

const clamp = (n: number, lo: number, hi: number, d: number) => (Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.floor(n))) : d);

export function parseFilters(p: URLSearchParams): Filters {
  const v = (k: string) => (p.get(k) || "").slice(0, 100);
  return {
    q: v("q"),
    mode: v("mode") || "All",
    role: v("role") || "All",
    country: v("country") || "All",
    place: v("place"),
    closed: p.get("closed") === "1",
    sort: p.get("sort") === "az" ? "az" : "new",
    offset: clamp(Number(p.get("offset") ?? 0), 0, 100000, 0),
    limit: clamp(Number(p.get("limit") ?? 60), 1, 120, 60),
  };
}

/** Search words: every word must appear in the job, in any order. Words are matched whole, or by their start
 *  ("market" finds "marketing", "doctor" finds "doctors"), never in the middle of another word ("ai" doesn't find "email"). */
export function searchWords(q?: string): string[] {
  return [...new Set((q || "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean))].slice(0, 8);
}

/** Common job-ad short forms: a search for one also finds the others. */
const ALIASES: Record<string, string[]> = {
  ads: ["advertising", "ppc"],
  advertising: ["ads", "ppc"],
  ppc: ["pay per click", "paid search", "google ads"],
  adwords: ["google ads", "ppc"],
  sem: ["search engine marketing", "paid search"],
  seo: ["search engine optimization", "search engine optimisation"],
  smm: ["social media"],
  hr: ["human resources", "people ops"],
  qa: ["quality assurance", "tester"],
  ux: ["user experience"],
  ml: ["machine learning"],
  ai: ["artificial intelligence", "machine learning"],
  js: ["javascript"],
  doctor: ["physician"],
  physician: ["doctor"],
  dev: ["developer"],
};
/** Each search word with the other spellings that count as a match for it. */
export function searchTerms(q?: string): string[][] {
  return searchWords(q).map((w) => [w, ...(ALIASES[w] ?? ALIASES[w.replace(/s$/, "")] ?? [])]);
}

/**
 * Known skills the whole search names, by the skill's name or any word the skill tagger counts as a mention:
 * "ppc", "paid search" and "adwords" all name "SEM / Google Ads"; "performance marketing" names "Growth marketing".
 * Jobs tagged with that skill match even when the words themselves aren't in the title.
 */
const SKILL_WORDS: Record<string, string> = { sem: "SEM / Google Ads" };
export function searchSkills(q?: string): string[] {
  const s = (q || "").toLowerCase().replace(/[^\p{L}\p{N}+#./&]+/gu, " ").trim();
  if (!s) return [];
  return SKILL_TERMS.filter(([name, terms]) => name.toLowerCase() === s || terms.includes(s) || SKILL_WORDS[s] === name).map(([name]) => name);
}

/** Words of 4+ letters also match longer words that start with them; shorter ones ("seo", "ai", "hr") only whole. */
const prefixOk = (w: string) => w.length >= 4;
/** True when the text has the word (or phrase) at a word start. Plural "s" is optional, like the database's stemming. */
function hasWord(text: string, alt: string): boolean {
  const toks = alt.split(" ");
  const last = toks.length - 1;
  const pat = toks
    .map((t, i) => {
      const base = t.length > 3 && t.endsWith("s") ? t.slice(0, -1) : t;
      const esc = base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return i === last && prefixOk(t) ? esc : `${esc}(?:e?s)?(?![\\p{L}\\p{N}])`;
    })
    .join("[^\\p{L}\\p{N}]+");
  return new RegExp(`(?<![\\p{L}\\p{N}])${pat}`, "u").test(text);
}
const hasAll = (text: string, terms: string[][]) => terms.every((t) => t.some((alt) => hasWord(text, alt)));
/** The parts of a job that say what it is: title, field, skills, company and place (not the summary). */
const mainText = (j: Job | LiteJob) => [j.title, j.role, ...j.skills, j.company, j.city, j.region ?? "", j.country].join(" · ").toLowerCase();
const fullText = (j: Job | LiteJob) => mainText(j) + " · " + ("summary" in j ? j.summary || "" : "").toLowerCase();

/** How well a job fits the words: 0 = all in the title, 1 = all in title/field/skills/company/place, 2 = needs the summary. */
export function searchRank(j: Job | LiteJob, terms: string[][]): number {
  if (hasAll(j.title.toLowerCase(), terms)) return 0;
  return hasAll(mainText(j), terms) ? 1 : 2;
}


/**
 * The matching rules (the database query mirrors them). Search words must be in the title, field, skills, company or
 * place; with `deep`, the summary counts too (not used by site search).
 */
export function matches(j: Job | LiteJob, f: Filters, deep = false): boolean {
  const terms = searchTerms(f.q);
  return (
    (f.closed || !j.expiredAt) &&
    (!f.mode || f.mode === "All" || j.mode === f.mode) &&
    (!f.role || f.role === "All" || j.role === f.role) &&
    (!f.country || f.country === "All" || j.country === f.country) &&
    (!f.place || j.region === f.place || j.city === f.place) &&
    (!f.region || j.region === f.region) &&
    (!f.cities?.length || f.cities.includes(j.city)) &&
    (!f.skill || j.skills.includes(f.skill)) &&
    (!f.level || isLevel(j.title, f.level)) &&
    (!terms.length || hasAll(deep ? fullText(j) : mainText(j), terms) || searchSkills(f.q).some((k) => j.skills.includes(k)))
  );
}

/** The site-wide totals: three passes over the whole jobs table, so they are kept for an hour (jobs change weekly). */
const dbOverview = memo(DAY_MS, saved("overview", async (): Promise<Overview> => {
  const [s] = await q<{ open: number; expired: number; remote: number; updated: string | null }>(
    "select count(*) filter (where expired_at is null)::int as open, count(*) filter (where expired_at is not null)::int as expired, count(*) filter (where expired_at is null and mode = 'Remote')::int as remote, max(last_seen) as updated from jobs",
  );
  const countries = countryList(new Map((await q<{ country: string; n: number }>("select country, count(*)::int as n from jobs where expired_at is null group by country")).map((r) => [r.country, r.n])));
  const roles = (await q<{ role: string }>("select role from jobs where expired_at is null group by role order by role")).map((r) => r.role);
  return {
    updatedAt: s.updated ? new Date(s.updated).toISOString() : null,
    isSample: false,
    open: s.open,
    expired: s.expired,
    remotePct: s.open ? Math.round((100 * s.remote) / s.open) : 0,
    countries,
    countryCount: countries.filter((c) => COUNTRIES.has(c.name)).length,
    roles,
  };
}, (t) => {
  const countries = countryList(sumBy(t.groups, (g) => g.country, (g) => g.n));
  return {
    updatedAt: t.lastSeen ? new Date(t.lastSeen).toISOString() : null,
    isSample: false,
    open: t.open,
    expired: t.expired,
    remotePct: t.open ? Math.round((100 * t.groups.reduce((a, g) => a + (g.mode === "Remote" ? g.n : 0), 0)) / t.open) : 0,
    countries,
    countryCount: countries.filter((c) => COUNTRIES.has(c.name)).length,
    roles: [...new Set(t.groups.map((g) => g.role))].sort(),
  };
}), undefined, dataVersion);

export async function getOverview(): Promise<Overview> {
  if (dbOn()) {
    try {
      return await dbOverview();
    } catch (e) {
      dbFailed(e);
    }
  }
  const { jobs, updatedAt, isSample } = getJobData();
  const open = jobs.filter((j) => !j.expiredAt);
  const counts = new Map<string, number>();
  for (const j of open) counts.set(j.country, (counts.get(j.country) ?? 0) + 1);
  const countries = countryList(counts);
  return {
    updatedAt,
    isSample,
    open: open.length,
    expired: jobs.length - open.length,
    remotePct: open.length ? Math.round((100 * open.filter((j) => j.mode === "Remote").length) / open.length) : 0,
    countries,
    countryCount: countries.filter((c) => COUNTRIES.has(c.name)).length,
    roles: [...new Set(open.map((j) => j.role))].sort(),
  };
}

const perRoleSaved = saved("perRole", async () =>
  (await q<{ role: string; n: number }>("select role, count(*)::int as n from jobs where expired_at is null group by role")).map((r) => ({ name: r.role, count: r.n })),
  (t) => [...sumBy(t.groups, (g) => g.role, (g) => g.n)].map(([name, count]) => ({ name, count })),
);
/** Open jobs per field, in one pass (it used to be one full count per field). */
export async function openPerRole(): Promise<{ name: string; count: number }[]> {
  if (dbOn()) {
    try {
      return await perRoleSaved();
    } catch (e) {
      dbFailed(e);
    }
  }
  const m = new Map<string, number>();
  for (const j of getJobData().jobs) if (!j.expiredAt) m.set(j.role, (m.get(j.role) ?? 0) + 1);
  return [...m].map(([name, count]) => ({ name, count }));
}

/** The SQL "where" clause for the filters (mirrors matches()). */
function whereSql(f: Filters, deep = false): { w: string; params: unknown[]; rank: string | null; find?: { base: string; title: string; any: string } } {
  const where: string[] = [];
  const params: unknown[] = [];
  const add = (sql: string, v: unknown) => {
    params.push(v);
    where.push(sql.replaceAll("?", `$${params.length}`));
  };
  if (!f.closed) where.push("expired_at is null");
  if (f.mode && f.mode !== "All") add("mode = ?", f.mode);
  if (f.role && f.role !== "All") add("role = ?", f.role);
  if (f.country && f.country !== "All") add("country = ?", f.country);
  if (f.place) add("(region = ? or city = ?)", f.place);
  if (f.region) add("region = ?", f.region);
  if (f.cities?.length) add("city = any(?::text[])", f.cities);
  if (f.skill) add("? = any(skills)", f.skill);
  // A fixed expression (no parameter), so Postgres can use the matching partial index.
  if (f.level && LEVEL_SQL[f.level]) where.push(LEVEL_SQL[f.level]);
  // Jobs tagged with a skill the search names count too (see searchSkills).
  const skills = searchSkills(f.q);
  const orSkill = () => {
    if (!skills.length) return "";
    params.push(skills);
    return ` or skills && $${params.length}::text[]`;
  };
  if (!ftsOn) {
    // Until the database has the word index: each word as plain text in the title, company, place, field or skills.
    const ands = searchTerms(f.q).map((t) => {
      const ors = t.map((w) => {
        params.push(`%${w}%`);
        return `search like $${params.length}`;
      });
      return `(${ors.join(" or ")})`;
    });
    if (ands.length) where.push(`(${ands.join(" and ")}${orSkill()})`);
    return { w: where.length ? `where ${where.join(" and ")}` : "", params, rank: null };
  }
  const fwords = f.q && findOn && !f.closed && !deep ? searchSql(f, true, params) : null;
  if (fwords) {
    // The fast indexes (db/schema.sql): the titles of open jobs, and their title, skills and company. A job tagged with
    // a skill the search names matches through the skill's own words, which are in the second index.
    const skillQ = skills.map((k) => {
      params.push(k);
      return `phraseto_tsquery('english', $${params.length})`;
    });
    const any = skillQ.length ? `(${[fwords, ...skillQ].join(" || ")})` : fwords;
    return { w: "", params, rank: null, find: { base: where.join(" and "), title: `${FIND_TITLE} @@ ${fwords}`, any: `${FIND} @@ ${any}` } };
  }
  // The skill is matched inside the word index too (skills are in it, weight B), not as a separate "or skills && …":
  // Postgres can't use the word index for such an "or" and read the whole table instead, which took over 20 s live.
  // phraseto_tsquery splits the skill name the same way the index does; each word then gets weight B (field + skills).
  const words = searchSql(f, deep, params);
  const skillQ = skills.map((k) => {
    params.push(k);
    return `to_tsquery('simple', regexp_replace(phraseto_tsquery('english', $${params.length})::text, '''(\\s|$)', ''':B\\1', 'g'))`;
  });
  const rank = words && skillQ.length ? `(${[words, ...skillQ].join(" || ")})` : words;
  if (rank) where.push(`fts @@ ${rank}`);
  return { w: where.length ? `where ${where.join(" and ")}` : "", params, rank };
}

/**
 * Whether the database has the word-search column yet. The nightly crawl adds it (db/schema.sql); until then, a site
 * deployed first keeps searching the old way instead of failing. Checked again every 10 minutes.
 */
let ftsOn = false;
/** Whether the database has the fast search index (jobs_find, db/schema.sql) yet. */
let findOn = false;
/** The country tables of a split jobs table (db/split-by-country.sql) with their share of all jobs; empty when it is one piece. */
let parts: { name: string; share: number }[] = [];
let ftsCheckedAt = 0;
/** For tests: look at the table again on the next search. */
export const recheckSearch = () => (ftsCheckedAt = 0);
const FIND_TITLE = "jobs_find_title(title)";
const FIND = "jobs_find(title, skills, company)";
async function checkFts() {
  if (Date.now() - ftsCheckedAt < 600_000) return;
  ftsCheckedAt = Date.now();
  const [r] = await q<{ fts: boolean; find: boolean; parts: { name: string; n: number }[] | null }>(
    "select exists (select 1 from information_schema.columns where table_name = 'jobs' and column_name = 'fts') as fts, (select count(*) from pg_indexes where tablename = 'jobs' and indexname in ('jobs_find', 'jobs_find_title')) = 2 as find, (select json_agg(json_build_object('name', quote_ident(c.relname), 'n', greatest(c.reltuples, 1)) order by c.relname) from pg_inherits i join pg_class c on c.oid = i.inhrelid where i.inhparent = to_regclass('jobs') and c.reltuples <> 0) as parts",
  );
  ftsOn = !!r?.fts;
  findOn = !!r?.find;
  const all = (r?.parts ?? []).reduce((a, p) => a + p.n, 0);
  parts = (r?.parts ?? []).map((p) => ({ name: p.name, share: p.n / all }));
}

/**
 * "The first `cap` + 1 matching jobs". On a table split by country Postgres reads the countries one after another, so a
 * worldwide search would stop inside the first ones and never show the rest. There it takes some from every country
 * instead, more from the ones with more jobs. `limit` can tighten the limit (SQL). A search in one country needs none of this.
 */
function firstMatches(f: Filters, select: string, where: string, cap: number, limit = `${cap + 1}`): string {
  if (!parts.length || (f.country && f.country !== "All")) return `${select}, 0 as part__, ${cap} as cap__ from jobs ${where} limit ${limit}`;
  return parts
    .map((p, i) => {
      const each = Math.ceil(10 + (cap - 10) * Math.sqrt(p.share));
      return `(${select}, ${i} as part__, ${each} as cap__ from ${p.name} as jobs ${where} limit least(${each + 1}, ${limit}))`;
    })
    .join(" union all ");
}
/** True when some country (or the whole search) had more matches than it may show. */
const CUT_SHORT = "exists (select 1 from m group by part__, r, cap__ having count(*) > cap__)";

/**
 * The search words as a Postgres full-text query (mirrors hasWord): every word, or one of its other spellings, must be
 * in the job. Weights A–C are the title, field/skills and company/place; D is the summary, searched only when `deep`.
 * Each word is read with English stemming ("doctors" = "doctor") and as written (so "it" or "go" still count).
 */
function searchSql(f: Filters, deep: boolean, params: unknown[]): string | null {
  const weights = deep ? "" : "ABC";
  // Part-of-a-word matching ("softw" -> "software") only on the words as written: on a stemmed word it would match far
  // too much ("ads" stems to "ad", and "ad*" finds "administration").
  const text = (t: string[], prefix: boolean) =>
    t
      .map((alt) => {
        const toks = alt.split(" ");
        return `(${toks.map((w, i) => `${w}:${prefix && i === toks.length - 1 && prefixOk(w) ? "*" : ""}${weights}`.replace(/:$/, "")).join(" <-> ")})`;
      })
      .join(" | ");
  const parts = searchTerms(f.q).map((t) => {
    params.push(text(t, false), text(t, true));
    return `(to_tsquery('english', $${params.length - 1}) || to_tsquery('simple', $${params.length}))`;
  });
  return parts.length ? `(${parts.join(" && ")})` : null;
}

const COUNT_CAP = 1000;
/** With the fast index, a word search reads at most this many matching jobs ("300+"), so it stays quick on a slow disk. */
const FIND_CAP = 300;
const SEARCH_MS = 20_000;

/**
 * Searches and listings, kept for 6 hours per search (jobs change once a week). The same search from many visitors,
 * RSS readers or Google then reads the database once. Only in the website, and never a result from the backup file.
 */
const searchCached = memoKeyed(6 * 3600_000, 2000, (f: Filters) => searchJobsNow(f), () => true);
export function searchJobs(f: Filters): Promise<SearchResult> {
  return isWebsite() && hasDb() ? searchCached(f) : searchJobsNow(f);
}

async function searchJobsNow(f: Filters): Promise<SearchResult> {
  const offset = f.offset ?? 0;
  const limit = f.limit ?? 60;
  const order = f.sort === "az" ? "title asc" : "posted_at desc";
  if (dbOn()) {
    try {
      if (f.q) await checkFts();
      // Words must be in the title, field, skills, company or place. The summary is never enough on its own: a job
      // that only mentions "performance" and "marketing" somewhere in its text looks random to the person searching.
      const started = Date.now();
      const s = whereSql(f);
      if (s.find) {
        // The simple, fast search: at most FIND_CAP jobs with the words in the title, newest first among them, then
        // (if there are fewer) jobs with them in the skills or company. Both come straight from the indexes, so only
        // the jobs shown are read from disk. Count shows "300+" when there are more.
        const { base, title, any } = s.find;
        const and = base ? `${base} and ` : "";
        const rows = await qTimed<Record<string, unknown> & { n__: number; cut__: boolean }>(
          `with t as materialized (${firstMatches(f, `select ${LITE_COLS}, 1 as r`, `where ${and}${title}`, FIND_CAP)}),
           o as materialized (${firstMatches(f, `select ${LITE_COLS}, 0 as r`, `where ${and}${any} and not (${title})`, FIND_CAP, `greatest(0, ${FIND_CAP + 1} - (select count(*) from t))`)}),
           m as (select * from t union all select * from o)
           select *, (select count(*)::int from m) as n__, ${CUT_SHORT} as cut__ from m order by ${f.sort === "az" ? "" : "r desc, "}${order}, id limit ${limit} offset ${offset}`,
          s.params,
          SEARCH_MS,
        );
        const n = rows[0]?.n__ ?? offset;
        const ms = Date.now() - started;
        if (ms > 2000) console.warn(`Slow search ${ms} ms (fast index):`, JSON.stringify(f));
        const more = n > FIND_CAP || !!rows[0]?.cut__;
        return { total: Math.min(n, FIND_CAP), jobs: rows.map((r) => toLiteRow(r as never)), ...(more ? { more: true } : {}) };
      }
      if (f.q) {
        // A word search reads at most COUNT_CAP matching jobs, once, and both counts and sorts those ("1,000+"). Every
        // job read is a disk read on the live database, so reading all 30,000 jobs that say "marketing" (to count them
        // and rank them) took over 20 s there. Best matches first (words in the title count most), then newest or A–Z.
        // Gives up after 20 s (the page then says "try again").
        const by = s.rank && f.sort !== "az" ? "r desc, " : "";
        const rows = await qTimed<Record<string, unknown> & { n__: number; cut__: boolean }>(
          `with m as materialized (${firstMatches(f, `select ${LITE_COLS}${s.rank ? `, ts_rank(fts, ${s.rank}) as r` : ", 0 as r"}`, s.w, COUNT_CAP)})
           select *, (select count(*)::int from m) as n__, ${CUT_SHORT} as cut__ from m order by ${by}${order}, id limit ${limit} offset ${offset}`,
          s.params,
          SEARCH_MS,
        );
        const n = rows[0]?.n__ ?? offset;
        const ms = Date.now() - started;
        if (ms > 2000) console.warn(`Slow search ${ms} ms (${s.rank ? "word index" : "plain"}):`, JSON.stringify(f));
        const more = n > COUNT_CAP || !!rows[0]?.cut__;
        return { total: Math.min(n, COUNT_CAP), jobs: rows.map((r) => toLiteRow(r as never)), ...(more ? { more: true } : {}) };
      }
      // All open jobs (no filter): the total is the site-wide count, not a count over 500k rows on every listing page.
      const all = s.w === "where expired_at is null" && !s.params.length;
      // Other listings (a country, a field, a city…) add up the totals the crawl saved, when those can answer.
      const known = f.count === false ? 0 : all ? (await getOverview()).open : isWebsite() ? await savedCount(f, await dataVersion()) : null;
      const [counted] = known != null ? [{ total: known }] : await q<{ total: number }>(`select count(*)::int as total from jobs ${s.w}`, s.params);
      const rows = await q<Record<string, unknown>>(`select ${LITE_COLS} from jobs ${s.w} order by ${order}, id limit ${limit} offset ${offset}`, s.params);
      return { total: counted.total, jobs: rows.map((r) => toLiteRow(r as never)) };
    } catch (e) {
      // The country tables were just removed (db/split-by-country-undo.sql): look again and search the single table.
      if (parts.length && (e as { code?: string }).code === "42P01") {
        parts = [];
        ftsCheckedAt = 0;
        return searchJobsNow(f);
      }
      // A search that ran out of time: report it (the page says "try again") rather than switching the whole site
      // to the small backup file.
      if (f.q && isTimeout(e)) {
        console.warn("Search timed out:", JSON.stringify(f));
        throw e;
      }
      dbFailed(e);
    }
  }
  const jobs = getJobData().jobs;
  const all = jobs.filter((j) => matches(j, f));
  const terms = searchTerms(f.q);
  const sorted = [...all].sort((a, b) => (terms.length && f.sort !== "az" ? searchRank(a, terms) - searchRank(b, terms) : 0) || (f.sort === "az" ? a.title.localeCompare(b.title) : 0));
  return { total: all.length, jobs: sorted.slice(offset, offset + limit).map(toLite) };
}

/**
 * When the database is set up but a query fails, pages that search engines cache (job pages, job sitemaps) must fail
 * too, instead of quietly using the small backup file: a job missing from that file would be cached as "not found"
 * and dropped from Google. A failed page is retried on the next visit and the last good copy keeps being served.
 */
function strictFail(e: unknown): never {
  dbFailed(e);
  throw new Error("Database unavailable", { cause: e });
}

/** The crawl closes a job nobody has seen for this long. */
const UNSEEN_DAYS = 21;
/**
 * A job from before the tables were split by country. Those tables started empty, and the old table was kept as
 * jobs_before_split: without this, every job page Google already knows would be "not found". Only job pages use it;
 * lists, searches, counts and sitemaps show the new tables alone. Nothing updates the old table, so its jobs close
 * once they have gone unseen for 21 days. Once that table is deleted, these pages are simply not found.
 */
async function oldJob(id: string): Promise<Job | undefined> {
  const [r] = await q("select * from jobs_before_split where id = $1", [id]).catch((e) => {
    if ((e as { code?: string }).code === "42P01") return []; // no such table
    throw e;
  });
  if (!r) return undefined;
  const job = shown(fromRow(r as never));
  const closes = new Date(job.lastSeen ?? job.postedAt).getTime() + UNSEEN_DAYS * DAY_MS;
  return job.expiredAt || closes > Date.now() ? job : { ...job, expiredAt: new Date(closes).toISOString() };
}

/** A job page asks twice (its title and its body); React's cache makes that one database read per render. */
export const getJob = cache(async (id: string): Promise<Job | undefined> => {
  if (hasDb()) {
    try {
      const [r] = await q("select * from jobs where id = $1", [id]);
      return r ? shown(fromRow(r as never)) : await oldJob(id);
    } catch (e) {
      strictFail(e);
    }
  }
  return getJobData().jobs.find((j) => j.id === id);
});

/** The newest open jobs per field, kept for a day: every job page shows 3 of them, so it costs no query per page. */
const newestInRole = memoKeyed(
  DAY_MS,
  200,
  async (role: string) => (await q(`select ${LITE_COLS} from jobs where expired_at is null and role = $1 order by posted_at desc limit 8`, [role])).map((r) => toLiteRow(r as never)),
);

export async function similarJobs(job: Job, n = 3): Promise<LiteJob[]> {
  if (dbOn()) {
    try {
      return (await newestInRole(job.role)).filter((j) => j.id !== job.id).slice(0, n);
    } catch (e) {
      dbFailed(e);
    }
  }
  return getJobData()
    .jobs.filter((x) => x.id !== job.id && !x.expiredAt && (x.role === job.role || x.skills.some((s) => job.skills.includes(s))))
    .slice(0, n)
    .map(toLite);
}

/** Newest job ids to pre-render at build time; the rest render on first visit. */
export async function prerenderIds(n = 300): Promise<string[]> {
  if (hasDb()) return [];
  return getJobData().jobs.slice(0, n).map((j) => j.id);
}

/** States/provinces and cities inside one country, with open-job counts, for the second location filter. */
export async function getPlaces(country: string): Promise<Places> {
  const skip = (name: string | null | undefined) => !name || name === "—" || name === "Remote" || name === country;
  const top = (m: Map<string, number>, n: number) => [...m].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, n);
  const alpha = (m: Map<string, number>) => [...m].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name));
  const regions = new Map<string, number>(), cities = new Map<string, number>();
  if (dbOn()) {
    try {
      const rows =
        (isWebsite() ? await savedPlaces(country, await dataVersion()) : null) ??
        (await q<{ region: string | null; city: string; n: number }>("select region, city, count(*)::int as n from jobs where expired_at is null and country = $1 group by region, city", [country]));
      for (const r of rows) {
        if (!skip(r.region)) regions.set(r.region!, (regions.get(r.region!) ?? 0) + r.n);
        if (!skip(r.city) && r.city !== r.region) cities.set(r.city, (cities.get(r.city) ?? 0) + r.n);
      }
      return { regions: alpha(regions), cities: top(cities, 150) };
    } catch (e) {
      dbFailed(e);
    }
  }
  for (const j of getJobData().jobs) {
    if (j.expiredAt || j.country !== country) continue;
    if (!skip(j.region)) regions.set(j.region!, (regions.get(j.region!) ?? 0) + 1);
    if (!skip(j.city) && j.city !== j.region) cities.set(j.city, (cities.get(j.city) ?? 0) + 1);
  }
  return { regions: alpha(regions), cities: top(cities, 150) };
}

export interface SitemapJob {
  id: string;
  lastmod: string;
}
/** Jobs that belong in the sitemap: open ones, plus ones closed in the last 30 days so search engines see them close. */
const SITEMAP_WHERE = "expired_at is null or expired_at > now() - interval '30 days'";
const inSitemap = (j: Job, now = Date.now()) => !j.expiredAt || now - Date.parse(j.expiredAt) < 30 * 86400000;
const lastmodOf = (j: Pick<Job, "postedAt" | "lastSeen" | "expiredAt">) => j.expiredAt ?? j.lastSeen ?? j.postedAt;

/** strict: fail rather than count the backup file when the database is down (the sitemap index). */
/** Counted at most once an hour: Google asks for the sitemap index often, and the count reads the whole table. */
const dbSitemapCount = memo(DAY_MS, saved("sitemapCount", async () => (await q<{ n: number }>(`select count(*)::int as n from jobs where ${SITEMAP_WHERE}`))[0].n, (t) => t.inSitemap), undefined, dataVersion);

export async function sitemapJobCount(strict = false): Promise<number> {
  if (strict ? hasDb() : dbOn()) {
    try {
      return await dbSitemapCount();
    } catch (e) {
      if (strict) strictFail(e);
      dbFailed(e);
    }
  }
  return getJobData().jobs.filter((j) => inSitemap(j)).length;
}

/**
 * Where each sitemap file starts: the (posted_at, id) of every `per`-th job, found in one pass and kept until the jobs change.
 * A file then reads its jobs straight from the index from that point, instead of skipping (OFFSET) up to 600k rows,
 * which made the last files take seconds each time Google fetched them.
 */
/** Jobs per sitemap file (lib/sitemap.ts). The crawl saves the file starts for this size. */
export const SITEMAP_PER_FILE = 10000;
const startsQuery = (per: number) => async () =>
  (
    await q<{ p: string | Date; id: string }>(
      `select p, id from (select posted_at as p, id, row_number() over (order by posted_at desc, id) as rn from jobs where ${SITEMAP_WHERE}) t where (rn - 1) % ${per} = 0 order by rn`,
    )
  ).map((r) => ({ p: new Date(r.p).toISOString(), id: r.id }));
const sitemapStarts = new Map<number, () => Promise<{ p: string; id: string }[]>>([
  [SITEMAP_PER_FILE, memo(DAY_MS, saved("sitemapStarts", startsQuery(SITEMAP_PER_FILE)), undefined, dataVersion)],
]);
function dbSitemapStarts(per: number) {
  if (!sitemapStarts.has(per)) sitemapStarts.set(per, memo(DAY_MS, startsQuery(per), undefined, dataVersion));
  return sitemapStarts.get(per)!();
}

/**
 * Where each file of the rich-jobs sitemap starts. Only jobs with a real description (lib/quality.ts) are listed, because
 * the other job pages ask not to be. The crawl saves this after making the index jobs_rich_posted; until its first run
 * the website gets null and lists every job as before, rather than read the whole table without the index.
 */
const RICH_WHERE = `${RICH_SQL} and (${SITEMAP_WHERE})`;
const countRichStarts = async () =>
  (
    await q<{ p: string | Date; id: string }>(
      `select p, id from (select posted_at as p, id, row_number() over (order by posted_at desc, id) as rn from jobs where ${RICH_WHERE}) t where (rn - 1) % ${SITEMAP_PER_FILE} = 0 order by rn`,
    )
  ).map((r) => ({ p: new Date(r.p).toISOString(), id: r.id }));
const savedRichStarts = saved("richStarts", async () => (isWebsite() ? null : countRichStarts()));
/** After job pages were filled between crawls: list the new ones too. Returns how many sitemap files there are. */
export async function saveRichStarts(version: string): Promise<number> {
  const v = await countRichStarts();
  await q("insert into ingest_meta (key, value) values ('stats:richStarts', $1) on conflict (key) do update set value = excluded.value", [JSON.stringify({ ver: version, v })]);
  return v.length;
}
// "Not saved yet" is not kept, so the shorter sitemap appears soon after the crawl.
const richStarts = memo<{ p: string; id: string }[] | null>(DAY_MS, savedRichStarts, (v) => v !== null, dataVersion);

/** How many job sitemap files there are. Fails rather than count the backup file when the database is down. */
export async function sitemapFileCount(): Promise<number> {
  if (!hasDb()) return Math.max(1, Math.ceil(getJobData().jobs.filter((j) => inSitemap(j) && isRichJob(j)).length / SITEMAP_PER_FILE));
  let starts: { p: string; id: string }[] | null = null;
  try {
    starts = await richStarts();
  } catch (e) {
    strictFail(e);
  }
  return Math.max(1, starts ? starts.length : Math.ceil((await sitemapJobCount(true)) / SITEMAP_PER_FILE));
}

/** The jobs in the n-th sitemap file (0 is the newest). */
export async function sitemapFile(n: number): Promise<SitemapJob[]> {
  if (!hasDb()) {
    return getJobData()
      .jobs.filter((j) => inSitemap(j) && isRichJob(j))
      .slice(n * SITEMAP_PER_FILE, (n + 1) * SITEMAP_PER_FILE)
      .map((j) => ({ id: j.id, lastmod: lastmodOf(j) }));
  }
  try {
    const starts = await richStarts();
    if (starts) {
      const start = starts[n];
      if (!start) return [];
      const rows = await q<{ id: string; lastmod: string | Date }>(
        `select id, coalesce(expired_at, last_seen, posted_at) as lastmod from jobs where ${RICH_WHERE} and posted_at <= $1 and (posted_at < $1 or id >= $2) order by posted_at desc, id limit $3`,
        [start.p, start.id, SITEMAP_PER_FILE],
      );
      return rows.map((r) => ({ id: r.id, lastmod: new Date(r.lastmod).toISOString() }));
    }
  } catch (e) {
    strictFail(e);
  }
  return sitemapJobs(n * SITEMAP_PER_FILE, SITEMAP_PER_FILE);
}

export async function sitemapJobs(offset: number, limit: number): Promise<SitemapJob[]> {
  if (hasDb()) {
    try {
      const cols = "id, coalesce(expired_at, last_seen, posted_at) as lastmod";
      let rows: { id: string; lastmod: string | Date }[];
      if (offset % limit === 0) {
        const start = (await dbSitemapStarts(limit))[offset / limit];
        if (!start) return [];
        // Newest first, then by id: everything from the start row on (same order as the jobs_posted_id index).
        rows = await q(
          `select ${cols} from jobs where (${SITEMAP_WHERE}) and posted_at <= $1 and (posted_at < $1 or id >= $2) order by posted_at desc, id limit $3`,
          [start.p, start.id, limit],
        );
      } else {
        rows = await q(`select ${cols} from jobs where ${SITEMAP_WHERE} order by posted_at desc, id limit $1 offset $2`, [limit, offset]);
      }
      return rows.map((r) => ({ id: r.id, lastmod: new Date(r.lastmod).toISOString() }));
    } catch (e) {
      strictFail(e);
    }
  }
  return getJobData()
    .jobs.filter((j) => inSitemap(j))
    .slice(offset, offset + limit)
    .map((j) => ({ id: j.id, lastmod: lastmodOf(j) }));
}

/** What a set of jobs looks like: who is hiring, how many are remote or hybrid, which skills come up, how many show pay. */
export interface FacetStats {
  companies: { name: string; count: number }[];
  modes: Record<string, number>;
  skills: { name: string; count: number }[];
  withPay: number;
  newest: string | null;
}

/** Facts for a landing page are worked out from at most this many of its newest jobs (scaled up when there are more). */
const FACET_SAMPLE = 2000;
/** Kept for 6 hours per page: a page asks twice (its description and its body) and the jobs change weekly. */
const facetCached = memoKeyed(6 * 3600_000, 2000, ([f, total]: [Filters, number | undefined]) => facetStatsNow(f, total), () => true);
/** `total`: how many jobs match, when the page already knows (saves a count on big pages). */
export function facetStats(f: Filters, total?: number): Promise<FacetStats> {
  return isWebsite() && hasDb() ? facetCached([f, total]) : facetStatsNow(f, total);
}

/** Tally companies, work modes and skills. `scale` turns counts from a sample into estimates for the whole set. */
function tallyFacets(rows: { company: string; mode: string; skills: string[] | null; pay: string | null; posted_at: string | Date }[], scale = 1): FacetStats {
  const tally = (names: string[], n: number) => {
    const m = new Map<string, number>();
    for (const k of names) m.set(k, (m.get(k) ?? 0) + 1);
    return [...m].map(([name, count]) => ({ name, count: Math.round(count * scale) })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, n);
  };
  const newest = rows.reduce<number | null>((a, r) => Math.max(a ?? 0, new Date(r.posted_at).getTime()), null);
  return {
    companies: tally(rows.map((r) => companyName(r.company)), 8),
    modes: Object.fromEntries(tally(rows.map((r) => r.mode), 3).map((r) => [r.name, r.count])),
    skills: tally(rows.flatMap((r) => r.skills ?? []), 12),
    withPay: Math.round(rows.filter((r) => r.pay).length * scale),
    newest: newest ? new Date(newest).toISOString() : null,
  };
}

async function facetStatsNow(f: Filters, total?: number): Promise<FacetStats> {
  if (dbOn()) {
    try {
      if (f.q) await checkFts();
      // One read of the newest FACET_SAMPLE jobs, tallied here. It used to be four counts over every matching job;
      // on a page for a big country that read hundreds of thousands of rows from disk each time Google visited.
      const { w, params } = whereSql(f);
      const rows = await q<{ company: string; mode: string; skills: string[] | null; pay: string | null; posted_at: string | Date }>(
        `select company, mode, skills, pay, posted_at from jobs ${w} order by posted_at desc limit ${FACET_SAMPLE + 1}`,
        params,
      );
      if (rows.length <= FACET_SAMPLE) return tallyFacets(rows);
      // More jobs than the sample: scale the counts up to the total (counted only if the page didn't give it).
      const n = total ?? (await q<{ n: number }>(`select count(*)::int as n from jobs ${w}`, params))[0].n;
      return tallyFacets(rows.slice(0, FACET_SAMPLE), n / FACET_SAMPLE);
    } catch (e) {
      dbFailed(e);
    }
  }
  const jobs = getJobData().jobs.filter((j) => matches(j, f));
  return tallyFacets(jobs.map((j) => ({ company: j.company, mode: j.mode, skills: j.skills, pay: j.pay, posted_at: j.postedAt })));
}

/** One count of open jobs for a field (or skill) in one city. The raw input for the city and role landing pages. */
export interface PlaceRow {
  key: string;
  country: string;
  city: string;
  region: string | null;
  n: number;
}
const placeRowsSaved = saved("placeRows", async () => {
  const [roles, skills] = await Promise.all([
    q<PlaceRow>("select role as key, country, city, region, count(*)::int as n from jobs where expired_at is null group by 1, 2, 3, 4"),
    q<PlaceRow>("select s as key, country, city, region, count(*)::int as n from jobs cross join lateral unnest(skills) s where expired_at is null group by 1, 2, 3, 4"),
  ]);
  return { roles, skills };
}, (t) => {
  const roles = new Map<string, PlaceRow>();
  for (const g of t.groups) {
    const k = [g.role, g.country, g.city, g.region ?? "\t"].join("\n");
    const had = roles.get(k);
    if (had) had.n += g.n;
    else roles.set(k, { key: g.role, country: g.country, city: g.city, region: g.region, n: g.n });
  }
  return { roles: [...roles.values()], skills: t.skills.map((s) => ({ key: s.skill, country: s.country, city: s.city, region: s.region, n: s.n })) };
});
export async function placeRows(): Promise<{ roles: PlaceRow[]; skills: PlaceRow[] }> {
  if (dbOn()) {
    try {
      return await placeRowsSaved();
    } catch (e) {
      dbFailed(e);
    }
  }
  const roles = new Map<string, PlaceRow>(), skills = new Map<string, PlaceRow>();
  const bump = (m: Map<string, PlaceRow>, key: string, j: Job) => {
    const k = [key, j.country, j.city, j.region ?? ""].join("|");
    let r = m.get(k);
    if (!r) m.set(k, (r = { key, country: j.country, city: j.city, region: j.region ?? null, n: 0 }));
    r.n++;
  };
  for (const j of getJobData().jobs) {
    if (j.expiredAt) continue;
    bump(roles, j.role, j);
    for (const s of j.skills) bump(skills, s, j);
  }
  return { roles: [...roles.values()], skills: [...skills.values()] };
}

/** Open remote jobs per field and per skill, for the remote landing pages (/remote-jobs/data-ai, /remote-jobs/python). */
type KeyN = { key: string; n: number };
const remoteRowsSaved = saved("remoteRows", async () => {
  const [roles, skills, countries] = await Promise.all([
    q<KeyN>("select role as key, count(*)::int as n from jobs where expired_at is null and mode = 'Remote' group by 1"),
    q<KeyN>("select s as key, count(*)::int as n from jobs cross join lateral unnest(skills) s where expired_at is null and mode = 'Remote' group by 1"),
    q<KeyN>("select country as key, count(*)::int as n from jobs where expired_at is null and mode = 'Remote' group by 1"),
  ]);
  return { roles, skills, countries };
}, (t) => {
  const rows = (m: Map<string, number>) => [...m].filter(([, n]) => n > 0).map(([key, n]) => ({ key, n }));
  const remote = t.groups.filter((g) => g.mode === "Remote");
  return { roles: rows(sumBy(remote, (g) => g.role, (g) => g.n)), skills: rows(sumBy(t.skills, (s) => s.skill, (s) => s.remote)), countries: rows(sumBy(remote, (g) => g.country, (g) => g.n)) };
});
export async function remoteRows(): Promise<{ roles: { key: string; n: number }[]; skills: { key: string; n: number }[]; countries: { key: string; n: number }[] }> {
  if (dbOn()) {
    try {
      return await remoteRowsSaved();
    } catch (e) {
      dbFailed(e);
    }
  }
  const roles = new Map<string, number>(), skills = new Map<string, number>(), countries = new Map<string, number>();
  for (const j of getJobData().jobs) {
    if (j.expiredAt || j.mode !== "Remote") continue;
    roles.set(j.role, (roles.get(j.role) ?? 0) + 1);
    countries.set(j.country, (countries.get(j.country) ?? 0) + 1);
    for (const s of j.skills) skills.set(s, (skills.get(s) ?? 0) + 1);
  }
  const rows = (m: Map<string, number>) => [...m].map(([key, n]) => ({ key, n }));
  return { roles: rows(roles), skills: rows(skills), countries: rows(countries) };
}

/** A job page that changed recently: new this week, or closed this week. For IndexNow pings after a crawl. */
export interface ChangedJob {
  id: string;
  closed: boolean;
}
/** Jobs first seen or closed since `since`, newest first, at most `limit`. */
export async function changedJobs(since: Date, limit: number): Promise<ChangedJob[]> {
  if (dbOn()) {
    const rows = await q<ChangedJob>(
      `select id, expired_at is not null as closed from jobs where (first_seen >= $1 or expired_at >= $1) and ${RICH_SQL} order by coalesce(expired_at, first_seen) desc limit $2`,
      [since.toISOString(), limit],
    );
    return rows;
  }
  const t = since.getTime();
  return getJobData()
    .jobs.filter((j) => isRichJob(j) && ((j.firstSeen && Date.parse(j.firstSeen) >= t) || (j.expiredAt && Date.parse(j.expiredAt) >= t)))
    .slice(0, limit)
    .map((j) => ({ id: j.id, closed: !!j.expiredAt }));
}

/**
 * Whether the partial indexes for the level pages (jobs_level_intern, jobs_level_entry in db/schema.sql) exist yet.
 * The weekly crawl creates them. Without them every level query reads the whole jobs table, so the pages stay off
 * (no counts, no links, no sitemap entries) until they exist. Checked at most every 10 minutes; once true it stays true.
 */
let levelIdx = { ok: false, at: 0 };
export async function levelIndexesReady(): Promise<boolean> {
  if (levelIdx.ok || Date.now() - levelIdx.at < 600_000) return levelIdx.ok;
  levelIdx = { ok: false, at: Date.now() };
  const [r] = await q<{ n: number }>("select count(*)::int as n from pg_indexes where tablename = 'jobs' and indexname in ('jobs_level_intern', 'jobs_level_entry')");
  levelIdx.ok = r?.n === 2;
  return levelIdx.ok;
}
/** For tests: check the indexes again on the next call. */
export const recheckLevelIndexes = () => (levelIdx = { ok: false, at: 0 });

const levelRowsSaved = saved("levelRows", async () => {
  if (!(await levelIndexesReady())) return [];
  const parts = await Promise.all(
    LEVELS.map(async (level) =>
      (await q<{ country: string; n: number }>(`select country, count(*)::int as n from jobs where expired_at is null and ${LEVEL_SQL[level]} group by 1`)).map((r) => ({ level, ...r })),
    ),
  );
  return parts.flat();
}, async (t) => ((await levelIndexesReady()) ? t.levels : []));
/** Open internships and entry-level jobs per country, for /internships and /entry-level-jobs. None until the indexes exist. */
export async function levelRows(): Promise<{ level: Level; country: string; n: number }[]> {
  if (dbOn()) {
    try {
      return await levelRowsSaved();
    } catch (e) {
      dbFailed(e);
    }
  }
  const m = new Map<string, { level: Level; country: string; n: number }>();
  for (const j of getJobData().jobs) {
    if (j.expiredAt) continue;
    for (const level of LEVELS) {
      if (!isLevel(j.title, level)) continue;
      const k = `${level}|${j.country}`;
      (m.get(k) ?? m.set(k, { level, country: j.country, n: 0 }).get(k)!).n++;
    }
  }
  return [...m.values()];
}
