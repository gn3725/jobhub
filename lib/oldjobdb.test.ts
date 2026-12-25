// Job pages from before the split by country keep working from the old table. Needs TEST_DATABASE_URL (a real Postgres).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;

test("a job only in the old table still has a page, but is in no list", { skip: !url }, async () => {
  const { q, setupSchema, upsertJobs } = await import("./db");
  const store = await import("./store");
  await q("drop table if exists jobs, jobs_before_split, ingest_seen, ingest_meta cascade");
  await setupSchema(readFileSync("db/schema.sql", "utf8"));
  const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
  const job = (id: string, title: string, seen: number) => ({
    id, title, company: "Care", city: "Pune", country: "India", mode: "Onsite" as const, role: "Engineering" as const, type: "Full Time", pay: null, source: "Care",
    url: `https://care.example/${id}`, skills: ["Nursing"], summary: "", postedAt: day(seen + 1), firstSeen: day(seen + 1), lastSeen: day(seen),
  });
  assert.equal(await store.getJob("old1"), undefined, "no old table: not found, no error");
  await upsertJobs([job("old1", "Old nurse", 2), job("old2", "Stale nurse", 30), job("both", "Old title", 2)]);
  await q("create table jobs_before_split as select * from jobs");
  await q("delete from jobs");
  await upsertJobs([job("both", "New title", 0)]);
  assert.equal((await store.getJob("both"))?.title, "New title", "the new tables win");
  const old = await store.getJob("old1");
  assert.equal(old?.title, "Old nurse");
  assert.equal(old?.expiredAt, undefined);
  assert.ok((await store.getJob("old2"))?.expiredAt, "unseen for over 21 days: closed");
  assert.equal(await store.getJob("nope"), undefined);
  assert.deepEqual((await store.searchJobs({ limit: 10 })).jobs.map((j) => j.id), ["both"]);
  await q("drop table jobs_before_split");
});
