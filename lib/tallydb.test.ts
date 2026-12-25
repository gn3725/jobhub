// The one gentle pass over the jobs table (lib/counts.ts) against the separate counts it replaces. Needs TEST_DATABASE_URL.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;

test("one pass over the jobs gives the same totals as counting each one", { skip: !url }, async () => {
  const { q, setupSchema, upsertJobs } = await import("./db");
  const store = await import("./store");
  await q("drop table if exists jobs, ingest_seen, ingest_meta");
  await setupSchema(readFileSync("db/schema.sql", "utf8"));
  const jobs = Array.from({ length: 40 }, (_, i) => ({
    id: `s${i}`, title: `Nurse ${i}`, company: "Care", city: "Pune", country: "India", mode: (i % 4 ? "Onsite" : "Remote") as "Onsite" | "Remote", role: "Engineering" as const,
    type: "Full Time", pay: null, source: "Care", url: `https://care.example/${i}`, skills: ["Nursing"], summary: "", postedAt: new Date(Date.UTC(2026, 11, 1 + (i % 9))).toISOString(),
  }));
  await upsertJobs(jobs);
  const v = "2026-12-24T00:00:00.000Z";
  await q("update jobs set expired_at = now() where id = 's5'");
  await q("update jobs set expired_at = now() - interval '60 days', region = 'Goa' where id = 's6'");
  await q("update jobs set region = 'Maharashtra', skills = '{Nursing,Python}', title = 'Graduate nurse' where id in ('s7', 's8')");
  // The one gentle pass gives exactly what the separate counts give, also when read in tiny steps.
  const sorted = (x: unknown): unknown => (Array.isArray(x) ? x.map(sorted).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).sort().map(([k, y]) => [k, sorted(y)])) : x);
  const { tallyJobs } = await import("./counts");
  const whole = await tallyJobs();
  assert.deepEqual(sorted(await tallyJobs(undefined, { pages: 1 })), sorted(whole));
  await store.dataVersion();
  const live = { overview: await store.getOverview(), perRole: await store.openPerRole(), sitemapCount: await store.sitemapJobCount(), placeRows: await store.placeRows(), remoteRows: await store.remoteRows(), levelRows: await store.levelRows() };
  const st = await store.saveSiteStats(v);
  for (const [name, x] of Object.entries(live)) {
    const row = (await q<{ value: string }>("select value from ingest_meta where key = $1", [`stats:${name}`]))[0];
    assert.deepEqual(sorted(JSON.parse(row.value).v), sorted(x), name);
  }
  assert.ok(live.levelRows.length > 0 && live.overview.expired === 2 && live.sitemapCount === 39);
  assert.deepEqual(st.failed, []);
});
