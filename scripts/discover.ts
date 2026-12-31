/**
 * Find company job boards across the whole web using the Common Crawl index
 * (a free, public crawl of billions of pages: https://commoncrawl.org).
 *
 *   npm run discover
 *
 * We ask the index which URLs it has seen on hosted job-board systems (Greenhouse, Lever,
 * Ashby, Workable, Recruitee, SmartRecruiters, Personio, Breezy, BambooHR, Teamtailor, Pinpoint, Workday), pull the
 * company name out of each URL, and save the list to data/discovered.json. The daily
 * ingest adds them to data/boards.json and reads them through their public APIs in rotating batches.
 * It writes its own file so it can run at the same time as the daily update without git conflicts.
 * Runs weekly from .github/workflows/discover.yml. Requests are sequential and paced.
 */
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { findBoards, type BoardKind } from "../lib/sources/ats";
import { boardKey } from "../lib/boards";
import { UA } from "../lib/sources/http";

const root = path.resolve(__dirname, "..");
const INDEX = "https://index.commoncrawl.org";
// Newest additions first: the run stops at its time budget. Keka is mostly India; Oracle is common in the Gulf, India and South East Asia.
const PATTERNS = [
  "*.keka.com",
  "*.oraclecloud.com",
  "ats.rippling.com/*",
  "boards.greenhouse.io/*",
  "job-boards.greenhouse.io/*",
  "jobs.lever.co/*",
  "jobs.ashbyhq.com/*",
  "apply.workable.com/*",
  "*.recruitee.com",
  "jobs.smartrecruiters.com/*",
  "*.jobs.personio.de",
  "*.breezy.hr",
  "*.bamboohr.com",
  "*.jobs.personio.com",
  "jobs.eu.lever.co/*",
  "boards.eu.greenhouse.io/*",
  "*.teamtailor.com",
  "*.pinpointhq.com",
  "*.myworkdayjobs.com",
];
/** Only these addresses are job boards on a host that serves much else. */
const ONLY: Record<string, string> = { "*.oraclecloud.com": ".*hcmUI/CandidateExperience.*", "*.keka.com": ".*/careers.*" };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function get(url: string, tries = 5): Promise<string> {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(120000) });
      if (res.ok) return await res.text();
      if (res.status === 404) return ""; // no captures for this pattern
      if (i >= tries || ![429, 500, 502, 503, 504].includes(res.status)) throw new Error(`${res.status} for ${url}`);
    } catch (e) {
      if (i >= tries) throw e;
    }
    await sleep(5000 * 2 ** i); // the index asks clients to back off when busy
  }
}

async function main() {
  const cfg = JSON.parse(await readFile(path.join(root, "data/sources.json"), "utf8")).discovery ?? {};
  const maxPages: number = cfg.maxPagesPerPattern ?? 40;
  const collections: number = cfg.collections ?? 1;
  const budgetMs: number = (cfg.budgetMinutes ?? 150) * 60000;
  const started = Date.now();

  const outFile = path.join(root, "data/discovered.json");
  const known: { kind: BoardKind; id: string }[] = existsSync(outFile) ? JSON.parse(await readFile(outFile, "utf8")).boards ?? [] : [];
  const before = known.length;

  const colls = (JSON.parse(await get(`${INDEX}/collinfo.json`)) as { id: string; "cdx-api": string }[]).slice(0, collections);
  const found = new Map<string, { kind: BoardKind; id: string }>(known.map((b) => [boardKey(b), b]));

  outer: for (const c of colls) {
    for (const pattern of PATTERNS) {
      const base = `${c["cdx-api"]}?url=${encodeURIComponent(pattern)}&output=json&fl=url&filter=status:200${ONLY[pattern] ? `&filter=${encodeURIComponent(`~url:${ONLY[pattern]}`)}` : ""}`;
      let pages = 0;
      try {
        pages = (JSON.parse((await get(`${base}&showNumPages=true`)) || '{"pages":0}') as { pages: number }).pages;
      } catch (e) {
        console.warn(`✗ ${c.id} ${pattern}: ${e instanceof Error ? e.message : e}`);
        continue;
      }
      const n0 = found.size;
      for (let p = 0; p < Math.min(pages, maxPages); p++) {
        if (Date.now() - started > budgetMs) {
          console.log("Time budget reached; stopping here.");
          break outer;
        }
        let body = "";
        try {
          body = await get(`${base}&page=${p}`);
        } catch (e) {
          console.warn(`  ✗ page ${p}: ${e instanceof Error ? e.message : e}`);
          continue;
        }
        for (const line of body.split("\n")) {
          const m = line.match(/"url":\s*"([^"]+)"/);
          if (m) for (const b of findBoards(m[1])) found.set(boardKey(b), b);
        }
        await sleep(1500);
      }
      console.log(`✓ ${c.id} ${pattern}: ${Math.min(pages, maxPages)}/${pages} pages, ${found.size - n0} new companies`);
    }
  }

  const all = [...found.values()].slice(0, cfg.maxBoards ?? 50000);
  const byKind: Record<string, number> = {};
  for (const b of all) byKind[b.kind] = (byKind[b.kind] ?? 0) + 1;
  await writeFile(outFile, `{"updatedAt":${JSON.stringify(new Date().toISOString())},"boards":[\n${all.map((b) => JSON.stringify({ kind: b.kind, id: b.id })).join(",\n")}\n]}\n`);
  console.log(`Company boards known: ${before} → ${all.length}`, byKind);
}

main();
