/**
 * Pull openings from official APIs and public job-board feeds, normalise them,
 * and write data/jobs.json, which the site reads at build time.
 *
 *   npm run ingest
 *
 * One failing source never stops the others. Runs daily from .github/workflows/ingest.yml.
 */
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

const root = path.resolve(__dirname, "..");

async function run(source: string, fn: () => Promise<Job[]>): Promise<SourceResult> {
  try {
    const jobs = await fn();
    console.log(`✓ ${source}: ${jobs.length}`);
    return { source, jobs };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    console.warn(`✗ ${source}: ${error}`);
    return { source, jobs: [], error };
  }
}

async function main() {
  const cfg = JSON.parse(await readFile(path.join(root, "data/sources.json"), "utf8"));
  const tasks: Promise<SourceResult>[] = [];
  if (cfg.remotive?.enabled) tasks.push(run("Remotive", () => fetchRemotive(cfg.remotive.limit)));
  if (cfg.arbeitnow?.enabled) tasks.push(run("Arbeitnow", () => fetchArbeitnow(cfg.arbeitnow.pages)));
  const portals = cfg.portals ?? {};
  if (portals.remoteok) tasks.push(run("Remote OK", fetchRemoteOK));
  if (portals.jobicy) tasks.push(run("Jobicy", () => fetchJobicy()));
  if (portals.himalayas) tasks.push(run("Himalayas", () => fetchHimalayas()));
  if (portals.weworkremotely) tasks.push(run("We Work Remotely", fetchWWR));
  for (const g of cfg.greenhouse ?? []) tasks.push(run(`Greenhouse:${g.board}`, () => fetchGreenhouse(g.board, g.company)));
  for (const l of cfg.lever ?? []) tasks.push(run(`Lever:${l.site}`, () => fetchLever(l.site, l.company)));
  for (const s of cfg.smartrecruiters ?? []) tasks.push(run(`SmartRecruiters:${s.id}`, () => fetchSmartRecruiters(s.id, s.company)));
  for (const c of (cfg.careerSites ?? []) as CareerSite[]) tasks.push(run(`Site:${c.company}`, () => fetchCareerSite(c, (m) => console.log(`  ${m}`))));
  const { ADZUNA_APP_ID: id, ADZUNA_APP_KEY: key } = process.env;
  if (id && key && cfg.adzuna) for (const cc of cfg.adzuna.countries) tasks.push(run(`Adzuna:${cc}`, () => fetchAdzuna(cc, cfg.adzuna.what, id, key, cfg.adzuna.results)));

  const results = await Promise.all(tasks);
  const jobs = mergeJobs(results.map((r) => r.jobs));
  if (jobs.length === 0) {
    console.error("No jobs fetched from any source; keeping the previous data/jobs.json.");
    process.exit(1);
  }
  const out = {
    updatedAt: new Date().toISOString(),
    sources: results.map((r) => ({ source: r.source, count: r.jobs.length, ...(r.error ? { error: r.error } : {}) })),
    jobs,
  };
  await writeFile(path.join(root, "data/jobs.json"), JSON.stringify(out, null, 1) + "\n");
  console.log(`Wrote ${jobs.length} jobs to data/jobs.json`);
}

main();
