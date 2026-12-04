import { test } from "node:test";
import assert from "node:assert/strict";
import { matches, searchRank, searchTerms, searchWords } from "./store";
import type { LiteJob } from "./lite";

const job = { title: "Performance Marketing Manager", company: "Acme", city: "Bangalore", region: "Karnataka", country: "India", role: "Marketing", skills: ["Google Ads", "SEO"], mode: "Hybrid" } as unknown as LiteJob;

test("searchWords splits on spaces and commas, lowercases and drops repeats", () => {
  assert.deepEqual(searchWords("  Performance,  marketing performance "), ["performance", "marketing"]);
  assert.deepEqual(searchWords(""), []);
});

test("every word must match, in any order and across fields", () => {
  assert.equal(matches(job, { q: "marketing performance" }), true);
  assert.equal(matches(job, { q: "seo bangalore" }), true);
  assert.equal(matches(job, { q: "performance marketing", role: "Marketing" }), true);
  assert.equal(matches(job, { q: "performance sales" }), false);
});

test("part of a word, the summary and common short forms all count", () => {
  const withSummary = { ...job, summary: "Run paid social campaigns on Meta and TikTok." } as unknown as LiteJob;
  assert.equal(matches(job, { q: "market" }), true);
  assert.equal(matches(withSummary, { q: "paid social" }), true);
  assert.equal(matches(job, { q: "paid social" }), false);
  assert.equal(matches(job, { q: "ppc" }), true); // skill "Google Ads"
  assert.equal(matches({ ...job, title: "Advertising Specialist" } as LiteJob, { q: "paid ads" }), false);
  assert.equal(matches({ ...job, title: "Paid Advertising Specialist" } as LiteJob, { q: "paid ads" }), true);
});

test("jobs with every word in the title rank first", () => {
  const terms = searchTerms("performance marketing");
  assert.equal(searchRank(job, terms), 0);
  assert.equal(searchRank({ ...job, title: "Growth Lead", skills: ["Performance marketing"] } as LiteJob, terms), 1);
  assert.equal(searchRank({ ...job, title: "Growth Lead", role: "Sales", skills: [] } as LiteJob, terms), 2);
});

test("stray punctuation around words is ignored", () => {
  assert.deepEqual(searchWords('"paid ads",'), ["paid", "ads"]);
  assert.deepEqual(searchWords("C++ c#"), ["c++", "c#"]);
});
