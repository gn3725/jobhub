// The country split against a real Postgres (TEST_DATABASE_URL); skipped otherwise.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Client } from "pg";
import type { Job } from "./types";

const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;

const COUNTRIES = ["Germany", "India", "United States", "Peru", "—"];
const job = (i: number, over: Partial<Job> = {}): Job => ({
  id: `j${i}`, title: `Nurse ${i}`, company: `Care ${i}`, city: i % 2 ? "North" : "South", region: i % 3 ? "State" : undefined, country: COUNTRIES[i % 5], mode: i % 4 ? "Onsite" : "Remote",
  role: "Engineering", type: "Full Time", pay: null, postedAt: new Date(Date.UTC(2026, 11, 1 + (i % 20), 0, i % 60)).toISOString(), source: "Care", url: `https://care.example/${i}`,
  skills: i % 6 ? ["Nursing"] : ["Nursing", "Python"], summary: "Help people", feed: "f", ...over,
});

test("split by country: same answers, resumable, refuses a stale copy, crawl still works, undo and cleanup", { skip: !url }, async () => {
  const { db, q, setupSchema, recheckJobsKey } = await import("./db");
  const P = await import("./partition");
  const { startCrawl, saveSeen, prune, retidy } = await import("./ingestdb");
  const store = await import("./store");
  const schema = readFileSync("db/schema.sql", "utf8");
  await q("drop table if exists jobs, jobs_new, jobs_before_split, ingest_seen, ingest_meta, job_counts, job_skill_counts cascade");
  await setupSchema(schema);
  recheckJobsKey();
  const day1 = "2026-12-20T00:00:00.000Z";
  await startCrawl();
  await saveSeen(Array.from({ length: 1000 }, (_, i) => job(i)), day1);
  await q("update jobs set expired_at = '2026-12-20' where id in ('j1', 'j2', 'j3')");
  await q("drop role if exists jobhub_site_test");
  await q("create role jobhub_site_test");
  await q("grant select on jobs to jobhub_site_test");

  const client = await db().connect();
  const run = async (t: string, p: unknown[] = []) => (await client.query(t, p)).rows as never;
  const quiet = () => {};
  // A write from a connection that closes: Postgres counts it at once (an open one can report it 10 s late).
  const outside = async (sql: string) => {
    const c = new Client({ connectionString: url });
    await c.connect();
    await c.query(sql);
    await c.end();
  };
  try {
    const filters = [{}, { country: "India" }, { country: "Peru", mode: "Remote" }, { q: "nurse", country: "Germany" }, { q: "python" }, { skill: "Python" }, { country: "India", place: "State" }, { closed: true, country: "India" }].map((f) => ({ ...f, limit: 40 }));
    const answers = async () => JSON.stringify([await Promise.all(filters.map((f) => store.searchJobs(f))), await store.getPlaces("India"), await store.getJob("j7"), await store.sitemapJobs(0, 200)]);
    const before = await answers();

    await assert.rejects(P.swap(run, quiet, 0), /isn't finished/);
    assert.deepEqual(await P.check(run, quiet), []);
    // Stop after two steps, then carry on.
    assert.equal(await P.copy(run, quiet, { pages: 5, rest: 0, maxSteps: 2 }), "paused");
    assert.equal(await P.copy(run, quiet, { pages: 5, rest: 0 }), "ready");

    // A write to the live table makes the copy stale: no swap.
    await outside("update jobs set pay = 'x' where id = 'j9'");
    await assert.rejects(P.swap(run, quiet, 0), /changed after the copy/);
    await assert.rejects(P.copy(run, quiet), /changed after the copy/);
    await outside("update jobs set pay = null where id = 'j9'");
    await P.reset(run, quiet);
    await P.copy(run, quiet, { rest: 0, settle: 0 });
    await P.swap(run, quiet, 0);
    recheckJobsKey();
    store.recheckSearch();
    assert.equal(await P.isSplit(run), true);
    assert.equal(await answers(), before, "every listing, search, place list, job page and sitemap is the same");
    assert.equal((await q<{ n: number }>("select count(*)::int as n from jobs_p_india"))[0].n, 200);
    assert.equal((await q<{ ok: boolean }>("select has_table_privilege('jobhub_site_test', 'jobs', 'select') as ok"))[0].ok, true, "the website's login can still read it");
    // The names the website and db/schema.sql look for are all there, so the next crawl builds nothing twice.
    const names = async () => (await q<{ indexname: string }>("select indexname from pg_indexes where tablename = 'jobs' order by 1")).map((r) => r.indexname);
    const ix = await names();
    for (const n of ["jobs_find", "jobs_find_title", "jobs_level_intern", "jobs_pkey", "jobs_fts"]) assert.ok(ix.includes(n), n);
    await setupSchema(schema);
    assert.deepEqual(await names(), ix);
    // A broad worldwide search shows every part of the world, not just the countries Postgres happens to read first.
    const wide = await store.searchJobs({ q: "nurse", limit: 120 });
    assert.equal(wide.more, true);
    const all = await Promise.all([0, 120, 240].map((offset) => store.searchJobs({ q: "nurse", limit: 120, offset })));
    assert.deepEqual([...new Set(all.flatMap((r) => r.jobs.map((j) => j.country)))].sort(), [...COUNTRIES].sort());
    // An India search reads India's part only.
    const plan = (await q<{ "QUERY PLAN": string }>("explain select id from jobs where expired_at is null and country = 'India' order by posted_at desc limit 5")).map((r) => r["QUERY PLAN"]).join("\n");
    assert.match(plan, /jobs_p_india/);
    assert.doesNotMatch(plan, /jobs_p_germany|jobs_p_other/);

    // There and back again.
    await P.undo(run, quiet);
    assert.equal(await P.isSplit(run), false);
    store.recheckSearch();
    assert.equal(await answers(), before);
    await P.swap(run, quiet, 0);
    recheckJobsKey();
    store.recheckSearch();

    // The next crawl: a job that moved country keeps one row and its first-seen date; a new one is added.
    const day2 = "2026-12-25T00:00:00.000Z";
    await startCrawl();
    await saveSeen([job(1, { country: "Peru" }), job(6, { country: "India" }), job(5000)], day2);
    const moved = await q<{ country: string; first_seen: Date; expired_at: Date | null; part: string }>("select country, first_seen, expired_at, tableoid::regclass::text as part from jobs where id = 'j1'");
    assert.equal(moved.length, 1);
    assert.equal(moved[0].part, "jobs_p_other");
    assert.equal(moved[0].first_seen.toISOString(), day1);
    assert.equal(moved[0].expired_at, null);
    await retidy("split-test", (j) => (j.id === "j8" ? { ...j, country: "India" } : j));
    assert.deepEqual((await q("select tableoid::regclass::text as part from jobs where id = 'j8'")), [{ part: "jobs_p_india" }]);
    const p = await prune(day2, { maxAgeDays: 90, keepExpiredDays: 30, max: 900 });
    assert.equal(p.open + p.expired, 900);

    // Saved totals give the same numbers as counting.
    const live = await Promise.all(filters.map((f) => store.searchJobs(f)));
    const livePlaces = await store.getPlaces("India");
    const st = await store.saveSiteStats(day2);
    assert.deepEqual(st.failed, []);
    await q("insert into ingest_meta (key, value) values ('data_version', $1) on conflict (key) do update set value = excluded.value", [day2]);
    const { savedCount, savedPlaces } = await import("./counts");
    const totals = await Promise.all(filters.map((f) => savedCount(f, day2)));
    totals.forEach((n, i) => n != null && assert.equal(n, i ? live[i].total : p.open, JSON.stringify(filters[i]))); // the unfiltered total is kept in memory for a day
    assert.deepEqual(totals.map((n) => n != null), [true, true, true, false, false, true, true, false]);
    assert.equal(await savedCount({ country: "India" }, "another version"), null);
    assert.equal((await savedPlaces("India", day2))!.reduce((a, r) => a + r.n, 0), live[1].total);
    process.env.NEXT_RUNTIME = "nodejs";
    try {
      assert.deepEqual(await store.getPlaces("India"), livePlaces);
      assert.equal((await store.searchJobs({ country: "India", limit: 40 })).total, live[1].total);
    } finally {
      delete process.env.NEXT_RUNTIME;
    }

    await assert.rejects(P.undo(run, quiet), /crawl has saved jobs/);
    await P.cleanup(run, quiet);
    assert.equal((await q("select to_regclass('jobs_before_split') as t"))[0].t, null);
    assert.equal((await q<{ n: number }>("select count(*)::int as n from jobs"))[0].n, 900);
  } finally {
    client.release();
    await q("drop table if exists jobs, jobs_new, jobs_before_split, job_counts, job_skill_counts cascade");
    await q("drop role if exists jobhub_site_test");
  }
});
