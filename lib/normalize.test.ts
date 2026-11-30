import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyRole, detectMode, extractSkills, htmlToText, splitLocation, summarize } from "./normalize";
import { mergeJobs } from "./dedupe";
import { mapGreenhouse } from "./sources/greenhouse";
import { mapLever } from "./sources/lever";
import { mapRemotive } from "./sources/remotive";
import { mapArbeitnow } from "./sources/arbeitnow";
import type { Job } from "./types";

test("htmlToText handles Greenhouse's double-escaped HTML", () => {
  assert.equal(htmlToText("&lt;p&gt;Hello &amp;amp; welcome&lt;/p&gt;&lt;ul&gt;&lt;li&gt;Go&lt;/li&gt;&lt;/ul&gt;"), "Hello & welcome\nGo");
});

test("summarize cuts at a sentence end", () => {
  const s = summarize("This first sentence is long enough to keep around. " + "word ".repeat(200), 90);
  assert.equal(s, "This first sentence is long enough to keep around.");
});

test("classifyRole and detectMode", () => {
  assert.equal(classifyRole("Senior Backend Engineer"), "Engineering");
  assert.equal(classifyRole("Machine Learning Engineer"), "Data & AI");
  assert.equal(classifyRole("Product Designer"), "Design");
  assert.equal(classifyRole("Account Executive", "Sales"), "Sales");
  assert.equal(detectMode("Engineer", "Remote - Europe"), "Remote");
  assert.equal(detectMode("Engineer (Hybrid)", "Berlin"), "Hybrid");
  assert.equal(detectMode("Engineer", "Berlin"), "Onsite");
});

test("extractSkills finds known skills without false 'Go' hits", () => {
  assert.deepEqual(extractSkills("We use React, TypeScript and Node.js on AWS. Go to our site."), ["TypeScript", "React", "Node.js", "AWS"]);
  assert.ok(!extractSkills("Go to our site").includes("Go"));
  assert.ok(extractSkills("Services written in Golang").includes("Go"));
});

test("splitLocation", () => {
  assert.deepEqual(splitLocation("Bengaluru, Karnataka, India", "Onsite"), { city: "Bengaluru", region: "Karnataka", country: "India" });
  assert.deepEqual(splitLocation("Remote - Europe", "Remote"), { city: "Remote", country: "Europe" });
  assert.deepEqual(splitLocation("", "Remote"), { city: "Remote", country: "Worldwide" });
  assert.deepEqual(splitLocation("New York, NY", "Onsite"), { city: "New York", region: "New York", country: "United States" });
  assert.deepEqual(splitLocation("Amsterdam, Nederland", "Onsite"), { city: "Amsterdam", country: "Netherlands" });
  assert.deepEqual(splitLocation("Hyderabad, IN", "Onsite"), { city: "Hyderabad", region: "Telangana", country: "India" });
  assert.deepEqual(splitLocation("Boise, ID", "Onsite"), { city: "Boise", region: "Idaho", country: "United States" });
  assert.deepEqual(splitLocation("Austin, TX", "Hybrid"), { city: "Austin", region: "Texas", country: "United States" });
  assert.deepEqual(splitLocation("Toronto, ON", "Onsite"), { city: "Toronto", region: "Ontario", country: "Canada" });
  assert.deepEqual(splitLocation("US Only", "Remote"), { city: "Remote", country: "United States" });
  assert.deepEqual(splitLocation("Canada: Select locations", "Remote"), { city: "Remote", country: "Canada" });
  assert.deepEqual(splitLocation("NY • United States", "Onsite"), { city: "New York", region: "New York", country: "United States" });
  assert.deepEqual(splitLocation("US-Seattle", "Onsite"), { city: "Seattle", region: "Washington", country: "United States" });
  assert.deepEqual(splitLocation("In-Office", "Onsite"), { city: "—", country: "—" });
});

test("source mappers produce valid jobs", () => {
  const g = mapGreenhouse({ id: 1, title: "Frontend Engineer", absolute_url: "https://boards.greenhouse.io/x/jobs/1", updated_at: "2026-11-20T00:00:00Z", location: { name: "Remote, India" }, content: "&lt;p&gt;React and TypeScript&lt;/p&gt;" }, "X");
  assert.equal(g.mode, "Remote");
  assert.equal(g.country, "India");
  assert.deepEqual(g.skills, ["TypeScript", "React"]);
  const l = mapLever({ id: "a", text: "Data Analyst", hostedUrl: "https://jobs.lever.co/y/a", createdAt: 1763600000000, workplaceType: "hybrid", categories: { location: "Pune, India", commitment: "Full-time" }, descriptionPlain: "SQL daily" }, "Y");
  assert.deepEqual([l.mode, l.city, l.country, l.role, l.type], ["Hybrid", "Pune", "India", "Data & AI", "Full-time"]);
  const r = mapRemotive({ id: 9, url: "https://remotive.com/remote-jobs/9", title: "DevOps Engineer", company_name: "Z", category: "DevOps / Sysadmin", job_type: "full_time", publication_date: "2026-11-25T10:00:00", candidate_required_location: "Europe", salary: "", description: "<p>Kubernetes</p>", tags: ["terraform"] });
  assert.deepEqual([r.mode, r.country, r.type, r.pay], ["Remote", "Europe", "Full Time", null]);
  assert.ok(r.skills.includes("Kubernetes") && r.skills.includes("Terraform"));
  const a = mapArbeitnow({ slug: "s", company_name: "W", title: "QA Engineer", description: "<p>Playwright</p>", remote: false, url: "https://www.arbeitnow.com/jobs/s", tags: [], job_types: ["full time"], location: "Berlin", created_at: 1764000000 });
  assert.deepEqual([a.mode, a.city, a.country], ["Onsite", "Berlin", "Germany"]);
});

test("mergeJobs drops duplicates, stale and non-https jobs", () => {
  const now = Date.parse("2026-11-30T00:00:00Z");
  const base: Job = { id: "1", title: "Dev", company: "A", city: "Pune", country: "India", mode: "Onsite", role: "Engineering", type: "Full Time", pay: null, postedAt: "2026-11-28T00:00:00Z", source: "s", url: "https://a", skills: [], summary: "" };
  const out = mergeJobs([[base, { ...base, id: "2", postedAt: "2026-11-29T00:00:00Z" }, { ...base, id: "3", title: "Old", postedAt: "2026-01-01T00:00:00Z" }, { ...base, id: "4", title: "Bad", url: "javascript:x" }]], 45, now);
  assert.deepEqual(out.map((j) => j.id), ["2"]);
});

test("splitLocation knows UAE and Indian cities without a country", () => {
  assert.deepEqual(splitLocation("Dubai", "Onsite"), { city: "Dubai", region: "Dubai", country: "UAE" });
  assert.deepEqual(splitLocation("Abu Dhabi", "Onsite"), { city: "Abu Dhabi", region: "Abu Dhabi", country: "UAE" });
  assert.deepEqual(splitLocation("Bengaluru, Karnataka", "Hybrid"), { city: "Bengaluru", region: "Karnataka", country: "India" });
  assert.deepEqual(splitLocation("Gurugram", "Onsite"), { city: "Gurugram", region: "Haryana", country: "India" });
  assert.deepEqual(splitLocation("Berlin, Germany", "Onsite"), { city: "Berlin", region: "Berlin", country: "Germany" });
});
