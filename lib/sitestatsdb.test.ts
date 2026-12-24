// Site-wide counts saved by the crawl, and no backup-file answers when the database is set up. Runs against a real
// Postgres when TEST_DATABASE_URL is set.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;

test("the website reads the counts the crawl saved, and never counts from the 3,000-job backup file", { skip: !url }, async () => {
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
  const st = await store.saveSiteStats(v);
  assert.deepEqual(st.failed, []);
  assert.ok(st.saved.includes("overview") && st.saved.includes("sitemapStarts"));
  await q("insert into ingest_meta (key, value) values ('data_version', $1) on conflict (key) do update set value = excluded.value", [v]);
  // The saved copy is what the website uses: change it and the site shows the saved number, with no count query.
  const row = JSON.parse((await q<{ value: string }>("select value from ingest_meta where key = 'stats:overview'"))[0].value);
  assert.equal(row.v.open, 40);
  row.v.open = 12345;
  await q("update ingest_meta set value = $1 where key = 'stats:overview'", [JSON.stringify(row)]);
  process.env.NEXT_RUNTIME = "nodejs";
  try {
    assert.equal((await store.getOverview()).open, 12345);
    // An unfiltered listing takes its total from the same saved count.
    const all = await store.searchJobs({ limit: 5 });
    assert.equal(all.total, 12345);
    assert.equal(all.jobs.length, 5);
    // A database failure fails the request instead of answering from data/jobs.json (which used to show "3,000 jobs").
    await q("drop table jobs");
    await assert.rejects(store.searchJobs({ country: "Nowhere", limit: 1 }));
    await assert.rejects(store.remoteRows().then(() => store.placeRows()).then(() => store.getPlaces("Nowhere")));
    // India's places come from the totals the crawl saved, without reading the jobs table.
    assert.deepEqual((await store.getPlaces("India")).cities, [{ name: "Pune", count: 40 }]);
  } finally {
    delete process.env.NEXT_RUNTIME;
  }
});
