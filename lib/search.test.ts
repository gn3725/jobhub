import { test } from "node:test";
import assert from "node:assert/strict";
import { matches, searchRank, searchSkills, searchTerms, searchWords } from "./store";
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

test("words match whole or by their start, never inside another word", () => {
  assert.equal(matches(job, { q: "market" }), true);
  assert.equal(matches(job, { q: "perform" }), true);
  assert.equal(matches(job, { q: "keting" }), false);
  assert.equal(matches({ ...job, title: "Email Specialist", skills: [] } as LiteJob, { q: "ai" }), false);
  assert.equal(matches({ ...job, title: "AI Engineer" } as LiteJob, { q: "ai" }), true);
  assert.equal(matches({ ...job, title: "Senior Doctor" } as LiteJob, { q: "doctors" }), true);
  assert.equal(matches({ ...job, title: "Doctors Assistant" } as LiteJob, { q: "doctor" }), true);
  assert.equal(matches({ ...job, title: "Three Rivers Cook", skills: [] } as LiteJob, { q: "hr" }), false);
  assert.equal(matches({ ...job, title: "Ruby on Rails Developer" } as LiteJob, { q: "ruby" }), true);
  assert.equal(matches(job, { q: "ruby" }), false);
});

test("the summary counts only with deep search (used when few jobs match otherwise)", () => {
  const withSummary = { ...job, summary: "Run paid social campaigns on Meta and TikTok." } as unknown as LiteJob;
  assert.equal(matches(withSummary, { q: "paid social" }), false);
  assert.equal(matches(withSummary, { q: "paid social" }, true), true);
});

test("common short forms count", () => {
  assert.equal(matches(job, { q: "ppc" }), true); // skill "Google Ads"
  assert.equal(matches({ ...job, title: "Paid Advertising Specialist" } as LiteJob, { q: "paid ads" }), true);
  assert.equal(matches({ ...job, title: "Staff Physician", role: "Operations", skills: [] } as LiteJob, { q: "doctor" }), true);
  assert.equal(matches({ ...job, title: "Staff Physician", role: "Operations", skills: [] } as LiteJob, { q: "doctors" }), true);
});

test("jobs with every word in the title rank first", () => {
  const terms = searchTerms("performance marketing");
  assert.equal(searchRank(job, terms), 0);
  assert.equal(searchRank({ ...job, title: "Growth Lead", skills: ["Performance marketing"] } as LiteJob, terms), 1);
  assert.equal(searchRank({ ...job, title: "Growth Lead", role: "Sales", skills: [] } as LiteJob, terms), 2);
});

test("punctuation separates words", () => {
  assert.deepEqual(searchWords('"paid ads",'), ["paid", "ads"]);
  assert.deepEqual(searchWords("front-end"), ["front", "end"]);
});

test("a search that names a known skill finds jobs tagged with it", () => {
  assert.deepEqual(searchSkills("PPC"), ["SEM / Google Ads"]);
  assert.deepEqual(searchSkills("paid search"), ["SEM / Google Ads"]);
  assert.deepEqual(searchSkills("Google Ads"), ["SEM / Google Ads"]);
  assert.deepEqual(searchSkills("performance marketing"), ["Growth marketing"]);
  assert.deepEqual(searchSkills("marketing manager"), []);
  const tagged = { ...job, title: "Media Strategist", role: "Marketing", skills: ["SEM / Google Ads"] } as unknown as LiteJob;
  assert.equal(matches(tagged, { q: "paid search" }), true);
  assert.equal(matches(tagged, { q: "adwords" }), true);
  assert.equal(matches({ ...tagged, skills: ["Growth marketing"] } as LiteJob, { q: "performance marketing" }), true);
});

test("short words match whole only: seo is not Seoul", () => {
  assert.equal(matches({ ...job, title: "Account Executive", city: "Seoul", skills: [] } as LiteJob, { q: "seo" }), false);
  assert.equal(matches({ ...job, title: "Account Executive", skills: [] } as LiteJob, { q: "seo" }), false);
  assert.equal(matches(job, { q: "seo" }), true);
});
