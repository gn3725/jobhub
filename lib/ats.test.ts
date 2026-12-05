import { test } from "node:test";
import assert from "node:assert/strict";
import { findBoards, mapAshby, mapRecruitee, mapWorkable } from "./sources/ats";
import { addDiscovered, pickBatch, recordResult, type BoardEntry } from "./boards";

test("findBoards spots company job boards in links and text", () => {
  const t = `Apply at https://boards.greenhouse.io/acmeagency/jobs/123 or https://jobs.lever.co/pixel-co/abc and https://jobs.ashbyhq.com/Linear and https://apply.workable.com/seo-studio/j/X1/ plus https://brightco.recruitee.com/o/dev and https://jobs.smartrecruiters.com/BoschGroup/7443 https://boards.greenhouse.io/embed/job_board?for=other`;
  const keys = findBoards(t).map((b) => `${b.kind}:${b.id}`).sort();
  assert.deepEqual(keys, ["ashby:linear", "greenhouse:acmeagency", "greenhouse:other", "lever:pixel-co", "recruitee:brightco", "smartrecruiters:BoschGroup", "workable:seo-studio"]);
});

test("Ashby, Workable and Recruitee mappers", () => {
  const a = mapAshby({ id: "1", title: "SEO Specialist", isRemote: true, publishedAt: "2026-11-27T00:00:00Z", jobUrl: "https://jobs.ashbyhq.com/x/1", employmentType: "FullTime", descriptionPlain: "SEO and HubSpot" }, "x-agency");
  assert.deepEqual([a.company, a.mode, a.role, a.source], ["X Agency", "Remote", "Marketing", "X Agency careers (Ashby)"]);
  const w = mapWorkable({ title: "Frontend Developer", shortcode: "AB12", city: "Pune", country: "India", published_on: "2026-11-26", description: "<p>React</p>" }, "pixel-studio", "Pixel Studio");
  assert.deepEqual([w.city, w.country, w.mode, w.url], ["Pune", "India", "Onsite", "https://apply.workable.com/pixel-studio/j/AB12/"]);
  const r = mapRecruitee({ id: 9, title: "Content Marketer", careers_url: "https://brightco.recruitee.com/o/content", city: "Amsterdam", country_code: "NL", hybrid: true, published_at: "2026-11-25 10:00:00 UTC", employment_type_code: "fulltime" }, "brightco");
  assert.deepEqual([r.company, r.country, r.mode], ["Brightco", "Netherlands", "Hybrid"]);
});

test("board registry: add, rotate, drop after three failures", () => {
  const now = "2026-11-30T00:00:00Z";
  let { reg, added } = addDiscovered([], [{ kind: "lever", id: "a" }, { kind: "ashby", id: "b" }], now);
  assert.equal(added, 2);
  ({ reg, added } = addDiscovered(reg, [{ kind: "lever", id: "a" }], now));
  assert.equal(added, 0);
  reg = recordResult(reg, "lever:a", true, 5, now);
  assert.deepEqual(pickBatch(reg, 1, now).map((b) => b.id), ["b"]);
  for (let i = 0; i < 3; i++) reg = recordResult(reg, "ashby:b", false, 0, now);
  assert.deepEqual(reg.map((b: BoardEntry) => b.id), ["a"]);
});
