// llms.txt: a plain summary of the site for AI assistants and LLM crawlers (https://llmstxt.org).
import stats from "@/data/skill-stats.json";
import { getOverview, searchJobs, sitemapJobCount } from "@/lib/store";
import { JOBS_PER_FILE } from "@/lib/sitemap";
import { countryCounts, roleCounts, roleTitle } from "@/lib/browse";
import { skillSlug, trends, type SkillStats } from "@/lib/skills";
import { abs, SITE_DESCRIPTION } from "@/lib/site";
import { countryPath, rolePath } from "@/lib/seo";
import { where } from "@/lib/format";
import { BRAND } from "@/lib/brand";

export const revalidate = 3600;

export async function GET() {
  const [o, roles, countries, latest, jobCount] = await Promise.all([getOverview(), roleCounts(), countryCounts(), searchJobs({ limit: 40 }), sitemapJobCount()]);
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
- [Free resume builder](${abs("/resume")}): upload a resume and get a new design as a PDF; runs in the browser

## Jobs by field

${roles.map((r) => `- [${roleTitle(r.name)}](${abs(rolePath(r.name))}): ${n(r.count)} open`).join("\n")}

## Jobs by country and region

${countries.slice(0, 40).map((c) => `- [${c.name}](${abs(countryPath(c.name))}): ${n(c.count)} open`).join("\n")}

## Trending skills

${skills.map((s) => `- [${s.name}](${abs(`/skills/${skillSlug(s.name)}`)})`).join("\n")}

## Newest openings

${latest.jobs.map((j) => `- [${j.title} at ${j.company}](${abs(`/jobs/${encodeURIComponent(j.id)}`)}): ${j.mode}, ${where(j)}${j.pay ? `, ${j.pay}` : ""}`).join("\n")}

## Optional

- [Sitemap index](${abs("/sitemap.xml")}): every page on the site
- Every open job page, ${n(jobCount)} in all, newest first: ${Array.from({ length: jobFiles }, (_, i) => `[jobs ${i * JOBS_PER_FILE + 1}–${Math.min((i + 1) * JOBS_PER_FILE, jobCount)}](${abs(`/sitemaps/jobs-${i}.xml`)})`).join(", ")}
- [Contact us](${abs("/contact")}), [Privacy Policy](${abs("/privacy")}), [Terms and Conditions](${abs("/terms")})
`;
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
