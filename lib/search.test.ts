import { test } from "node:test";
import assert from "node:assert/strict";
import { matches, searchWords } from "./store";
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
