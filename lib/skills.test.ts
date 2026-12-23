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
  const { info: _i, ...counts } = s.months["2026-11"];
  assert.deepEqual(counts, { jobs: 2, skills: { SQL: 2, Python: 1 } });
});

test("trends ranks by demand and compares share with last month (needs 20+ jobs last month)", () => {
  const t = trends({
    updatedAt: null,
    months: { "2026-10": { jobs: 100, skills: { SQL: 20, SEO: 5 } }, "2026-11": { jobs: 200, skills: { SQL: 40, SEO: 20, Figma: 4 } } },
  });
  assert.equal(t.month, "2026-11");
  assert.equal(t.previous, "2026-10");
  assert.deepEqual(t.rows.map((r) => [r.name, r.growth]), [["SQL", 0], ["SEO", null], ["Figma", null]]);
  assert.equal(t.rows[1].field, "Marketing");
});

test("every skill has learn links", () => {
  for (const n of ["Python", "SEO", "Negotiation", "Some new skill"]) assert.ok(skillInfo(n).learn.length >= 1, n);
});

import { skillReport, skillSlug, usdYearly } from "./skills";

test("usdYearly reads yearly US-dollar ranges only", () => {
  assert.equal(usdYearly("$120,000 - $150,000 USD"), 135000);
  assert.equal(usdYearly("USD 90k–110k"), 100000);
  assert.equal(usdYearly("CA$100,000 - CA$120,000"), null);
  assert.equal(usdYearly("$40 - $60 per hour"), null);
  assert.equal(usdYearly("EUR 60,000"), null);
});

test("recordSkillStats notes who hires for each skill, and skillReport ranks it", () => {
  const jobs = [
    { skills: ["SQL", "Python"], role: "Data & AI", company: "Acme", country: "India", mode: "Onsite", pay: "$100,000 - $120,000" },
    { skills: ["SQL"], role: "Engineering", company: "Acme", country: "Worldwide", mode: "Remote" },
    { skills: ["SQL", "Tableau"], role: "Data & AI", company: "Beta", country: "India", mode: "Hybrid" },
  ];
  const st = recordSkillStats(null, jobs, "2026-12-02T00:00:00Z");
  const i = st.months["2026-12"].info!.SQL;
  assert.deepEqual(i.roles, [["Data & AI", 2], ["Engineering", 1]]);
  assert.deepEqual(i.companies[0], ["Acme", 2]);
  assert.deepEqual(i.countries, [["India", 2], ["Remote (anywhere)", 1]]);
  assert.deepEqual(i.paired, [["Python", 1], ["Tableau", 1]]);
  assert.equal(i.remote, 1);
  const r = skillReport(st, "SQL")!;
  assert.equal(r.rank, 1);
  assert.equal(r.jobs, 3);
  assert.equal(skillReport(st, "Nope"), null);
});

test("skillSlug makes clean, unique URLs", () => {
  assert.equal(skillSlug("C++"), "cplusplus");
  assert.equal(skillSlug("C#"), "csharp");
  assert.equal(skillSlug("SEM / Google Ads"), "sem-google-ads");
  assert.equal(skillSlug(".NET"), "net");
});

test("SEM / Google Ads needs real marketing context", () => {
  assert.ok(!extractSkills("Analista de dados sem experiência prévia").includes("SEM / Google Ads"));
  assert.ok(!extractSkills("Imaging specimens with SEM and light microscopy").includes("SEM / Google Ads"));
  assert.ok(extractSkills("Own SEM and paid social campaigns").includes("SEM / Google Ads"));
  assert.ok(extractSkills("Manage PPC budgets").includes("SEM / Google Ads"));
  assert.ok(!refreshSkills({ title: "Analista Pleno", summary: "Vaga sem experiência", skills: ["SEM / Google Ads"] }).includes("SEM / Google Ads"));
  assert.ok(refreshSkills({ title: "Senior Media Strategist", summary: "Plan budgets across channels.", skills: ["SEM / Google Ads"] }).includes("SEM / Google Ads"));
});

test("a month that counted far fewer jobs is not compared or charted", () => {
  const st = { updatedAt: null, months: { "2026-11": { jobs: 3000, skills: { Python: 394 } }, "2026-12": { jobs: 496467, skills: { Python: 19092 } } } };
  const t = trends(st);
  assert.equal(t.previous, null);
  assert.equal(t.rows[0].growth, null);
  assert.deepEqual(skillReport(st, "Python")!.history.map((h) => h.month), ["2026-12"]);
});
