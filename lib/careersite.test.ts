import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRobots } from "./robots";
import { findJobPosting, mapJobPosting, parseSitemap } from "./sources/careersite";

test("robots.txt: our group wins over *, longest match, sitemaps and crawl-delay", () => {
  const r = parseRobots("User-agent: *\nDisallow: /\n\nUser-agent: UrJobHubBot\nDisallow: /search\nAllow: /search/jobs\nCrawl-delay: 2\nSitemap: https://x.com/sm.xml");
  assert.equal(r.allowed("/job/1"), true);
  assert.equal(r.allowed("/search?q=a"), false);
  assert.equal(r.allowed("/search/jobs/1"), true);
  assert.equal(r.crawlDelayMs, 2000);
  assert.deepEqual(r.sitemaps, ["https://x.com/sm.xml"]);
  const star = parseRobots("User-agent: *\nDisallow: /careers/*?apply\nDisallow: /private");
  assert.equal(star.allowed("/careers/job/1"), true);
  assert.equal(star.allowed("/careers/job/1?apply=1"), false);
  assert.equal(star.allowed("/private/x"), false);
  assert.equal(parseRobots("").allowed("/anything"), true);
});

test("sitemap and sitemap index parsing", () => {
  const idx = parseSitemap('<sitemapindex><sitemap><loc>https://x.com/jobs.xml</loc></sitemap></sitemapindex>');
  assert.deepEqual(idx, [{ loc: "https://x.com/jobs.xml", lastmod: "", isIndex: true }]);
  const set = parseSitemap("<urlset><url><loc><![CDATA[https://x.com/job/1?a=1&amp;b=2]]></loc><lastmod>2026-11-29</lastmod></url></urlset>");
  assert.deepEqual(set, [{ loc: "https://x.com/job/1?a=1&b=2", lastmod: "2026-11-29", isIndex: false }]);
});

test("reads JobPosting JSON-LD (inside @graph) and maps it", () => {
  const ld = { "@context": "https://schema.org", "@graph": [{ "@type": "WebPage" }, { "@type": "JobPosting", title: "Java Developer", datePosted: "2026-11-28", employmentType: "FULL_TIME", description: "&lt;p&gt;Java, Spring and AWS. Hybrid in Pune.&lt;/p&gt;", jobLocation: [{ "@type": "Place", address: { addressLocality: "Pune", addressCountry: "IN" } }] }] };
  const html = `<html><script type="application/ld+json">{bad json</script><script type="application/ld+json">${JSON.stringify(ld)}</script></html>`;
  const p = findJobPosting(html)!;
  const job = mapJobPosting(p, "https://careers.wipro.com/job/Pune-Java-Developer/123", "Wipro")!;
  assert.deepEqual([job.title, job.company, job.city, job.country, job.mode, job.type, job.role], ["Java Developer", "Wipro", "Pune", "India", "Hybrid", "Full Time", "Engineering"]);
  assert.ok(job.skills.includes("Java") && job.skills.includes("AWS"));
  assert.equal(job.url, "https://careers.wipro.com/job/Pune-Java-Developer/123");
  assert.equal(findJobPosting("<html>no data</html>"), null);
});

test("default job-page pattern picks job pages and skips listing pages", async () => {
  const { DEFAULT_JOB_URL } = await import("./sources/careersite");
  const re = new RegExp(DEFAULT_JOB_URL, "i");
  for (const u of ["https://careers.wipro.com/job/Bengaluru-Java-Developer/1163937955", "https://www.accenture.com/in-en/careers/jobdetails?id=R00358284_en", "https://careers.adobe.com/us/en/job/R153959/Sr-Experience-Designer", "https://jobs.sap.com/job/Walldorf-Developer/1234567/", "https://careers.ibm.com/ShowJob/Id/713014"])
    assert.ok(re.test(u), u);
  for (const u of ["https://careers.wipro.com/", "https://www.accenture.com/in-en/careers/explore-careers", "https://jobs.sap.com/search/"])
    assert.ok(!re.test(u), u);
});

test("reads JobPosting microdata (SuccessFactors-style pages)", async () => {
  const { findJobPosting, mapJobPosting } = await import("./sources/careersite");
  const html = `<div itemscope itemtype="https://schema.org/JobPosting">
    <h1><span itemprop="title">Senior SAP Consultant</span></h1>
    <meta itemprop="datePosted" content="Fri Nov 28 2026">
    <span itemprop="jobLocation" itemscope itemtype="https://schema.org/Place"><span itemprop="address" itemscope itemtype="https://schema.org/PostalAddress">
      <meta itemprop="addressLocality" content="Bengaluru"><meta itemprop="addressCountry" content="IN"></span></span>
    <span itemprop="description"><p>SAP S/4HANA and SQL &amp; Python.</p></span></div>`;
  const p = findJobPosting(html)!;
  const job = mapJobPosting(p, "https://careers.wipro.com/job/Bengaluru-Senior-SAP-Consultant/1", "Wipro")!;
  assert.deepEqual([job.title, job.city, job.country, job.mode], ["Senior SAP Consultant", "Bengaluru", "India", "Onsite"]);
  assert.ok(job.skills.includes("SQL") && job.skills.includes("Python"));
});
