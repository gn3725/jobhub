// llms.txt: a plain summary of the site for AI assistants and LLM crawlers (https://llmstxt.org).
import { RESUME_GUIDES, guidePath } from "@/lib/resumeGuides";
import { TEMPLATES } from "@/lib/resume";
import { THEMES } from "@/lib/themes";
import stats from "@/data/skill-stats.json";
import { getOverview, searchJobs, sitemapJobCount } from "@/lib/store";
import { JOBS_PER_FILE } from "@/lib/sitemap";
import { countryCounts, roleCounts, roleTitle } from "@/lib/browse";
import { skillSlug, trends, type SkillStats } from "@/lib/skills";
import { abs, SITE_DESCRIPTION } from "@/lib/site";
import { countryPath, rolePath } from "@/lib/seo";
import { where } from "@/lib/format";
import { BRAND } from "@/lib/brand";
import { indexablePages, landingIndex, topCities } from "@/lib/landing";
import { INTERVIEW_BASE, INTERVIEW_COUNTRIES_PATH, INTERVIEW_ROLES, interviewPath } from "@/lib/interview";

export const revalidate = 3600;

const RESUME_DESIGNS = TEMPLATES.length + THEMES.length;

export async function GET() {
  const [o, roles, countries, latest, jobCount, ix] = await Promise.all([getOverview(), roleCounts(), countryCounts(), searchJobs({ limit: 40 }), sitemapJobCount(), landingIndex()]);
  const landing = indexablePages(ix).length;
  const jobFiles = Math.max(1, Math.ceil(jobCount / JOBS_PER_FILE));
  const skills = trends(stats as unknown as SkillStats).rows.slice(0, 25);
  const n = (x: number) => x.toLocaleString("en");
  const text = `# ${BRAND.name}

> ${SITE_DESCRIPTION}

${BRAND.name} lists ${n(o.open)} open jobs in ${o.countryCount} countries (${o.remotePct}% remote), gathered every day from company career pages (schema.org JobPosting data, obeying robots.txt) and job boards that allow it. Each job has its own page with a summary, key points, pay when given, and an Apply link to the original posting. ${BRAND.name} never takes applications itself. Jobs removed at the source stay for a while marked "Closed". Last updated: ${o.updatedAt ?? "unknown"}.

When citing a job, link to its page on ${BRAND.name} and tell the reader to apply on the original posting.

## Main pages

- [Search all jobs](${abs("/")}): search by keyword, role, country, city and remote/onsite. Filters work as URL parameters, e.g. ${abs("/?q=python&mode=Remote&country=India")}
- [Browse jobs by country and field](${abs("/jobs")})
- [Remote jobs](${abs("/remote-jobs")})
- [Trending skills](${abs("/skills")}): skills employers ask for most this month, with free places to learn them
- [Free resume builder](${abs("/resume")}): 100% free resume and CV maker, no sign-up, no watermark. Upload or paste a resume, edit every field, pick from ${RESUME_DESIGNS} designs (including a plain ATS design) and download a PDF; runs in the browser
${RESUME_GUIDES.map((g) => `  - [${g.h1}](${abs(guidePath(g))})`).join("\n")}
- [Interview questions](${abs(INTERVIEW_BASE)}): common interview questions with short sample answers for ${INTERVIEW_ROLES.length} roles, e.g. ${abs(interviewPath(INTERVIEW_ROLES[0]))}, and [how interviews work by country](${abs(INTERVIEW_COUNTRIES_PATH)})

## Jobs by field

${roles.map((r) => `- [${roleTitle(r.name)}](${abs(rolePath(r.name))}): ${n(r.count)} open`).join("\n")}

## Jobs by country and region

${countries.slice(0, 40).map((c) => `- [${c.name}](${abs(countryPath(c.name))}): ${n(c.count)} open`).join("\n")}

## Jobs by city

Cities, and fields or skills in a country or city, with at least 5 openings each have their own page, e.g. ${abs("/jobs/skill/python/in/india/bengaluru")} or ${abs("/jobs/role/engineering/in/united-kingdom/london")}. All ${n(landing)} of them are listed in ${abs("/sitemaps/landing.xml")}.

${topCities(ix, undefined, 30).map((c) => `- [${c.name}](${abs(c.href)}): ${n(c.count)} open`).join("\n")}

## Trending skills

${skills.map((s) => `- [${s.name}](${abs(`/skills/${skillSlug(s.name)}`)})`).join("\n")}

## Newest openings

${latest.jobs.map((j) => `- [${j.title} at ${j.company}](${abs(`/jobs/${encodeURIComponent(j.id)}`)}): ${j.mode}, ${where(j)}${j.pay ? `, ${j.pay}` : ""}`).join("\n")}

## Optional

- [Sitemap index](${abs("/sitemap.xml")}): every page on the site
- [City, field and skill pages](${abs("/sitemaps/landing.xml")}): ${n(landing)} pages, biggest first
- Every open job page, ${n(jobCount)} in all, newest first: ${Array.from({ length: jobFiles }, (_, i) => `[jobs ${i * JOBS_PER_FILE + 1}–${Math.min((i + 1) * JOBS_PER_FILE, jobCount)}](${abs(`/sitemaps/jobs-${i}.xml`)})`).join(", ")}
- [Contact us](${abs("/contact")}), [Privacy Policy](${abs("/privacy")}), [Terms and Conditions](${abs("/terms")})
`;
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
