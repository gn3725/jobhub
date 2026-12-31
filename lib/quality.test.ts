import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isRichJob, RICH_SQL } from "./quality";
import { indexablePages, MIN_INDEX_JOBS, type LandingIndex } from "./landing";
import { buildReport } from "./report";

const words = (n: number) => "Build and run the pipelines our analysts use. ".repeat(Math.ceil(n / 46)).slice(0, n);

test("a page made from the title alone is not listed in search engines; a described job is", () => {
  assert.equal(isRichJob({ company: "Acme", summary: "Acme is hiring: Welder in Berlin." }), false);
  assert.equal(isRichJob({ company: "Acme", summary: words(500) }), true);
  assert.equal(isRichJob({ company: "Acme", summary: "Acme is hiring.", details: [{ kind: "Requirements", items: Array(5).fill(words(90)) }] }), true);
});

test("the sitemap index in db/schema.sql uses the same condition as the queries", () => {
  assert.ok(readFileSync("db/schema.sql", "utf8").includes(`where ${RICH_SQL};`));
});

test("small landing pages stay out of the sitemap", () => {
  const ix = { cities: [], cityBy: new Map(), regions: [], regionBy: new Map(), counts: new Map([["s:Python|India|", MIN_INDEX_JOBS], ["s:Go|India|", MIN_INDEX_JOBS - 1]]) } as LandingIndex;
  assert.deepEqual(indexablePages(ix).map((p) => p.path), ["/jobs/skill/python/in/india"]);
});

test("report: shares, remote share, and no figures from tiny samples", () => {
  const info = (n: number, remote: number, median: number, jobs: number) => ({ roles: [], companies: [], countries: [], paired: [], n, remote, payUsd: { median, jobs } });
  const r = buildReport({
    open: 10000,
    countries: [{ name: "India", count: 2000 }, { name: "Germany", count: 5000 }, { name: "Worldwide", count: 900 }, { name: "Malta", count: 10 }],
    roles: [{ name: "Engineering", count: 4000 }, { name: "Other", count: 6000 }],
    remote: [{ kind: "country", name: "India", count: 500 }, { kind: "country", name: "Germany", count: 250 }, { kind: "country", name: "Malta", count: 10 }, { kind: "role", name: "Engineering", count: 1000 }],
    levels: [{ level: "intern", country: "India", count: 30 }, { level: "entry", country: "India", count: 20 }, { level: "entry", count: 999 }],
    stats: { updatedAt: null, months: { "2026-12": { jobs: 9000, skills: {}, info: { Python: info(3000, 900, 150000, 400), Rare: info(50, 50, 900000, 6) } } } },
  });
  assert.deepEqual(r.countries.map((c) => c.name), ["Germany", "India", "Malta"]);
  assert.deepEqual([r.countries[1].share, r.countries[1].remote, r.countries[1].early], [20, 25, 50]);
  assert.deepEqual(r.mostRemoteCountries.map((c) => c.name), ["India", "Germany"]);
  assert.equal(r.otherShare, 60);
  assert.deepEqual(r.pay.map((p) => p.name), ["Python"]);
  assert.deepEqual(r.remoteSkills.map((s) => s.name), ["Python"]);
});
