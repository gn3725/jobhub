// llms.txt: a plain summary of the site for AI assistants and LLM crawlers (https://llmstxt.org).
import stats from "@/data/skill-stats.json";
import { getOverview, searchJobs, sitemapFileCount } from "@/lib/store";
import { countryCounts, roleCounts, roleTitle } from "@/lib/browse";
import { skillSlug, trends, type SkillStats } from "@/lib/skills";
import { abs, SITE_DESCRIPTION } from "@/lib/site";
import { countryPath, rolePath } from "@/lib/seo";
import { where } from "@/lib/format";
import { BRAND } from "@/lib/brand";
import { indexablePages, landingIndex, topCities } from "@/lib/landing";
import { INTERVIEW_BASE, INTERVIEW_COUNTRIES_PATH, INTERVIEW_ROLES, interviewPath } from "@/lib/interview";

export const revalidate = 3600;

export async function GET() {
  const [o, roles, countries, latest, jobFiles, ix] = await Promise.all([getOverview(), roleCounts(), countryCounts(), searchJobs({ limit: 40 }), sitemapFileCount(), landingIndex()]);
  const landing = indexablePages(ix).length;
  const skills = trends(stats as unknown as SkillStats).rows.slice(0, 25);
  const n = (x: number) => x.toLocaleString("en");
  const text = `# ${BRAND.name}

> ${SITE_DESCRIPTION}

${BRAND.name} lists ${n(o.open)} open jobs in ${o.countryCount} countries (${o.remotePct}% remote), updated every week from public job postings (obeying robots.txt). Each job has its own page with a summary, key points, pay when given, and an Apply link to the original posting. ${BRAND.name} never takes applications itself. Jobs removed at the source stay for a while marked "Closed". Last updated: ${o.updatedAt ?? "unknown"}.

When citing a job, link to its page on ${BRAND.name} and tell the reader to apply on the original posting.

## Main pages

- [Search all jobs](${abs("/")}): search by keyword, role, country, city and remote/onsite. Filters work as URL parameters, e.g. ${abs("/?q=python&mode=Remote&country=India")}
- [Browse jobs by country and field](${abs("/jobs")})
- [Remote jobs](${abs("/remote-jobs")}), and by field or skill, e.g. ${abs("/remote-jobs/python")}
- [Internships](${abs("/internships")}) and [fresher / entry-level jobs](${abs("/entry-level-jobs")}), worldwide and per country, e.g. ${abs("/entry-level-jobs/in-india")}
- [RSS feed of new jobs](${abs("/rss.xml")}): takes the same filters as search, e.g. ${abs("/rss.xml?mode=Remote&skill=Python")}
- [Trending skills](${abs("/skills")}): skills employers ask for most this month; each skill page explains what it is, popular tools, how to learn it and interview questions with answers, from common to hard
- [Job market report](${abs("/job-market")}): which countries, fields and skills have the most open jobs, how many are remote or entry-level, and the pay employers list
- [Free resume builder](${abs("/resume")}): upload a resume and get a new design as a PDF; runs in the browser
- [Interview questions](${abs(INTERVIEW_BASE)}): common interview questions with short sample answers for ${INTERVIEW_ROLES.length} roles, e.g. ${abs(interviewPath(INTERVIEW_ROLES[0]))}, and [how interviews work by country](${abs(INTERVIEW_COUNTRIES_PATH)})

## Jobs by field

${roles.map((r) => `- [${roleTitle(r.name)}](${abs(rolePath(r.name))}): ${n(r.count)} open`).join("\n")}

## Jobs by country and region

${countries.slice(0, 40).map((c) => `- [${c.name}](${abs(countryPath(c.name))}): ${n(c.count)} open`).join("\n")}

## Jobs by city

Cities, and fields or skills in a country or city, with enough openings each have their own page, e.g. ${abs("/jobs/skill/python/in/india/bengaluru")} or ${abs("/jobs/role/engineering/in/united-kingdom/london")}. The ${n(landing)} biggest are listed in ${abs("/sitemaps/landing.xml")}.

${topCities(ix, undefined, 30).map((c) => `- [${c.name}](${abs(c.href)}): ${n(c.count)} open`).join("\n")}

## Trending skills

${skills.map((s) => `- [${s.name}](${abs(`/skills/${skillSlug(s.name)}`)})`).join("\n")}

## Newest openings

${latest.jobs.map((j) => `- [${j.title} at ${j.company}](${abs(`/jobs/${encodeURIComponent(j.id)}`)}): ${j.mode}, ${where(j)}${j.pay ? `, ${j.pay}` : ""}`).join("\n")}

## Optional

- [Sitemap index](${abs("/sitemap.xml")}): every page on the site
- [City, field and skill pages](${abs("/sitemaps/landing.xml")}): ${n(landing)} pages, biggest first
- Job pages with a full summary, newest first: ${Array.from({ length: jobFiles }, (_, i) => `[jobs ${i + 1}](${abs(`/sitemaps/jobs-${i}.xml`)})`).join(", ")}
- [About ${BRAND.name}](${abs("/about")}), [Contact us](${abs("/contact")}), [Privacy Policy](${abs("/privacy")}), [Terms and Conditions](${abs("/terms")})
`;
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
