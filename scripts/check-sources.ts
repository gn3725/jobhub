// Quick live check of job sources, without touching the database: reads a little from each and prints how many
// jobs came back, or the error. Usage: npm run check-sources [-- name ...]  (no names = all checks)
import type { Job } from "../lib/types";
import { BA_PATHS, fetchArbeitsagentur } from "../lib/sources/arbeitsagentur";
import { UA } from "../lib/sources/http";
import { fetchArbeitnow } from "../lib/sources/arbeitnow";
import {
  DEVIT_SITES,
  fetchDevIT,
  fetchHimalayas,
} from "../lib/sources/portals";
import { fetchGetOnBoard, fetchWorkingNomads } from "../lib/sources/morefeeds";
import { fetchAshby, fetchWorkday } from "../lib/sources/ats";
import { fetchGreenhouse } from "../lib/sources/greenhouse";
import { fetchSmartRecruiters } from "../lib/sources/smartrecruiters";
import { fetchOracle, fetchRippling } from "../lib/sources/bigats";
import { readFileSync } from "node:fs";
import path from "node:path";

const take = async (it: AsyncIterable<Job[]>, max = 300) => {
  const out: Job[] = [];
  for await (const part of it)
    if ((out.push(...part), out.length >= max)) break;
  return out;
};

const cfg = JSON.parse(
  readFileSync(path.join(process.cwd(), "data/sources.json"), "utf8"),
);
const checks: Record<string, () => Promise<Job[]>> = {
  // One small raw search on each Bundesagentur path, to see what each answers.
  "ba-raw": async () => {
    for (const p of BA_PATHS) {
      const r = await fetch(`https://rest.arbeitsagentur.de/jobboerse/jobsuche-service${p}?size=2&page=1&veroeffentlichtseit=7`, { headers: { "User-Agent": UA, Accept: "application/json", "X-API-Key": "jobboerse-jobsuche" } });
      const t = await r.text();
      let info = t.slice(0, 300);
      try {
        const d = JSON.parse(t);
        info = JSON.stringify(Object.fromEntries(Object.entries(d).map(([k, v]) => [k, Array.isArray(v) ? `[${v.length}] ${JSON.stringify(v[0]).slice(0, 2500)}` : v])));
      } catch {}
      console.log(`  ${p}: ${r.status} ${info}`);
      if (r.ok) for (const extra of ["angebotsart=1", "arbeitszeit=tz", "wo=Bayern", "berufsfeld=Informatik", "page=50&size=100"]) {
        const r2 = await fetch(`https://rest.arbeitsagentur.de/jobboerse/jobsuche-service${p}?size=2&page=1&veroeffentlichtseit=7&${extra}`, { headers: { "User-Agent": UA, Accept: "application/json", "X-API-Key": "jobboerse-jobsuche" } });
        const d2 = await r2.json().catch(() => ({}));
        console.log(`    ${extra}: ${r2.status} ${JSON.stringify(Object.fromEntries(Object.entries(d2).map(([k, v]) => [k, Array.isArray(v) ? v.length : v])))}`);
      }
    }
    return [];
  },
  bundesagentur: async () => {
    const got: Job[] = [];
    await fetchArbeitsagentur(async (j) => void got.push(...j), {
      maxJobs: 200,
      parallel: 1,
      days: 7,
      log: console.log,
    });
    return got;
  },
  arbeitnow: () => fetchArbeitnow(3),
  himalayas: () => fetchHimalayas(5),
  germantechjobs: () => fetchDevIT(DEVIT_SITES[1]),
  swissdevjobs: () => fetchDevIT(DEVIT_SITES[2]),
  workingnomads: fetchWorkingNomads,
  getonboard: () => take(fetchGetOnBoard(2)),
};
const B = cfg.boards ?? {};
type Entry = string | { id: string; company?: string };
const idOf = (e: Entry) => (typeof e === "string" ? e : e.id);
const nameOf = (e: Entry) => (typeof e === "string" ? undefined : e.company);
for (const e of (B.greenhouse ?? []) as Entry[]) checks[`greenhouse:${idOf(e)}`] = () => fetchGreenhouse(idOf(e), nameOf(e));
for (const e of (B.ashby ?? []) as Entry[]) checks[`ashby:${idOf(e)}`] = () => fetchAshby(idOf(e), nameOf(e));
for (const id of B.smartrecruiters ?? [])
  checks[`smartrecruiters:${id}`] = () => fetchSmartRecruiters(id, id, 100);
for (const e of (B.workday ?? []) as Entry[]) checks[`workday:${idOf(e)}`] = () => fetchWorkday(idOf(e), nameOf(e), 100);
for (const e of B.oracle ?? [])
  checks[`oracle:${e.id}`] = () => fetchOracle(e.id, e.company, 100);
for (const e of (B.rippling ?? []) as Entry[]) checks[`rippling:${idOf(e)}`] = () => fetchRippling(idOf(e), nameOf(e));
for (const id of (process.env.EXTRA_BOARDS || "")
  .split(/\s+/)
  .filter(Boolean)) {
  const [kind, ...rest] = id.split(":");
  const bid = rest.join(":");
  if (kind === "workday") checks[id] = () => fetchWorkday(bid, undefined, 100);
  if (kind === "oracle") checks[id] = () => fetchOracle(bid, undefined, 100);
  if (kind === "rippling") checks[id] = () => fetchRippling(bid);
}

async function main() {
  const want = process.argv.slice(2);
  const names = Object.keys(checks).filter(
    (n) => !want.length || want.some((w) => n.startsWith(w)),
  );
  let failed = 0;
  for (const n of names) {
    const t = Date.now();
    try {
      const jobs = await checks[n]();
      const j = jobs[0];
      console.log(
        `✓ ${n}: ${jobs.length} (${Date.now() - t} ms)${j ? `  e.g. "${j.title}" | ${j.company} | ${j.city}, ${j.country} | ${j.url}` : ""}`,
      );
    } catch (e) {
      failed++;
      console.log(`✗ ${n}: ${e instanceof Error ? e.message : e}`);
    }
  }
  console.log(`${names.length - failed} of ${names.length} sources answered`);
}
main();
