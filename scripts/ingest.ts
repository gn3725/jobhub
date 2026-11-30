/**
 * Pull openings from official APIs, public job-board feeds and company career pages,
 * normalise them, and write data/jobs.json, which the site reads at build time.
 *
 *   npm run ingest
 *
 * One failing source never stops the others. Runs daily from .github/workflows/ingest.yml.
 * Company job boards found in links along the way are saved to data/boards.json and
 * fetched in rotating batches, so small and medium companies get added automatically.
 */
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Job, SourceResult } from "../lib/types";
import { mergeJobs } from "../lib/dedupe";
import { fetchRemotive } from "../lib/sources/remotive";
import { fetchArbeitnow } from "../lib/sources/arbeitnow";
import { fetchGreenhouse } from "../lib/sources/greenhouse";
import { fetchLever } from "../lib/sources/lever";
import { fetchAdzuna } from "../lib/sources/adzuna";
import { fetchCareerSite, type CareerSite } from "../lib/sources/careersite";
import { fetchSmartRecruiters } from "../lib/sources/smartrecruiters";
import { fetchHimalayas, fetchJobicy, fetchRemoteOK, fetchWWR } from "../lib/sources/portals";
import { fetchAshby, fetchRecruitee, fetchWorkable, type BoardKind } from "../lib/sources/ats";
import { discoveredBoards } from "../lib/sources/discover";
import { addDiscovered, boardKey, pickBatch, recordResult, type BoardEntry } from "../lib/boards";

const root = path.resolve(__dirname, "..");
const now = new Date().toISOString();

async function run(source: string, fn: () => Promise<Job[]>, quiet = false): Promise<SourceResult> {
  try {
    const jobs = await fn();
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
  smartrecruiters: (id, c) => fetchSmartRecruiters(id, c || id, 100),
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
  const found = discoveredBoards();
  const seedKeys = new Set(seeds.map(boardKey));
  const add = addDiscovered(registry, found.filter((b) => !seedKeys.has(boardKey(b))), now);
  registry = add.reg;
  console.log(`• Boards: ${seeds.length} seeds, ${registry.length} discovered (${add.added} new this run)`);

  const perBoard = cfg.boardLimits?.jobsPerBoard ?? 25;
  const batch = pickBatch(registry, cfg.boardLimits?.discoveredPerRun ?? 300);
  const toFetch = [...seeds.map((s) => ({ ...s, seed: true })), ...batch.map((b) => ({ ...b, seed: false }))];
  let boardJobs = 0, boardsWithJobs = 0;
  const boardResults = await pool(toFetch, 6, async (b) => {
    const r = await run(`${b.kind}:${b.id}`, () => BOARD_FETCH[b.kind](b.id, b.company), !b.seed);
    r.jobs = [...r.jobs].sort((x, y) => y.postedAt.localeCompare(x.postedAt)).slice(0, b.seed ? 200 : perBoard);
    if (!b.seed) registry = recordResult(registry, boardKey(b), !r.error, r.jobs.length, now);
    boardJobs += r.jobs.length;
    if (r.jobs.length) boardsWithJobs++;
    return r;
  });
  console.log(`• Company boards: ${boardJobs} jobs from ${boardsWithJobs} of ${toFetch.length} boards`);
  results.push(...boardResults);

  // 3. Merge and write.
  const jobs = mergeJobs(results.map((r) => r.jobs), 45, Date.now(), cfg.maxJobs ?? 6000);
  if (jobs.length === 0) {
    console.error("No jobs fetched from any source; keeping the previous data/jobs.json.");
    process.exit(1);
  }
  const summary = results.filter((r) => r.jobs.length || r.error).map((r) => ({ source: r.source, count: r.jobs.length, ...(r.error ? { error: r.error.slice(0, 120) } : {}) }));
  await writeFile(path.join(root, "data/jobs.json"), JSON.stringify({ updatedAt: now, sources: summary, jobs }) + "\n");
  await writeFile(boardsFile, JSON.stringify({ updatedAt: now, boards: registry }, null, 1) + "\n");
  console.log(`Wrote ${jobs.length} jobs to data/jobs.json and ${registry.length} boards to data/boards.json`);
}

main();
