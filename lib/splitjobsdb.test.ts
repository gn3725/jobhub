// The small-step country split against a real Postgres (TEST_DATABASE_URL); skipped otherwise.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Job } from "./types";

const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;
const COUNTRIES = ["Germany", "India", "United States", "Peru", "—"];
const job = (i: number): Job => ({
  id: `j${i}`, title: `Nurse ${i}`, company: `Care ${i}`, city: "North", country: COUNTRIES[i % 5], mode: "Onsite", role: "Engineering", type: "Full Time", pay: null,
  postedAt: "2026-12-01T00:00:00.000Z", source: "Care", url: `https://care.example/${i}`, skills: ["Nursing"], summary: "Help people", feed: "f",
});

test("small-step split: pauses, carries on, survives a lost connection, notices a crawl, same result, undo", { skip: !url }, async () => {
  const { q, setupSchema, recheckJobsKey, dbAddress } = await import("./db");
  const { startCrawl, saveSeen } = await import("./ingestdb");
  const { Splitter } = await import("./splitjobs");
  await q("drop table if exists jobs, jobs_new, jobs_by_country, jobs_before_split, ingest_seen, ingest_meta, job_counts, job_skill_counts cascade");
  await setupSchema(readFileSync("db/schema.sql", "utf8"));
  recheckJobsKey();
  await startCrawl();
  await saveSeen(Array.from({ length: 1000 }, (_, i) => job(i)), "2026-12-20T00:00:00.000Z");
  await q("drop role if exists jobhub_site_test");
  await q("create role jobhub_site_test");
  await q("grant select on jobs to jobhub_site_test");
  const all = async (t = "jobs") => JSON.stringify(await q(`select * from ${t} order by id`));
  const count = async (t: string) => (await q<{ n: number }>(`select count(*)::int as n from ${t}`))[0].n;
  const go = async (o = {}) => {
    const s = new Splitter(dbAddress(), { pages: 5, rest: 0, retryWait: 0.05, ...o });
    try {
      return await s.run();
    } finally {
      await s.close();
    }
  };
  try {
    const before = await all();
    assert.equal(await go({ maxSteps: 2 }), "paused");
    const half = await count("jobs_new");
    assert.ok(half > 0 && half < 1000, `${half} copied`);
    assert.equal(await all(), before, "the live table is as it was");

    // A crawl in between: the copy can't be used any more.
    await startCrawl();
    await assert.rejects(go(), /crawl has run/);
    const r = new Splitter(dbAddress());
    await r.reset();
    await r.close();
    assert.equal((await q<{ x: string | null }>("select to_regclass('jobs_new')::text as x"))[0].x, null);

    // Lose the connection again and again while it runs.
    let kills = 0;
    const kill = setInterval(() => {
      if (kills++ < 8) void q("select pg_terminate_backend(pid) from pg_stat_activity where application_name = 'split_test'").catch(() => {});
    }, 60);
    const lost: string[] = [];
    const s = new Splitter({ ...dbAddress(), application_name: "split_test" }, { pages: 5, rest: 0, retryWait: 0.05, log: (m) => lost.push(m) });
    try {
      assert.equal(await s.run(), "done");
    } finally {
      clearInterval(kill);
      await s.close();
    }
    assert.ok(lost.some((m) => /Trying again/.test(m)), lost.join("\n"));

    recheckJobsKey();
    assert.equal(await all(), before, "every job is there once");
    assert.equal(await count("jobs_india"), 200);
    assert.equal((await q<{ ok: boolean }>("select has_table_privilege('jobhub_site_test', 'jobs', 'select') as ok"))[0].ok, true);
    // Exactly the same tables and indexes as the one-go SQL file makes.
    const shape = async () =>
      JSON.stringify([
        await q("select c.relname, c.reloptions, pg_get_expr(c.relpartbound, c.oid) as b, pg_get_userbyid(c.relowner) as o from pg_inherits i join pg_class c on c.oid = i.inhrelid where i.inhparent = 'jobs'::regclass order by 1"),
        await q("select indexname, indexdef from pg_indexes where tablename in ('jobs', 'jobs_before_split') order by 1"),
        await q("select column_name, data_type, column_default, is_nullable, is_generated from information_schema.columns where table_name = 'jobs' order by ordinal_position"),
      ]);
    const mine = await shape();
    await assert.rejects(go(), /already split/);
    await q(readFileSync("db/split-by-country-undo.sql", "utf8"));
    assert.equal(await all(), before);
    await q(readFileSync("db/split-by-country.sql", "utf8"));
    assert.equal(mine, await shape());
    await q(readFileSync("db/split-by-country-undo.sql", "utf8"));

    // Empty tables in one go: same shape, no jobs, the old ones kept; then a crawl fills them, or undo brings them back.
    const e = new Splitter(dbAddress(), { empty: true });
    assert.equal(await e.run(), "done");
    await e.close();
    recheckJobsKey();
    assert.equal(mine, await shape());
    assert.equal(await count("jobs"), 0);
    assert.equal(await count("jobs_before_split"), 1000);
    await q(readFileSync("db/split-by-country-undo.sql", "utf8"));
    assert.equal(await all(), before);
    const e2 = new Splitter(dbAddress(), { empty: true });
    await e2.run();
    await e2.close();
    recheckJobsKey();
    await setupSchema(readFileSync("db/schema.sql", "utf8"));
    await startCrawl();
    await saveSeen(Array.from({ length: 50 }, (_, i) => job(i)), "2026-12-25T00:00:00.000Z");
    assert.equal(await count("jobs_india"), 10);
    await assert.rejects(q(readFileSync("db/split-by-country-undo.sql", "utf8")), /crawl has saved/);

    // Back to the old jobs even after that crawl: nothing is lost, and the next crawl saves into the single table.
    await q(readFileSync("db/back-to-single-table.sql", "utf8"));
    recheckJobsKey();
    assert.equal(await all(), before);
    assert.equal(await count("jobs_by_country"), 50);
    const names = async () => (await q<{ n: string }>("select indexname as n from pg_indexes where tablename = 'jobs' order by 1")).map((r) => r.n);
    const ix = await names();
    assert.ok(ix.includes("jobs_pkey") && ix.includes("jobs_find") && !ix.some((n) => /_old$|_by_country$/.test(n)), ix.join(" "));
    await setupSchema(readFileSync("db/schema.sql", "utf8"));
    assert.deepEqual(await names(), ix, "nothing is built twice");
    await saveSeen([job(2000)], "2026-12-26T00:00:00.000Z");
    assert.equal(await count("jobs"), 1001);
  } finally {
    await q("drop table if exists jobs, jobs_new, jobs_by_country, jobs_before_split, ingest_seen, ingest_meta, job_counts, job_skill_counts cascade");
    await q("drop role if exists jobhub_site_test").catch(() => {});
    recheckJobsKey();
  }
});
