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
 *
 * With a database (DATABASE_URL), jobs are saved as each source finishes and the clean-up runs as SQL
 * (lib/ingestdb.ts), so memory stays flat whether there are 100,000 or several million jobs.
 * Without one, everything is held in memory and written to data/jobs.json, as before.
 */
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import type { Job, SourceResult } from "../lib/types";
import { mergeJobs } from "../lib/dedupe";
import { expire, reconcile, type FeedStatus } from "../lib/lifecycle";
import { isGone } from "../lib/sources/verify";
import { tidyPlace } from "../lib/places";
import { deleteJobs, fromRow, hasDb, q, setupSchema, upsertJobs } from "../lib/db";
import { withTimeout } from "../lib/timeout";
import { closeIds, closeMissing, deleteClosed, dbSizeMb, newestJobs, prune, retidy, saveSeen, skillMonthFromDb, startCrawl } from "../lib/ingestdb";
import { fetchRemotive } from "../lib/sources/remotive";
import { fetchArbeitnow } from "../lib/sources/arbeitnow";
import { fetchGreenhouse } from "../lib/sources/greenhouse";
import { fetchLever } from "../lib/sources/lever";
import { fetchAdzuna } from "../lib/sources/adzuna";
import { fetchCareerSite, type CareerSite } from "../lib/sources/careersite";
import { fetchSmartRecruiters } from "../lib/sources/smartrecruiters";
import { fetchGetOnBoard, fetchWorkingNomads } from "../lib/sources/morefeeds";
import { DEVIT_SITES, countCall, fetchDevIT, fetchIndianApi, indianApiDue, type ApiUsage, fetchHimalayas, fetchJobicy, fetchMuse, fetchRemoteOK, fetchWWR } from "../lib/sources/portals";
import { isPartial, fetchAshby, fetchBamboo, fetchBreezy, fetchPinpoint, fetchTeamtailor, fetchWorkday, fetchPersonio, fetchRecruitee, fetchWorkable, type BoardKind } from "../lib/sources/ats";
import { fetchKeka, fetchOracle, fetchRippling } from "../lib/sources/bigats";
import { discoveredBoards } from "../lib/sources/discover";
import { addSkillMonth, recordSkillStats } from "../lib/skills";
import { refreshSkills } from "../lib/normalize";
import { saveSiteStats } from "../lib/store";
import { addDiscovered, boardKey, cleanRegistry, pickBatch, recordResults, serializeBoards, type BoardEntry } from "../lib/boards";
import { fetchJobTech } from "../lib/sources/jobtech";
import { euresPlan, fetchEures } from "../lib/sources/eures";
import { fetchArbeitsagentur } from "../lib/sources/arbeitsagentur";

const root = path.resolve(__dirname, "..");
const now = new Date().toISOString();

type Batch = Job[] | AsyncIterable<Job[]>;
/** Where fetched jobs go: straight into the database, or into a list in memory when there's no database. */
type Sink = (jobs: Job[]) => Promise<void>;
interface Outcome {
  source: string;
  count: number;
  error?: string;
}

/** Fetch one source and hand its jobs to the sink as they arrive. One failing source never stops the others. */
async function run(source: string, fn: (emit: Sink) => Promise<Batch> | AsyncIterable<Job[]>, sink: Sink, quiet = false): Promise<Outcome> {
  let count = 0;
  // Sources that find jobs bit by bit hand each part over with emit() instead of returning them.
  const emit: Sink = async (part) => {
    count += part.length;
    await sink(part.map((j) => ({ ...j, feed: source })));
  };
  try {
    const res = fn(emit);
    const got = Symbol.asyncIterator in res ? res : await res;
    const parts: AsyncIterable<Job[]> | Job[][] = Array.isArray(got) ? [got] : got;
    for await (const part of parts) await emit(part);
    if (!quiet) console.log(`✓ ${source}: ${count}`);
    return { source, count };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    if (!quiet) console.warn(`✗ ${source}: ${error}${count ? ` (after ${count} jobs)` : ""}`);
    return { source, count, error };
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

/** Countries with few jobs on the site (boardLimits.focusCountries): read in full even on companies with 2,000+ openings. */
let focusCountries: string[] = [];

const BOARD_FETCH: Record<BoardKind, (id: string, company?: string, max?: number) => Promise<Job[]>> = {
  greenhouse: (id, c) => fetchGreenhouse(id, c),
  lever: (id, c) => fetchLever(id, c),
  ashby: (id, c) => fetchAshby(id, c),
  workable: (id, c) => fetchWorkable(id, c),
  recruitee: (id, c) => fetchRecruitee(id, c),
  smartrecruiters: (id, c, max) => fetchSmartRecruiters(id, c || id, max ?? 2000, focusCountries),
  personio: (id, c) => fetchPersonio(id, c),
  breezy: (id, c) => fetchBreezy(id, c),
  bamboohr: (id, c) => fetchBamboo(id, c),
  teamtailor: (id, c) => fetchTeamtailor(id, c),
  pinpoint: (id, c) => fetchPinpoint(id, c),
  workday: (id, c, max) => fetchWorkday(id, c, max),
  oracle: (id, c, max) => fetchOracle(id, c, max),
  rippling: (id, c) => fetchRippling(id, c),
  keka: (id, c) => fetchKeka(id, c),
};

/** A hash of the code that tidies places and skills: when it changes, jobs saved earlier are tidied again. */
async function tidyVersion() {
  const h = createHash("sha1");
  for (const f of ["lib/places.ts", "lib/countries.ts", "lib/normalize.ts"]) h.update(await readFile(path.join(root, f), "utf8"));
  return h.digest("hex").slice(0, 16);
}

async function main() {
  const cfg = JSON.parse(await readFile(path.join(root, "data/sources.json"), "utf8"));
  focusCountries = cfg.boardLimits?.focusCountries ?? [];
  const maxAgeDays: number = cfg.maxAgeDays ?? 90;
  const staleDays: number = cfg.staleDays ?? 21;
  const keepExpiredDays: number = cfg.keepExpiredDays ?? 30;
  const boardsFile = path.join(root, "data/boards.json");
  let registry: BoardEntry[] = existsSync(boardsFile) ? JSON.parse(await readFile(boardsFile, "utf8")).boards ?? [] : [];

  // 0. Database first, so jobs can be saved as they arrive. If it can't be reached, carry on with data/jobs.json.
  let useDb = hasDb();
  if (useDb) {
    try {
      await setupSchema(await readFile(path.join(root, "db/schema.sql"), "utf8"));
      await startCrawl();
    } catch (e) {
      console.error(`✗ Database unavailable, using data/jobs.json only: ${e instanceof Error ? e.message.replace(/postgres\S+/g, "postgres://…") : e}`);
      useDb = false;
    }
  }
  const t0 = Date.now();
  const cutoff = t0 - maxAgeDays * 86400000;
  const fresh: Job[] = []; // only used without a database
  let fetched = 0, withDetails = 0;
  const sink: Sink = async (jobs) => {
    const ok = jobs.filter((j) => j.url?.startsWith("https://") && Date.parse(j.postedAt) >= cutoff).map(tidyPlace);
    fetched += ok.length;
    withDetails += ok.filter((j) => j.details?.length).length;
    if (useDb) await saveSeen(ok, now);
    else fresh.push(...ok);
  };

  // 1. Portals, feeds and big-company career sites.
  const tasks: Promise<Outcome>[] = [];
  // A portal that stops answering is given up on after portalTimeoutMinutes instead of holding up the run.
  const portalMs = (cfg.boardLimits?.portalTimeoutMinutes ?? 160) * 60000;
  const go = (source: string, fn: (emit: Sink) => Promise<Batch> | AsyncIterable<Job[]>) =>
    tasks.push(withTimeout(run(source, fn, sink), portalMs, source).catch((e): Outcome => {
      const error = e instanceof Error ? e.message : String(e);
      console.warn(`✗ ${source}: ${error}`);
      return { source, count: 0, error };
    }));
  if (cfg.remotive?.enabled) go("Remotive", () => fetchRemotive(cfg.remotive.limit));
  if (cfg.arbeitnow?.enabled) go("Arbeitnow", () => fetchArbeitnow(cfg.arbeitnow.pages));
  const portals = cfg.portals ?? {};
  if (portals.remoteok) go("Remote OK", fetchRemoteOK);
  if (portals.jobicy) go("Jobicy", () => fetchJobicy());
  if (portals.himalayas) go("Himalayas", () => fetchHimalayas(cfg.himalayas?.pages ?? 3));
  if (portals.weworkremotely) go("We Work Remotely", fetchWWR);
  if (portals.themuse) go("The Muse", () => fetchMuse());
  if (portals.devitjobs) go("DevITjobs UK", () => fetchDevIT(DEVIT_SITES[0]));
  if (portals.germantechjobs) go("GermanTechJobs", () => fetchDevIT(DEVIT_SITES[1]));
  if (portals.swissdevjobs) go("SwissDevJobs", () => fetchDevIT(DEVIT_SITES[2]));
  if (portals.workingnomads) go("Working Nomads", fetchWorkingNomads);
  if (portals.getonboard) go("Get on Board", () => fetchGetOnBoard());
  if (portals.arbeitsagentur) {
    const ba = cfg.arbeitsagentur ?? {};
    go("Bundesagentur für Arbeit", async (emit) => {
      await fetchArbeitsagentur(emit, { days: Math.min(maxAgeDays, ba.days ?? 60), maxJobs: ba.maxJobs, parallel: ba.parallel ?? 3, deadline: t0 + (ba.budgetMinutes ?? 150) * 60000, log: (m) => console.log(`  ${m}`) });
      return [];
    });
  }
  if (portals.eures) {
    const eu = cfg.eures ?? {};
    go("EURES", () => fetchEures({ countries: euresPlan(eu, Date.parse(now)), deadline: t0 + (eu.budgetMinutes ?? 148) * 60000, log: (m) => console.log(`  ${m}`) }));
  }
  if (portals.jobtech) go("Arbetsförmedlingen", () => fetchJobTech(Math.min(maxAgeDays, cfg.jobtechDays ?? 60)));
  // IndianAPI's free plan allows 10 calls a month: call at most 8 times, 3+ days apart, and record every call.
  const inKey = process.env.INDIANAPI_KEY;
  const usageFile = path.join(root, "data/indianapi-usage.json");
  if (inKey && portals.indianapi) {
    const usage: ApiUsage | null = existsSync(usageFile) ? JSON.parse(await readFile(usageFile, "utf8")) : null;
    if (indianApiDue(usage, now)) {
      await writeFile(usageFile, JSON.stringify(countCall(usage, now)) + "\n");
      go("IndianAPI", () => fetchIndianApi(inKey));
    } else console.log(`• IndianAPI: skipped to stay within the monthly limit (${usage?.calls ?? 0} calls this month)`);
  }
  for (const c of (cfg.careerSites ?? []) as CareerSite[]) go(`Site:${c.company}`, () => fetchCareerSite(c, (m) => console.log(`  ${m}`)));
  const { ADZUNA_APP_ID: aid, ADZUNA_APP_KEY: akey } = process.env;
  if (aid && akey && cfg.adzuna) for (const cc of cfg.adzuna.countries) go(`Adzuna:${cc}`, () => fetchAdzuna(cc, cfg.adzuna.what, aid, akey, cfg.adzuna.results));
  // The portals keep going while the company boards are read below: waiting for Germany's search alone took an hour.
  const portalsDone = Promise.all(tasks);

  // 2. Company job boards: every seed in sources.json, plus a rotating batch of discovered boards.
  const seeds: { kind: BoardKind; id: string; company?: string }[] = [
    ...(cfg.greenhouse ?? []).map((g: { board: string; company: string }) => ({ kind: "greenhouse", id: g.board, company: g.company })),
    ...(cfg.lever ?? []).map((l: { site: string; company: string }) => ({ kind: "lever", id: l.site, company: l.company })),
    ...(cfg.smartrecruiters ?? []).map((s: { id: string; company: string }) => ({ kind: "smartrecruiters", id: s.id, company: s.company })),
    // Each entry is a board id, or { id, company } when the system doesn't give a good company name.
    ...Object.entries((cfg.boards ?? {}) as Record<string, (string | { id: string; company?: string })[]>).flatMap(([kind, ids]) =>
      kind.startsWith("_") ? [] : ids.map((e) => (typeof e === "string" ? { kind: kind as BoardKind, id: e } : { kind: kind as BoardKind, id: e.id, company: e.company }))),
  ];
  // The web-wide list from the weekly company search, plus boards found in links (the ones found later in this run are added at the end).
  const discoveredFile = path.join(root, "data/discovered.json");
  const webWide: { kind: BoardKind; id: string }[] = existsSync(discoveredFile) ? JSON.parse(await readFile(discoveredFile, "utf8")).boards ?? [] : [];
  const found = [...discoveredBoards(), ...webWide];
  const seedKeys = new Set(seeds.map(boardKey));
  const add = addDiscovered(registry, found.filter((b) => !seedKeys.has(boardKey(b))), now, cfg.discovery?.maxBoards ?? 100000);
  const clean = cleanRegistry(add.reg);
  registry = clean.reg;
  console.log(`• Boards: ${seeds.length} seeds, ${registry.length} discovered (${add.added} new this run${clean.dropped ? `, ${clean.dropped} duplicates or non-boards dropped` : ""})`);

  const lim = cfg.boardLimits ?? {};
  const perBoard: number = lim.jobsPerBoard ?? 2000;
  const perSeed: number = lim.jobsPerSeed ?? 2000;
  const batch = pickBatch(registry, lim.discoveredPerRun ?? 6000, now, lim.refreshDays ?? 1);
  const toFetch = [...seeds.map((s) => ({ ...s, seed: true })), ...batch.map((b) => ({ ...b, seed: false }))];
  // Stop starting new boards after this long, so the run finishes inside the workflow's time limit.
  const deadline = t0 + (lim.budgetMinutes ?? 150) * 60000;
  let boardJobs = 0, boardsWithJobs = 0, skippedForTime = 0;
  // A board read in full lets us mark its missing jobs as expired straight away.
  const feeds = new Map<string, FeedStatus>();
  const boardLog: { key: string; ok: boolean; count: number; busy?: boolean }[] = [];
  /** Workday data centre ("wd5") → "too many requests" answers in a row. */
  const refused = new Map<string, number>();
  let skippedRefused = 0;
  // One board may take at most this long; a site that stops answering is skipped and retried next run.
  const boardMs = (lim.boardTimeoutMinutes ?? 5) * 60000;
  let boardsDone = 0;
  // Every 5 minutes, say how far the run has got, so a slow or stuck run shows where it is in the log.
  const heartbeat = setInterval(() => {
    console.log(`… ${Math.round((Date.now() - t0) / 60000)} min: ${boardsDone} of ${toFetch.length} boards done, ${fetched} jobs saved so far`);
  }, 5 * 60000);
  heartbeat.unref();
  // Workable only takes one request at a time, so its boards get their own line instead of holding up everyone else's.
  const slow = toFetch.filter((b) => b.kind === "workable"), rest = toFetch.filter((b) => b.kind !== "workable");
  const readBoard = async (b: (typeof toFetch)[number]): Promise<Outcome> => {
    if (Date.now() > deadline) {
      skippedForTime++;
      return { source: `${b.kind}:${b.id}`, count: 0 };
    }
    const limit = b.seed ? perSeed : perBoard;
    // A Workday data centre that keeps refusing us is left alone for the rest of this run.
    const dc = b.kind === "workday" ? b.id.split("/")[0].split(".")[1] : "";
    if (dc && (refused.get(dc) ?? 0) >= 15) {
      skippedRefused++;
      return { source: `${b.kind}:${b.id}`, count: 0 };
    }
    let listed = 0;
    const r = await run(`${b.kind}:${b.id}`, async () => {
      const jobs = await withTimeout(BOARD_FETCH[b.kind](b.id, b.company, limit + 1), boardMs, `${b.kind}:${b.id}`);
      // A list the system says is only partial counts as more than the limit: never read in full.
      listed = isPartial(jobs) ? limit + 1 : jobs.length;
      return isPartial(jobs) ? jobs : [...jobs].sort((x, y) => y.postedAt.localeCompare(x.postedAt)).slice(0, limit);
    }, sink, !b.seed);
    feeds.set(r.source, { ok: !r.error, complete: !r.error && listed <= limit });
    const busy = !!r.error?.startsWith("429 ");
    if (dc) refused.set(dc, busy ? (refused.get(dc) ?? 0) + 1 : 0);
    if (!b.seed) boardLog.push({ key: boardKey(b), ok: !r.error, count: r.count, busy });
    boardJobs += r.count;
    if (r.count) boardsWithJobs++;
    boardsDone++;
    return r;
  };
  const boardResults = (await Promise.all([pool(rest, lim.parallel ?? 12, readBoard), pool(slow, 2, readBoard)])).flat();
  const results = await portalsDone;
  clearInterval(heartbeat);
  registry = recordResults(registry, boardLog, now);
  registry = addDiscovered(registry, discoveredBoards().filter((b) => !seedKeys.has(boardKey(b))), now, cfg.discovery?.maxBoards ?? 100000).reg;
  console.log(`• Company boards: ${boardJobs} jobs from ${boardsWithJobs} of ${toFetch.length} boards${skippedForTime ? ` (${skippedForTime} left for the next run: time budget reached)` : ""}${skippedRefused ? ` (${skippedRefused} Workday boards skipped: ${[...refused].filter(([, n]) => n >= 15).map(([d]) => d).join(", ")} kept answering "too many requests")` : ""}`);
  const busyBy = new Map<string, number>();
  for (const r of boardResults) if (r.error?.startsWith("429 ")) busyBy.set(r.source.split(":")[0], (busyBy.get(r.source.split(":")[0]) ?? 0) + 1);
  if (busyBy.size) console.log(`• Too many requests: ${[...busyBy].map(([k, n]) => `${k} ${n}`).join(", ")} boards`);
  results.push(...boardResults);
  // Get on Board is read in full, and its terms ask us to drop a job within 24 hours of it leaving their list.
  for (const r of results) if (r.source === "Get on Board") feeds.set(r.source, { ok: !r.error, complete: !r.error && r.count > 0 });
  for (const r of results) if (!feeds.has(r.source)) feeds.set(r.source, { ok: !r.error, complete: false });

  if (fetched === 0) {
    console.error("No jobs fetched from any source; keeping the previous data.");
    process.exit(1);
  }
  console.log(`• Fetched ${fetched} jobs in ${Math.round((Date.now() - t0) / 60000)} min; key points (what you'll do, requirements, benefits) on ${withDetails}`);

  // 3. Keep what is still listed, mark what was removed as expired.
  let jobs: Job[];
  let stats;
  const statsFile = path.join(root, "data/skill-stats.json");
  const prevStats = existsSync(statsFile) ? JSON.parse(await readFile(statsFile, "utf8")) : null;
  const checkLimit: number = cfg.verifyPerRun ?? 600;
  const checkLinks = async (list: { id: string; url: string }[], total: number) => {
    const gone = new Set<string>();
    let unknown = 0;
    await pool(list, 8, async (j) => {
      const g = await isGone(j.url);
      if (g) gone.add(j.id);
      else if (g === null) unknown++;
    });
    console.log(`• Links checked: ${list.length} of ${total} unconfirmed, ${gone.size} removed, ${unknown} couldn't tell`);
    return gone;
  };
  if (useDb) {
    const complete = [...feeds].filter(([, f]) => f.ok && f.complete).map(([k]) => k);
    const c = await closeMissing(complete, now, staleDays, checkLimit);
    console.log(`• Closed: ${c.closedByFeed} removed from fully read boards, ${c.closedStale} not seen for ${staleDays} days`);
    await closeIds([...(await checkLinks(c.toVerify, c.unconfirmed))], now);
    // Get on Board's terms ask for daily refresh and removal within 24 hours of delisting. With a weekly crawl that
    // can't be met, so when the feed is turned off all of its jobs are deleted rather than left to go stale.
    const dropped = await deleteClosed(["Get on Board"], !portals.getonboard);
    if (dropped) console.log(`• Deleted ${dropped} ${portals.getonboard ? "closed " : ""}Get on Board jobs (their terms ask for removal, not an Expired page)`);
    // One clean country / state / city and fresh skills for jobs saved earlier, but only after those rules changed.
    const t = await retidy(await tidyVersion(), (j) => ({ ...tidyPlace(j), skills: refreshSkills(j) }));
    if (!t.skipped) console.log(`• Re-tidied places and skills: ${t.changed} of ${t.checked} older jobs changed`);
    const protect: number = cfg.protectPerCountry ?? 30000;
    const p = await prune(now, { maxAgeDays, keepExpiredDays, max: cfg.dbMaxJobs ?? 850000, protect });
    console.log(`• Removed: ${p.old} older than ${maxAgeDays} days, ${p.closed} closed more than ${keepExpiredDays} days ago, ${p.repeats} repeats${p.overCap ? `, ${p.overCap} over the ${cfg.dbMaxJobs} cap` : ""}`);
    console.log(`• Open: ${p.open} (${p.fresh} new today), expired: ${p.expired}`);
    await q("vacuum (analyze) jobs").catch((e) => console.warn(`  vacuum skipped: ${e instanceof Error ? e.message : e}`));
    await q("vacuum ingest_seen").catch(() => {});
    // Log the size so we notice before the database (AWS RDS, 20 GB, shared with other apps) fills up.
    // Past dbMaxMb, drop the oldest jobs so the database shrinks back under it on the next clean-up.
    const mb = await dbSizeMb();
    if (mb >= 0) console.log(`• Database size: ${mb} MB (without the old jobs table)`);
    const maxMb: number = cfg.dbMaxMb ?? 4000;
    if (mb > maxMb) {
      const keep = Math.floor(((p.open + p.expired) * maxMb * 0.9) / mb);
      const t = await prune(now, { maxAgeDays, keepExpiredDays, max: keep, protect });
      console.warn(`! Database is over ${maxMb} MB: kept the newest ${keep} jobs (removed ${t.overCap}). Raise dbMaxMb only if RDS has room.`);
      await q("vacuum (analyze) jobs").catch(() => {});
    }
    stats = addSkillMonth(prevStats, await skillMonthFromDb(), now);
    jobs = await newestJobs(cfg.fileBackupJobs ?? 3000);
    // Clean up after the big write, so the website's counts can read from the indexes alone instead of the whole
    // table, then tell the website that the jobs changed: it re-counts its totals once, not every hour.
    await q("vacuum (analyze) jobs").catch((e) => console.warn(`! vacuum skipped: ${e instanceof Error ? e.message : e}`));
    // The website's site-wide counts, worked out here once (no time limit) and saved for this version, so the website
    // reads one saved row instead of counting 500k jobs itself.
    const st = await saveSiteStats(now);
    console.log(`• Saved site counts: ${st.saved.join(", ")}${st.failed.length ? ` (failed: ${st.failed.join(", ")})` : ""}`);
    await q("insert into ingest_meta (key, value) values ('data_version', $1) on conflict (key) do update set value = excluded.value", [now]);
  } else {
    // No database: the whole list lives in data/jobs.json.
    const jobsFile = path.join(root, "data/jobs.json");
    const old = existsSync(jobsFile) ? JSON.parse(await readFile(jobsFile, "utf8")) : { jobs: [] };
    // Files written before expiry tracking have no lastSeen: count them as seen on that file's date.
    const prev: Job[] = (old.jobs ?? []).map((j: Job) => ({ ...tidyPlace(j.lastSeen ? j : { ...j, lastSeen: old.updatedAt ?? now }), skills: refreshSkills(j) }));
    const rec = reconcile(prev, mergeJobs([fresh], maxAgeDays, Date.now()), feeds, now, { staleDays, keepExpiredDays });
    const check = rec.toVerify.sort((a, b) => (a.lastSeen ?? "").localeCompare(b.lastSeen ?? "")).slice(0, checkLimit);
    const gone = await checkLinks(check, rec.toVerify.length);
    jobs = mergeJobs([expire(rec.jobs, gone, now)], maxAgeDays, Date.now(), cfg.maxJobs ?? 12000);
    const expiredCount = jobs.filter((j) => j.expiredAt).length;
    console.log(`• Open: ${jobs.length - expiredCount} (${jobs.filter((j) => j.firstSeen === now).length} new today), expired: ${expiredCount}`);
    stats = recordSkillStats(prevStats, jobs, now);
  }

  const summary = results.filter((r) => r.count || r.error).map((r) => ({ source: r.source, count: r.count, ...(r.error ? { error: r.error.slice(0, 120) } : {}) }));
  await writeFile(path.join(root, "data/jobs.json"), JSON.stringify({ updatedAt: now, sources: summary, jobs }) + "\n");
  await writeFile(boardsFile, serializeBoards(now, registry));
  // Monthly skill counts for the Trending skills page.
  await writeFile(statsFile, JSON.stringify(stats) + "\n");
  // The EC2 runner also serves the site, so keep an eye on how much memory a run uses.
  console.log(`• Memory: ${Math.round(process.memoryUsage().rss / 1048576)} MB in use, heap ${Math.round(process.memoryUsage().heapUsed / 1048576)} MB`);
  console.log(`Wrote ${jobs.length} jobs to data/jobs.json and ${registry.length} boards to data/boards.json in ${Math.round((Date.now() - t0) / 60000)} min`);
}

main();
