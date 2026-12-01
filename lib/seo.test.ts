import { test } from "node:test";
import assert from "node:assert/strict";
import { employmentType, jobPostingLd, slugify } from "./seo";
import { adsenseClient } from "./site";
import type { Job } from "./types";

test("employment types map to Google's values", () => {
  assert.equal(employmentType("Full Time"), "FULL_TIME");
  assert.equal(employmentType("CDI"), "FULL_TIME");
  assert.equal(employmentType("Unbefristeter arbeitsvertrag"), "FULL_TIME");
  assert.equal(employmentType("Befristeter arbeitsvertrag"), "TEMPORARY");
  assert.equal(employmentType("Part Time"), "PART_TIME");
  assert.equal(employmentType("Werkstudent"), "INTERN");
  assert.equal(employmentType("Contractor"), "CONTRACTOR");
  assert.equal(employmentType("Permanent employment contract (open-ended contract)"), "FULL_TIME");
  assert.equal(employmentType("Mid"), undefined);
});

test("adsense publisher id is normalised", () => {
  assert.equal(adsenseClient("pub-1234567890123456"), "ca-pub-1234567890123456");
  assert.equal(adsenseClient("ca-pub-1234567890123456"), "ca-pub-1234567890123456");
  assert.equal(adsenseClient("nonsense"), "");
  assert.equal(adsenseClient(""), "");
});

const base: Job = { id: "x-1", title: "Engineer", company: "Acme", city: "Bengaluru", region: "Karnataka", country: "India", mode: "Onsite", role: "Engineering", type: "Full Time", pay: null, postedAt: "2026-11-20T00:00:00Z", source: "Acme", url: "https://acme.example/jobs/1", skills: ["Go"], summary: "Build <things>." };

test("JobPosting: onsite address with country code, escaped HTML description", () => {
  const ld = jobPostingLd(base) as Record<string, any>;
  assert.equal(ld.jobLocation.address.addressCountry, "IN");
  assert.equal(ld.jobLocation.address.addressRegion, "Karnataka");
  assert.match(ld.description, /Build &lt;things&gt;/);
  assert.equal(ld.employmentType, "FULL_TIME");
  assert.equal(ld.validThrough, undefined);
});

test("JobPosting: remote jobs and closed jobs", () => {
  const ld = jobPostingLd({ ...base, mode: "Remote", city: "Remote", country: "Worldwide", expiredAt: "2026-11-30T00:00:00Z" }) as Record<string, any>;
  assert.equal(ld.jobLocationType, "TELECOMMUTE");
  assert.equal(ld.applicantLocationRequirements["@type"], "AdministrativeArea");
  assert.equal(ld.validThrough, "2026-11-30T00:00:00Z");
  assert.equal(ld.jobLocation, undefined);
});

test("slugs", () => {
  assert.equal(slugify("Data & AI"), "data-ai");
  assert.equal(slugify("United States"), "united-states");
});
