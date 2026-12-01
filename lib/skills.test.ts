import { test } from "node:test";
import assert from "node:assert/strict";
import { extractSkills, refreshSkills } from "./normalize";
import { recordSkillStats, skillInfo, trends } from "./skills";

test("extractSkills finds marketing, sales and business skills", () => {
  const s = extractSkills("We want SEO and Google Ads experience, HubSpot, and strong financial modelling in Excel spreadsheets.");
  for (const k of ["SEO", "SEM / Google Ads", "HubSpot", "Financial modeling", "Excel"]) assert.ok(s.includes(k), k);
});

test("Go needs context: go-to-market is not a skill", () => {
  assert.ok(!extractSkills("Lead our go-to-market team. Go-to-Market experience.").includes("Go"));
  assert.ok(extractSkills("Backend services in Go and Rust").includes("Go"));
});

test("refreshSkills drops an old ambiguous tag the text doesn't support", () => {
  const s = refreshSkills({ title: "Strategy Partner", summary: "Scale recruiting across Go-to-Market teams.", skills: ["Go", "Salesforce"] });
  assert.deepEqual(s, ["Salesforce"]);
});

test("recordSkillStats counts open jobs per month and keeps 13 months", () => {
  let st = null;
  for (let m = 1; m <= 15; m++) st = recordSkillStats(st, [{ skills: ["SQL"] }], `2026-${String(((m - 1) % 12) + 1).padStart(2, "0")}-05T00:00:00Z`.replace(/^2026-(\d\d)/, (x, mm) => (m > 12 ? `2027-${mm}` : x)));
  assert.equal(Object.keys(st!.months).length, 13);
  const s = recordSkillStats(null, [{ skills: ["SQL", "Python"] }, { skills: ["SQL"] }, { skills: ["Python"], expiredAt: "x" }], "2026-11-30T01:00:00Z");
  assert.deepEqual(s.months["2026-11"], { jobs: 2, skills: { SQL: 2, Python: 1 } });
});

test("trends ranks by demand and compares share with last month", () => {
  const t = trends({
    updatedAt: null,
    months: { "2026-10": { jobs: 100, skills: { SQL: 20, SEO: 5 } }, "2026-11": { jobs: 200, skills: { SQL: 40, SEO: 20, Figma: 4 } } },
  });
  assert.equal(t.month, "2026-11");
  assert.equal(t.previous, "2026-10");
  assert.deepEqual(t.rows.map((r) => [r.name, r.growth]), [["SQL", 0], ["SEO", 100], ["Figma", 100]]);
  assert.equal(t.rows[1].field, "Marketing");
});

test("every skill has learn links", () => {
  for (const n of ["Python", "SEO", "Negotiation", "Some new skill"]) assert.ok(skillInfo(n).learn.length >= 1, n);
});
