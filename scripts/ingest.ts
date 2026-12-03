/**
 * Pull openings from official APIs, public job-board feeds and company career pages,
 * normalise them, and write data/jobs.json, which the site reads at build time.
 *
 *   npm run ingest
 *
 * One failing source never stops the others. Runs daily from .github/workflows/ingest.yml.
 * Company job boards found in links along the way are saved to data/boards.json and
 * fetched in rotating batches, so small and medium companies get added automatically.
 *
 * Jobs that disappear from their source stay on the site marked expired (see lib/lifecycle.ts).
 */
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Job, SourceResult } from "../lib/types";
import { mergeJobs } from "../lib/dedupe";
import { expire, reconcile, type FeedStatus } from "../lib/lifecycle";
import { isGone } from "../lib/sources/verify";
import { tidyPlace } from "../lib/places";
import { deleteJobs, fromRow, hasDb, q, setupSchema, upsertJobs } from "../lib/db";
import { fetchRemotive } from "../lib/sources/remotive";
import { fetchArbeitnow } from "../lib/sources/arbeitnow";
import { fetchGreenhouse } from "../lib/sources/greenhouse";
import { fetchLever } from "../lib/sources/lever";
import { fetchAdzuna } from "../lib/sources/adzuna";
import { fetchCareerSite, type CareerSite } from "../lib/sources/careersite";
import { fetchSmartRecruiters } from "../lib/sources/smartrecruiters";
import { countCall, fetchDevIT, fetchIndianApi, indianApiDue, type ApiUsage, fetchHimalayas, fetchJobicy, fetchMuse, fetchRemoteOK, fetchWWR } from "../lib/sources/portals";
import { fetchAshby, fetchBamboo, fetchBreezy, fetchPinpoint, fetchTeamtailor, fetchWorkday, fetchPersonio, fetchRecruitee, fetchWorkable, type BoardKind } from "../lib/sources/ats";
import { discoveredBoards } from "../lib/sources/discover";
import { recordSkillStats } from "../lib/skills";
import { refreshSkills } from "../lib/normalize";
import { addDiscovered, boardKey, pickBatch, recordResult, serializeBoards, type BoardEntry } from "../lib/boards";

const root = path.resolve(__dirname, "..");
const now = new Date().toISOString();

async function run(source: string, fn: () => Promise<Job[]>, quiet = false): Promise<SourceResult> {
  try {
    const jobs = (await fn()).map((j) => ({ ...j, feed: source }));
    if (!quiet) console.log(`✓ ${source}: ${jobs.length}`);
    return { source, jobs };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    if (!quiet) console.warn(`✗ ${source}: ${error}`);
    return { source, jobs: [], error };
  }
}

/** Run tasks with at most `n` at a time. */
async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) {
      const k = i++;
      out[k] = await fn(items[k]);
    }
  }));
  return out;
}

const BOARD_FETCH: Record<BoardKind, (id: string, company?: string) => Promise<Job[]>> = {
  greenhouse: (id, c) => fetchGreenhouse(id, c),
  lever: (id, c) => fetchLever(id, c),
  ashby: fetchAshby,
  workable: fetchWorkable,
  recruitee: fetchRecruitee,
  smartrecruiters: (id, c) => fetchSmartRecruiters(id, c || id, 500),
  personio: fetchPersonio,
  breezy: fetchBreezy,
  bamboohr: fetchBamboo,
  teamtailor: fetchTeamtailor,
  pinpoint: fetchPinpoint,
  workday: (id, c) => fetchWorkday(id, c),
};

async function main() {
  const cfg = JSON.parse(await readFile(path.join(root, "data/sources.json"), "utf8"));
  const boardsFile = path.join(root, "data/boards.json");
  let registry: BoardEntry[] = existsSync(boardsFile) ? JSON.parse(await readFile(boardsFile, "utf8")).boards ?? [] : [];

  // 1. Portals, feeds and big-company career sites.
  const tasks: Promise<SourceResult>[] = [];
  if (cfg.remotive?.enabled) tasks.push(run("Remotive", () => fetchRemotive(cfg.remotive.limit)));
  if (cfg.arbeitnow?.enabled) tasks.push(run("Arbeitnow", () => fetchArbeitnow(cfg.arbeitnow.pages)));
  const portals = cfg.portals ?? {};
  if (portals.remoteok) tasks.push(run("Remote OK", fetchRemoteOK));
  if (portals.jobicy) tasks.push(run("Jobicy", () => fetchJobicy()));
  if (portals.himalayas) tasks.push(run("Himalayas", () => fetchHimalayas()));
  if (portals.weworkremotely) tasks.push(run("We Work Remotely", fetchWWR));
  if (portals.themuse) tasks.push(run("The Muse", () => fetchMuse()));
  if (portals.devitjobs) tasks.push(run("DevITjobs UK", fetchDevIT));
  // IndianAPI's free plan allows 10 calls a month: call at most 8 times, 3+ days apart, and record every call.
  const inKey = process.env.INDIANAPI_KEY;
  const usageFile = path.join(root, "data/indianapi-usage.json");
  if (inKey && portals.indianapi) {
    const usage: ApiUsage | null = existsSync(usageFile) ? JSON.parse(await readFile(usageFile, "utf8")) : null;
    if (indianApiDue(usage, now)) {
      await writeFile(usageFile, JSON.stringify(countCall(usage, now)) + "\n");
      tasks.push(run("IndianAPI", () => fetchIndianApi(inKey)));
    } else console.log(`• IndianAPI: skipped to stay within the monthly limit (${usage?.calls ?? 0} calls this month)`);
  }
  for (const c of (cfg.careerSites ?? []) as CareerSite[]) tasks.push(run(`Site:${c.company}`, () => fetchCareerSite(c, (m) => console.log(`  ${m}`))));
  const { ADZUNA_APP_ID: aid, ADZUNA_APP_KEY: akey } = process.env;
  if (aid && akey && cfg.adzuna) for (const cc of cfg.adzuna.countries) tasks.push(run(`Adzuna:${cc}`, () => fetchAdzuna(cc, cfg.adzuna.what, aid, akey, cfg.adzuna.results)));
  const results = await Promise.all(tasks);

  // 2. Company job boards: every seed in sources.json, plus a rotating batch of discovered boards.
  const seeds: { kind: BoardKind; id: string; company?: string }[] = [
    ...(cfg.greenhouse ?? []).map((g: { board: string; company: string }) => ({ kind: "greenhouse", id: g.board, company: g.company })),
    ...(cfg.lever ?? []).map((l: { site: string; company: string }) => ({ kind: "lever", id: l.site, company: l.company })),
    ...(cfg.smartrecruiters ?? []).map((s: { id: string; company: string }) => ({ kind: "smartrecruiters", id: s.id, company: s.company })),
    ...Object.entries((cfg.boards ?? {}) as Record<string, string[]>).flatMap(([kind, ids]) => (kind.startsWith("_") ? [] : ids.map((id) => ({ kind: kind as BoardKind, id })))),
  ];
  // Boards found in links today, plus the web-wide list from the weekly company search.
  const discoveredFile = path.join(root, "data/discovered.json");
  const webWide: { kind: BoardKind; id: string }[] = existsSync(discoveredFile) ? JSON.parse(await readFile(discoveredFile, "utf8")).boards ?? [] : [];
  const found = [...discoveredBoards(), ...webWide];
  const seedKeys = new Set(seeds.map(boardKey));
  const add = addDiscovered(registry, found.filter((b) => !seedKeys.has(boardKey(b))), now);
  registry = add.reg;
  console.log(`• Boards: ${seeds.length} seeds, ${registry.length} discovered (${add.added} new this run)`);

  const perBoard = cfg.boardLimits?.jobsPerBoard ?? 25;
  const batch = pickBatch(registry, cfg.boardLimits?.discoveredPerRun ?? 300, now, cfg.boardLimits?.refreshDays ?? 5);
  const toFetch = [...seeds.map((s) => ({ ...s, seed: true })), ...batch.map((b) => ({ ...b, seed: false }))];
  let boardJobs = 0, boardsWithJobs = 0;
  // A board read in full lets us mark its missing jobs as expired straight away.
  const feeds = new Map<string, FeedStatus>();
  const boardResults = await pool(toFetch, cfg.boardLimits?.parallel ?? 10, async (b) => {
    const r = await run(`${b.kind}:${b.id}`, () => BOARD_FETCH[b.kind](b.id, b.company), !b.seed);
    const limit = b.seed ? (cfg.boardLimits?.jobsPerSeed ?? 300) : perBoard;
    feeds.set(r.source, { ok: !r.error, complete: !r.error && r.jobs.length <= limit });
    r.jobs = [...r.jobs].sort((x, y) => y.postedAt.localeCompare(x.postedAt)).slice(0, limit);
    if (!b.seed) registry = recordResult(registry, boardKey(b), !r.error, r.jobs.length, now);
    boardJobs += r.jobs.length;
    if (r.jobs.length) boardsWithJobs++;
    return r;
  });
  console.log(`• Company boards: ${boardJobs} jobs from ${boardsWithJobs} of ${toFetch.length} boards`);
  results.push(...boardResults);

  // 3. Merge with yesterday's jobs: keep what is still listed, mark what was removed as expired.
  const jobsFile = path.join(root, "data/jobs.json");
  const old = existsSync(jobsFile) ? JSON.parse(await readFile(jobsFile, "utf8")) : { jobs: [] };
  // Files written before expiry tracking have no lastSeen: count them as seen on that file's date.
  let prev: Job[] = (old.jobs ?? []).map((j: Job) => (j.lastSeen ? j : { ...j, lastSeen: old.updatedAt ?? now }));
  // With a database, yesterday's jobs come from there (the file only holds a short backup list).
  let useDb = hasDb();
  if (useDb) {
    // If the database can't be reached, carry on with data/jobs.json rather than lose the run.
    try {
      await setupSchema(await readFile(path.join(root, "db/schema.sql"), "utf8"));
    } catch (e) {
      console.error(`✗ Database unavailable, using data/jobs.json only: ${e instanceof Error ? e.message.replace(/postgres\S+/g, "postgres://…") : e}`);
      useDb = false;
    }
  }
  if (useDb) {
    // Read in pages so a big table never needs one huge response.
    const rows: Job[] = [];
    for (let last = ""; ; ) {
      const page = await q<{ id: string }>("select * from jobs where id > $1 order by id limit 5000", [last]);
      rows.push(...page.map((r) => fromRow(r as never)));
      if (page.length < 5000) break;
      last = page[page.length - 1].id;
    }
    console.log(`• Database: ${rows.length} jobs stored before this run`);
    if (rows.length) prev = rows;
  }
  for (const r of results) if (!feeds.has(r.source)) feeds.set(r.source, { ok: !r.error, complete: false });
  // One clean country / state / city for every job, including ones saved before this existed.
  // Re-read skills too, so jobs saved earlier pick up newly added skills.
  prev = prev.map((j) => ({ ...tidyPlace(j), skills: refreshSkills(j) }));
  const fresh = mergeJobs(results.map((r) => r.jobs.map(tidyPlace)), cfg.maxAgeDays ?? 90, Date.now());
  if (fresh.length === 0) {
    console.error("No jobs fetched from any source; keeping the previous data/jobs.json.");
    process.exit(1);
  }
  console.log(`• Key points (what you'll do, requirements, benefits): ${fresh.filter((j) => j.details?.length).length} of ${fresh.length} jobs`);
  const rec = reconcile(prev, fresh, feeds, now, { staleDays: cfg.staleDays ?? 21, keepExpiredDays: cfg.keepExpiredDays ?? 30 });

  // Jobs we couldn't confirm today (their feed only lists the newest few): check the link itself.
  const checkLimit = cfg.verifyPerRun ?? 600;
  const check = rec.toVerify.sort((a, b) => (a.lastSeen ?? "").localeCompare(b.lastSeen ?? "")).slice(0, checkLimit);
  const gone = new Set<string>();
  let unknown = 0;
  await pool(check, 8, async (j) => {
    const g = await isGone(j.url);
    if (g) gone.add(j.id);
    else if (g === null) unknown++;
  });
  console.log(`• Links checked: ${check.length} of ${rec.toVerify.length} unconfirmed, ${gone.size} removed, ${unknown} couldn't tell`);

  const all = mergeJobs([expire(rec.jobs, gone, now)], cfg.maxAgeDays ?? 90, Date.now(), useDb ? (cfg.dbMaxJobs ?? 300000) : (cfg.maxJobs ?? 12000));
  if (useDb) {
    await upsertJobs(all);
    // Let Postgres reuse the space of deleted and rewritten rows now rather than whenever it gets round to it.
    await q("vacuum jobs").catch((e) => console.warn(`  vacuum skipped: ${e instanceof Error ? e.message : e}`));
    // Log the size so we notice before the database (AWS RDS, 20 GB) fills up.
    const [{ mb }] = await q<{ mb: number }>("select round(pg_database_size(current_database()) / 1048576.0)::int as mb").catch(() => [{ mb: -1 }]);
    if (mb >= 0) console.log(`• Database size: ${mb} MB`);
    const keep = new Set(all.map((j) => j.id));
    const drop = prev.filter((j) => !keep.has(j.id)).map((j) => j.id);
    await deleteJobs(drop);
    console.log(`• Database: saved ${all.length} jobs, removed ${drop.length} (duplicates or closed more than ${cfg.keepExpiredDays ?? 30} days ago)`);
  }
  // data/jobs.json: the whole list without a database, or a short backup list with one.
  const jobs = useDb ? all.slice(0, cfg.fileBackupJobs ?? 3000) : all;
  const expiredCount = all.filter((j) => j.expiredAt).length;
  const newCount = all.filter((j) => j.firstSeen === now).length;
  console.log(`• Open: ${all.length - expiredCount} (${newCount} new today), expired: ${expiredCount}`);
  const summary = results.filter((r) => r.jobs.length || r.error).map((r) => ({ source: r.source, count: r.jobs.length, ...(r.error ? { error: r.error.slice(0, 120) } : {}) }));
  await writeFile(jobsFile, JSON.stringify({ updatedAt: now, sources: summary, jobs }) + "\n");
  await writeFile(boardsFile, serializeBoards(now, registry));
  // Monthly skill counts for the Trending skills page.
  const statsFile = path.join(root, "data/skill-stats.json");
  const prevStats = existsSync(statsFile) ? JSON.parse(await readFile(statsFile, "utf8")) : null;
  await writeFile(statsFile, JSON.stringify(recordSkillStats(prevStats, all, now)) + "\n");
  // The EC2 runner has little memory, so log how much this run used before raising dbMaxJobs.
  console.log(`• Memory: ${Math.round(process.memoryUsage().rss / 1048576)} MB in use, heap ${Math.round(process.memoryUsage().heapUsed / 1048576)} MB`);
  console.log(`Wrote ${jobs.length} jobs to data/jobs.json and ${registry.length} boards to data/boards.json`);
}

main();
