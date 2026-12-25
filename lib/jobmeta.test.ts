import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanSummary, jobDescription, jobTitle } from "./jobmeta";

const base = { title: "Data Engineer", company: "Acme", city: "Berlin", country: "Germany", mode: "Onsite" as const, type: "Full-time", pay: null, summary: "", skills: [] as string[], role: "Data & AI" as const };

test("job titles use only the job: title, company and place", () => {
  assert.equal(jobTitle(base), "Data Engineer job at Acme in Berlin, Germany");
  assert.equal(jobTitle({ ...base, city: "Remote", mode: "Remote", country: "Europe" }), "Remote Data Engineer job at Acme (Europe)");
  assert.equal(jobTitle({ ...base, city: "Remote", mode: "Remote", country: "Worldwide", title: "Remote Support Agent" }), "Remote Support Agent job at Acme");
  assert.equal(jobTitle({ ...base, expiredAt: "2026-12-01" }), "Closed: Data Engineer job at Acme in Berlin, Germany");
  // The city isn't repeated when the job title already names it.
  assert.equal(jobTitle({ ...base, title: "Store Manager in Berlin" }), "Store Manager in Berlin job at Acme in Germany");
});

test("descriptions lead with the facts and never name a job board or link", () => {
  const d = jobDescription({ ...base, pay: "EUR 70,000", summary: "Originally posted on LinkedIn. You will build data pipelines in Python. Apply via https://boards.greenhouse.io/acme/1. Join our team!", skills: ["Python", "SQL"] });
  assert.equal(d, "Acme is hiring: Data Engineer in Berlin, Germany. Onsite, full-time. Pay: EUR 70,000. You will build data pipelines in Python. Join our team!");
  for (const w of [/linkedin/i, /greenhouse/i, /https?:/, /via/i]) assert.doesNotMatch(d, w);
  assert.ok(d.length <= 158);
});

test("short descriptions add the job's skills; an employer can name itself", () => {
  assert.equal(jobDescription({ ...base, title: "Engineer", skills: ["Go", "AWS"] }), "Acme is hiring: Engineer in Berlin, Germany. Onsite, full-time. Skills: Go, AWS. Category: Data & AI. Apply directly with the employer.");
  assert.equal(jobDescription({ ...base, summary: "Acme is hiring a Data Engineer in Berlin. Build pipelines." }), "Acme is hiring: Data Engineer in Berlin, Germany. Onsite, full-time. Build pipelines. Category: Data & AI. Apply directly with the employer.");
  assert.equal(cleanSummary("Workday is growing fast. Found on Indeed.", "Workday"), "Workday is growing fast.");
  assert.equal(cleanSummary("This job is via Arbeitnow. Indeed, we pay well."), "");
});

test("company names from board ids read like names; equal pay ranges collapse", async () => {
  const { companyName, tidyPay } = await import("./format");
  assert.equal(companyName("boschgroup"), "Boschgroup");
  assert.equal(companyName("aecom2"), "Aecom");
  assert.equal(companyName("Ramboll3"), "Ramboll");
  assert.equal(companyName("Action1"), "Action1");
  assert.equal(companyName("360insights"), "360insights");
  assert.equal(companyName("Bosch Group"), "Bosch Group");
  assert.equal(companyName("argenx"), "Argenx");
  assert.equal(tidyPay("USD 28.85–28.85"), "USD 28.85");
  assert.equal(tidyPay("USD 90,000–120,000"), "USD 90,000–120,000");
});
