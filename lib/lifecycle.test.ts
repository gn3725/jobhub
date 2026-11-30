import { test } from "node:test";
import assert from "node:assert/strict";
import { reconcile, expire } from "./lifecycle";
import { mergeJobs } from "./dedupe";
import { redirectedAway } from "./sources/verify";
import type { Job } from "./types";

const base: Job = { id: "a", title: "Dev", company: "Acme", city: "Pune", country: "India", mode: "Onsite", role: "Engineering", type: "Full Time", pay: null, postedAt: "2026-11-01T00:00:00.000Z", source: "Greenhouse", url: "https://x.test/a", skills: [], summary: "" };
const job = (p: Partial<Job>): Job => ({ ...base, ...p });
const NOW = "2026-12-01T00:00:00.000Z";

test("jobs fetched today are open and keep their first-seen date", () => {
  const prev = [job({ id: "a", feed: "greenhouse:acme", firstSeen: "2026-11-02T00:00:00.000Z", lastSeen: "2026-11-30T00:00:00.000Z" })];
  const { jobs } = reconcile(prev, [job({ id: "a", feed: "greenhouse:acme" })], new Map(), NOW);
  assert.equal(jobs[0].lastSeen, NOW);
  assert.equal(jobs[0].firstSeen, "2026-11-02T00:00:00.000Z");
  assert.equal(jobs[0].expiredAt, undefined);
});

test("a job missing from a fully read feed is marked expired", () => {
  const prev = [job({ id: "a", feed: "greenhouse:acme", lastSeen: "2026-11-30T00:00:00.000Z" })];
  const { jobs, toVerify } = reconcile(prev, [], new Map([["greenhouse:acme", { ok: true, complete: true }]]), NOW);
  assert.equal(jobs[0].expiredAt, NOW);
  assert.equal(toVerify.length, 0);
});

test("a job missing from a partial or failed feed stays open and is checked", () => {
  const prev = [job({ id: "a", feed: "Remotive", lastSeen: "2026-11-30T00:00:00.000Z" }), job({ id: "b", feed: "greenhouse:acme", lastSeen: "2026-11-30T00:00:00.000Z" })];
  const feeds = new Map([["Remotive", { ok: true, complete: false }], ["greenhouse:acme", { ok: false, complete: false }]]);
  const { jobs, toVerify } = reconcile(prev, [], feeds, NOW);
  assert.ok(jobs.every((j) => !j.expiredAt));
  assert.deepEqual(toVerify.map((j) => j.id), ["a", "b"]);
});

test("a job nobody has seen for 21 days expires; expired jobs drop after 30 days", () => {
  const prev = [job({ id: "a", lastSeen: "2026-11-05T00:00:00.000Z" }), job({ id: "b", expiredAt: "2026-10-20T00:00:00.000Z" }), job({ id: "c", expiredAt: "2026-11-20T00:00:00.000Z" })];
  const { jobs } = reconcile(prev, [], new Map(), NOW);
  assert.deepEqual(jobs.map((j) => [j.id, j.expiredAt]), [["a", NOW], ["c", "2026-11-20T00:00:00.000Z"]]);
});

test("an expired job that comes back is open again", () => {
  const { jobs } = reconcile([job({ id: "a", expiredAt: "2026-11-25T00:00:00.000Z" })], [job({ id: "a" })], new Map(), NOW);
  assert.equal(jobs[0].expiredAt, undefined);
});

test("expire marks only the given ids", () => {
  const out = expire([job({ id: "a" }), job({ id: "b" })], new Set(["b"]), NOW);
  assert.deepEqual(out.map((j) => j.expiredAt), [undefined, NOW]);
});

test("mergeJobs prefers an open copy and keeps expired jobs past the age limit", () => {
  const open = job({ id: "o", postedAt: "2026-11-20T00:00:00.000Z" });
  const closed = job({ id: "x", postedAt: "2026-11-25T00:00:00.000Z", expiredAt: NOW });
  const old = job({ id: "z", title: "Old", postedAt: "2026-01-01T00:00:00.000Z", expiredAt: NOW });
  const out = mergeJobs([[closed, open, old]], 45, Date.parse(NOW));
  assert.deepEqual(out.map((j) => j.id), ["o", "z"]);
});

test("mergeJobs fills the cap with open jobs first", () => {
  const out = mergeJobs([[job({ id: "x", title: "X", expiredAt: NOW, postedAt: "2026-11-30T00:00:00.000Z" }), job({ id: "o", title: "O" })]], 45, Date.parse(NOW), 1);
  assert.deepEqual(out.map((j) => j.id), ["o"]);
});

test("redirectedAway spots closed postings on hosted boards", () => {
  assert.equal(redirectedAway("https://boards.greenhouse.io/acme/jobs/123", "https://boards.greenhouse.io/acme?error=true"), true);
  assert.equal(redirectedAway("https://jobs.lever.co/acme/abc-123", "https://jobs.lever.co/acme"), true);
  assert.equal(redirectedAway("https://careers.acme.com/us/en/job/R1", "https://careers.acme.com/us/en/job/R1/apply"), false);
  assert.equal(redirectedAway("https://acme.com/jobs/1", "https://acme.com/jobs/1"), false);
});

test("cleanDbUrl accepts the connection string however it was copied", async () => {
  const { cleanDbUrl } = await import("./db");
  const u = "postgresql://user:pw@ep-x.neon.tech/neondb?sslmode=require";
  assert.equal(cleanDbUrl(u), u);
  assert.equal(cleanDbUrl(`DATABASE_URL="${u}"`), u);
  assert.equal(cleanDbUrl(`psql '${u}'`), u);
  assert.equal(cleanDbUrl(` ${u}\n`), u);
  assert.equal(cleanDbUrl("not a url"), "");
});
