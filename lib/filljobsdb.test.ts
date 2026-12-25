// Bringing back old jobs the crawl missed, against a real Postgres (TEST_DATABASE_URL); skipped otherwise.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Job } from "./types";

const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;
const NOW = new Date().toISOString();
const job = (id: string, over: Partial<Job> = {}): Job => ({
  id, title: `Nurse ${id}`, company: `Care ${id}`, city: "Pune", country: "India", mode: "Onsite", role: "Engineering", type: "Full Time", pay: null,
  postedAt: NOW, source: "Care", url: `https://care.example/${id}`, skills: ["Nursing"], summary: "", feed: "Portal", ...over,
});

test("old jobs come back only when they are probably still open, and only once", { skip: !url }, async () => {
  const { q, setupSchema, recheckJobsKey, dbAddress } = await import("./db");
  const { startCrawl, saveSeen, dbSizeMb } = await import("./ingestdb");
  const { Splitter } = await import("./splitjobs");
  const { fillFromOldTable } = await import("./filljobs");
  const drop = "drop table if exists jobs, jobs_new, jobs_by_country, jobs_before_split, ingest_seen, ingest_meta, job_counts, job_skill_counts cascade";
  await q(drop);
  await setupSchema(readFileSync("db/schema.sql", "utf8"));
  recheckJobsKey();
  try {
    await startCrawl();
    await saveSeen([
      job("again"), job("missed1"), job("missed2", { country: "Peru" }), job("closed"), job("unseen"), job("twin-old", { title: "Same job", company: "Same co" }),
      job("board-gone", { feed: "lever:acme" }), job("board-unread", { feed: "lever:other" }), job("removed-repeat"),
    ], NOW);
    await q("update jobs set expired_at = now() where id = 'closed'");
    await q("update jobs set last_seen = now() - interval '30 days' where id = 'unseen'");
    const s = new Splitter(dbAddress(), { empty: true });
    await s.run();
    await s.close();
    recheckJobsKey();
    await startCrawl();
    await saveSeen([job("again"), job("twin-new", { title: "Same job", company: "Same co" }), job("board-1", { feed: "lever:acme" }), job("removed-repeat")], NOW);
    await q("delete from jobs where id = 'removed-repeat'");

    const o = { pages: 1, rest: 0 };
    assert.equal((await fillFromOldTable({ add: false, ...o })).found, 3);
    assert.equal((await q("select 1 from jobs")).length, 3, "counting changes nothing");
    const r = await fillFromOldTable({ add: true, ...o });
    assert.deepEqual(r, { found: 3, countries: { India: 2, Peru: 1 } });
    assert.deepEqual((await q<{ id: string }>("select id from jobs order by 1")).map((x) => x.id), ["again", "board-1", "board-unread", "missed1", "missed2", "twin-new"]);
    assert.equal((await fillFromOldTable({ add: true, ...o })).found, 0, "a second run adds nothing");

    // Bulk up the old table: the crawl's size limit must not see it, and must still work once it is gone.
    const before = await dbSizeMb();
    await q("update jobs_before_split set summary = (select string_agg(md5(i::text || id), '') from generate_series(1, 30000) i)");
    const [{ mb: old }] = await q<{ mb: number }>("select (pg_total_relation_size('jobs_before_split') / 1048576)::int as mb");
    assert.ok(old >= 3, `old table is ${old} MB`);
    const after = await dbSizeMb();
    assert.ok(before > 0 && Math.abs(after - before) <= 1, `${before} MB before, ${after} MB after`);
    await q("drop table jobs_before_split");
    assert.ok((await dbSizeMb()) > 0);
  } finally {
    await q(drop);
    recheckJobsKey();
  }
});
