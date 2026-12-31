// Filling near-empty job pages from the job's own page. The database part runs when TEST_DATABASE_URL is set.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Job } from "./types";
import { readPage } from "./filldetails";
import { isRichJob } from "./quality";

const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;

// The shape of a job page that marks its sections with schema.org names (text from the job's public listing, shortened).
const PAGE = `<html><body itemscope itemtype="http://schema.org/JobPosting"><h1 itemprop="title">Loss Prevention Officer</h1>
<meta itemprop="datePosted" content="2026-12-03T00:27:34.890Z">
<section><h2>Company Description</h2><div itemprop="description"><div><p>The Warehouse Group looks after some of the best known retail brands in the country.</p></div></div></section>
<section><h2>Job Description</h2><div itemprop="responsibilities"><p>We're seeking a vigilant and proactive Loss Prevention Officer. Your main focus will be preventing theft and keeping staff and customers safe.</p>
<ul><li>Monitor security cameras</li><li>Maintain a visible presence on the shop floor</li><li>Interact with customers and address their concerns</li><li>Upload events onto our crime reporting platform</li></ul></div></section>
<section><h2>Qualifications</h2><div itemprop="qualifications"><ul><li>Experience in a customer-facing role, such as retail or hospitality</li><li>Able to stay calm under pressure and to stand for long periods</li></ul></div></section>
<section><h2>Additional Information</h2><div itemprop="incentives"><ul><li>Discounts across our brands</li><li>A day of paid leave for your birthday</li></ul></div></section></body></html>`;
const pending = (id: string) => ({ id, country: "New Zealand", company: "The Warehouse Group", url: `https://jobs.example.com/${id}` });

test("a job page with named sections gives a summary and key points under the right headings", () => {
  const r = readPage(PAGE, pending("sr-1"))!;
  assert.match(r.summary!, /^We're seeking a vigilant/);
  assert.deepEqual(r.details.map((d) => d.kind), ["Responsibilities", "Requirements", "Benefits"]);
  assert.ok(r.details[0].items.includes("Monitor security cameras"));
  assert.ok(isRichJob({ company: "The Warehouse Group", summary: r.summary!, details: r.details }));
  assert.equal(readPage("<html><p>Please enable JavaScript</p></html>", pending("sr-1")), null);
});

test("fills thin jobs, obeys robots.txt, stops when refused, and the next crawl keeps the text", { skip: !url }, async () => {
  const { q, setupSchema } = await import("./db");
  const { fillDetails } = await import("./filldetails");
  const { saveSeen, startCrawl } = await import("./ingestdb");
  await q("drop table if exists jobs, ingest_seen, ingest_meta");
  await setupSchema(readFileSync("db/schema.sql", "utf8"));
  const job = (id: string, host: string): Job => ({
    id, title: `Officer ${id}`, company: "Acme", city: "Berlin", country: "Germany", mode: "Onsite", role: "Other", type: "Full Time", pay: null,
    postedAt: "2026-12-20T00:00:00.000Z", source: "Acme", url: `https://${host}/job/${id}`, skills: [], summary: `Acme is hiring a Officer ${id}.`,
  });
  const jobs = [job("sr-1", "a.example"), job("sr-2", "a.example"), job("sr-3", "a.example"), job("workday-1", "closed.example"), job("workday-2", "busy.example"), job("workday-3", "busy.example"), job("ba-1", "down.example"), job("lever-1", "a.example")];
  await startCrawl();
  await saveSeen(jobs, "2026-12-25T00:00:00.000Z");
  const asked: string[] = [];
  const run = () => fillDetails({
    minutes: 1, delayMs: 1,
    fetchPage: async (u) => {
      asked.push(u);
      if (u === "https://closed.example/robots.txt") return { status: 200, body: "User-agent: *\nDisallow: /" };
      if (u === "https://down.example/robots.txt") return { status: 503, body: "" };
      if (u.endsWith("/robots.txt")) return { status: 404, body: "" };
      if (u.startsWith("https://busy.example")) return { status: 429, body: "" };
      if (u.endsWith("sr-2")) return { status: 404, body: "" };
      return { status: 200, body: PAGE };
    },
  });
  const r = await run();
  assert.deepEqual([r.filled, r.gone, r.blocked.length], [2, 1, 3]);
  assert.ok(!asked.some((u) => /closed\.example\/job|down\.example\/job|lever-1/.test(u)), "robots.txt is obeyed and other sources are left alone");
  assert.equal(asked.filter((u) => u.startsWith("https://busy.example/job")).length, 1, "one refusal is enough");
  asked.length = 0;
  await run();
  assert.ok(!asked.some((u) => u.startsWith("https://a.example")), "pages already read are not opened again");

  const read = async (id: string) => (await q<{ details: { kind: string }[] | null; summary: string }>("select details, summary from jobs where id = $1", [id]))[0];
  await saveSeen(jobs, "2027-01-01T00:00:00.000Z");
  assert.equal((await read("sr-1")).details?.length, 3, "a list without descriptions doesn't wipe them");
  assert.match((await read("sr-1")).summary, /vigilant/);
  await saveSeen([{ ...jobs[0], title: "Another job" }], "2027-01-08T00:00:00.000Z");
  assert.equal((await read("sr-1")).details, null, "a job that became another one starts afresh");
  await saveSeen([{ ...jobs[0], summary: "New text", details: [{ kind: "Benefits", items: ["x"] }] }], "2027-01-09T00:00:00.000Z");
  assert.equal((await read("sr-1")).summary, "New text", "a list that has a description wins");
});
