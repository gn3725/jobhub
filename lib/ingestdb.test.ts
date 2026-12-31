// Runs against a real Postgres when TEST_DATABASE_URL is set (e.g. postgres://t:t@localhost/jt); skipped otherwise.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Job } from "./types";

const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;

const job = (id: string, over: Partial<Job> = {}): Job => ({
  id, title: `Engineer ${id}`, company: "Acme", city: "Berlin", country: "Germany", mode: "Onsite", role: "Engineering", type: "Full Time", pay: null,
  postedAt: "2026-12-01T00:00:00.000Z", source: "Acme careers", url: `https://acme.example/${id}`, skills: ["Python", "SQL"], summary: "Build things", ...over,
});

test("crawl in the database: save, close missing, reopen, drop repeats, cap, skill counts", { skip: !url }, async () => {
  const { q, setupSchema } = await import("./db");
  const { startCrawl, saveSeen, closeMissing, closeIds, prune, retidy, skillMonthFromDb, newestJobs } = await import("./ingestdb");
  const { recordSkillStats } = await import("./skills");
  await q("drop table if exists jobs, ingest_seen, ingest_meta");
  await setupSchema(readFileSync("db/schema.sql", "utf8"));

  const day1 = "2026-12-02T00:00:00.000Z";
  await startCrawl();
  await saveSeen([job("a", { feed: "f1" }), job("b", { feed: "f1" }), job("c", { feed: "f2" }), job("a", { feed: "f1" })], day1);
  assert.equal((await q("select count(*)::int as n from jobs"))[0].n, 3);

  // Day 2: board f1 read in full but "b" is gone; f2 wasn't read in full, so "c" needs its link checked.
  const day2 = "2026-12-03T00:00:00.000Z";
  await startCrawl();
  await saveSeen([job("a", { feed: "f1", postedAt: "2026-12-02T00:00:00.000Z" })], day2);
  const c = await closeMissing(["f1"], day2, 21, 10);
  assert.equal(c.closedByFeed, 1);
  assert.deepEqual(c.toVerify.map((x) => x.id), ["c"]);
  const a = (await q<{ first_seen: Date; posted_at: Date; expired_at: Date | null }>("select * from jobs where id = 'a'"))[0];
  assert.equal(a.first_seen.toISOString(), day1, "first seen date is kept");
  assert.equal(a.posted_at.toISOString(), "2026-12-01T00:00:00.000Z", "earliest posting date is kept");
  assert.ok((await q("select expired_at from jobs where id = 'b'"))[0].expired_at);

  // Day 3: "b" is listed again, so it opens again; "c" was checked and is gone.
  const day3 = "2026-12-04T00:00:00.000Z";
  await startCrawl();
  await saveSeen([job("a", { feed: "f1" }), job("b", { feed: "f1" })], day3);
  await closeIds(["c"], day3);
  assert.equal((await q("select expired_at from jobs where id = 'b'"))[0].expired_at, null);

  // The same opening from another source, posted later, wins over "a"; an old closed job and a stale one go.
  await saveSeen([job("a2", { title: "Engineer a", postedAt: "2026-12-03T00:00:00.000Z" }), job("d", { skills: ["Go"], mode: "Remote", country: "Worldwide", city: "Remote" })], day3);
  await q("update jobs set expired_at = '2026-10-01' where id = 'c'");
  const p = await prune(day3, { maxAgeDays: 90, keepExpiredDays: 30, max: 10 });
  assert.equal(p.repeats, 1);
  assert.equal(p.closed, 1);
  assert.deepEqual((await q<{ id: string }>("select id from jobs order by id")).map((r) => r.id), ["a2", "b", "d"]);
  const capped = await prune(day3, { maxAgeDays: 90, keepExpiredDays: 30, max: 2 });
  assert.equal(capped.overCap, 1);
  assert.equal(capped.open, 2);

  // With protect, the big country gives way first, even though the small country's jobs are older.
  await saveSeen([job("m1", { country: "Malta", city: "Valletta", postedAt: "2026-11-20T00:00:00.000Z" }), job("g1"), job("g2")], day3);
  assert.equal((await prune(day3, { maxAgeDays: 90, keepExpiredDays: 30, max: 3, protect: 1 })).overCap, 2);
  assert.equal((await q("select 1 from jobs where id = 'm1'")).length, 1);
  await q("delete from jobs where id = 'm1'");

  // Re-tidy only runs when the rules' version changes.
  const fixed = await retidy("v1", (j) => ({ ...j, skills: [...j.skills, "Docker"] }));
  assert.equal(fixed.skipped, false);
  assert.equal((await retidy("v1", (j) => j)).skipped, true);

  // Skill counts from the database match the in-memory version.
  const all = (await newestJobs(100)).filter((j) => !j.expiredAt);
  const mem = recordSkillStats(null, all, day3).months["2026-12"];
  const sql = await skillMonthFromDb();
  assert.equal(sql.jobs, mem.jobs);
  assert.deepEqual(sql.skills, mem.skills);
  for (const s of Object.keys(mem.skills)) assert.deepEqual(sql.info[s], mem.info![s], s);
});
