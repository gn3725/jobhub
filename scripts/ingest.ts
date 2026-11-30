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

const root = path.resolve(__dirname, "..");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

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
  for (const g of cfg.greenhouse ?? []) tasks.push(run(`Greenhouse:${g.board}`, () => fetchGreenhouse(g.board, g.company)));
  for (const l of cfg.lever ?? []) tasks.push(run(`Lever:${l.site}`, () => fetchLever(l.site, l.company)));
  const results = await Promise.all(tasks);

  // Adzuna: keyword search per country, then each listed company per country.
  // Run one call at a time, well inside the free plan's rate limit.
  const { ADZUNA_APP_ID: id, ADZUNA_APP_KEY: key } = process.env;
  if (cfg.adzuna && !(id && key)) console.log("• Adzuna skipped: set ADZUNA_APP_ID and ADZUNA_APP_KEY to include big companies and India listings");
  if (cfg.adzuna && id && key) {
    const { countries = [], what, results: n = 50, companies = [] } = cfg.adzuna;
    for (const cc of countries) {
      if (what) results.push(await run(`Adzuna:${cc}`, () => fetchAdzuna(cc, { what, results: n }, id, key)));
      for (const company of companies as string[]) {
        await sleep(1500);
        results.push(await run(`Adzuna:${cc}:${company}`, () => fetchAdzuna(cc, { company, results: n }, id, key)));
      }
    }
  }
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
