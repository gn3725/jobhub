import { test } from "node:test";
import assert from "node:assert/strict";
import { baseSalary, employmentType, jobPostingLd, slugify } from "./seo";
import { pageMeta, snippet } from "./meta";
import { adsenseClient, siteUrl } from "./site";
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

test("JobPosting: left out when the job has no place, since Google would reject it", () => {
  assert.equal(jobPostingLd({ ...base, city: "—", region: undefined, country: "—" }), null);
  assert.equal(jobPostingLd({ ...base, mode: "Remote", city: "Remote", region: undefined, country: "—" }), null);
  assert.equal((jobPostingLd({ ...base, country: "—", region: undefined }) as any).jobLocation.address.addressLocality, "Bengaluru");
});

test("slugs", () => {
  assert.equal(slugify("Data & AI"), "data-ai");
  assert.equal(slugify("United States"), "united-states");
});

test("baseSalary: reads common pay formats and skips unclear ones", () => {
  const v = (p: string) => (baseSalary(p) as any)?.value;
  assert.deepEqual(baseSalary("USD 90,000–120,000"), { "@type": "MonetaryAmount", currency: "USD", value: { "@type": "QuantitativeValue", minValue: 90000, maxValue: 120000, unitText: "YEAR" } });
  assert.equal(baseSalary("£55K – £75.5K")?.currency, "GBP");
  assert.equal(v("£55K – £75.5K").maxValue, 75500);
  assert.equal(v("$19.71 - $26.44 per hour").unitText, "HOUR");
  assert.equal(v("USD 25–25").value, 25);
  assert.equal(v("12-18 LPA").minValue, 1200000);
  assert.equal(baseSalary("12-18 LPA")?.currency, "INR");
  assert.equal(baseSalary("$1,200-$4,999"), undefined); // month or year? unclear, so left out
  assert.equal(baseSalary("90,000 - 120,000"), undefined); // no currency
  assert.equal(baseSalary(null), undefined);
});

test("meta: descriptions are cut at a word, and every page gets canonical, share tags and keywords", () => {
  const long = "word ".repeat(60);
  const s = snippet(long);
  assert.ok(s.length <= 158 && s.endsWith("…") && !s.includes("wor…"));
  const m = pageMeta({ title: "Remote jobs", description: "Remote work.", path: "/remote-jobs", keywords: ["wfh"] }) as any;
  assert.equal(m.alternates.canonical, "/remote-jobs");
  assert.equal(m.openGraph.siteName, "UrJobHub");
  assert.equal(m.openGraph.url, "/remote-jobs");
  assert.equal(m.twitter.title, "Remote jobs · UrJobHub");
  assert.ok(m.keywords.includes("wfh") && m.keywords.includes("jobs"));
  assert.equal(m.robots, undefined);
  assert.deepEqual((pageMeta({ title: "x", description: "y", path: "/x", noindex: true }) as any).robots, { index: false, follow: true });
});

test("baseSalary: European thousands separators", () => {
  assert.equal((baseSalary("€72.150—€96.200 EUR") as any).value.minValue, 72150);
  assert.equal(baseSalary("€4.000–€6.500"), undefined); // 4,000-6,500: monthly or yearly unclear
});

test("site address defaults to www and never uses a vercel.app address", () => {
  assert.equal(siteUrl({}), "https://www.urjobhub.com");
  assert.equal(siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "jobhub-rho-eight.vercel.app" }), "https://www.urjobhub.com");
  assert.equal(siteUrl({ NEXT_PUBLIC_SITE_URL: "https://jobhub-rho-eight.vercel.app" }), "https://www.urjobhub.com");
  assert.equal(siteUrl({ NEXT_PUBLIC_SITE_URL: "https://urjobhub.com/" }), "https://www.urjobhub.com", "the bare domain always becomes www");
  assert.equal(siteUrl({ NEXT_PUBLIC_SITE_URL: "https://jobs.example.com" }), "https://jobs.example.com");
  assert.equal(siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "www.urjobhub.com" }), "https://www.urjobhub.com");
});
