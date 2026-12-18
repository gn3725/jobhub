// Sitemap files read from the database by start row (not OFFSET). Runs against a real Postgres when TEST_DATABASE_URL is set.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isWebsite } from "./db";

const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;

test("website-only database limits: on in Next.js, off for the crawler and scripts", () => {
  assert.equal(isWebsite({ NEXT_RUNTIME: "nodejs" }), true);
  assert.equal(isWebsite({}), false);
  assert.equal(isWebsite({ NEXT_RUNTIME: "nodejs", DB_QUERY_TIMEOUT_MS: "1200000" }), false);
});

test("sitemap files: every listed job once, newest first, same as OFFSET paging", { skip: !url }, async () => {
  const { q, setupSchema, upsertJobs } = await import("./db");
  const { sitemapJobs, sitemapJobCount } = await import("./store");
  await q("drop table if exists jobs, ingest_seen, ingest_meta");
  await setupSchema(readFileSync("db/schema.sql", "utf8"));
  const jobs = Array.from({ length: 257 }, (_, i) => ({
    id: `j${String(i).padStart(3, "0")}`, title: `Engineer ${i}`, company: "Acme", city: "Berlin", country: "Germany", mode: "Onsite" as const, role: "Engineering" as const,
    type: "Full Time", pay: null, source: "Acme", url: `https://acme.example/${i}`, skills: [], summary: "",
    // Several jobs share a posting time, so the id breaks ties.
    postedAt: new Date(Date.UTC(2026, 11, 1 + (i % 9))).toISOString(),
    ...(i % 10 === 0 ? { expiredAt: "2020-01-01T00:00:00.000Z" } : {}), // closed long ago: not listed
  }));
  await upsertJobs(jobs);
  const total = await sitemapJobCount(true);
  assert.equal(total, 257 - 26);
  const per = 50;
  const pages: string[][] = [];
  for (let n = 0; n * per < total + per; n++) pages.push((await sitemapJobs(n * per, per)).map((j) => j.id));
  const seen = pages.flat();
  assert.equal(seen.length, total);
  assert.equal(new Set(seen).size, total);
  const byOffset = (await q<{ id: string }>("select id from jobs where expired_at is null or expired_at > now() - interval '30 days' order by posted_at desc, id")).map((r) => r.id);
  assert.deepEqual(seen, byOffset);
  assert.deepEqual(pages.at(-1), []);
});
