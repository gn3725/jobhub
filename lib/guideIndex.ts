// Builds the list the interview and skills search box looks through: every interview guide and every tracked skill.
// Runs on the server; the result is small (about 150 entries) and is handed to the search box as a prop.
import stats from "@/data/skill-stats.json";
import { INTERVIEW_ROLES, interviewPath } from "@/lib/interview";
import { ROLE_ALIASES, type SearchDoc } from "@/lib/interview/search";
import { SKILL_TERMS } from "@/lib/normalize";
import { skillSlug, trends, type SkillStats } from "@/lib/skills";

const TERMS = new Map(SKILL_TERMS);

let cached: SearchDoc[] | null = null;

export function guideIndex(): SearchDoc[] {
  if (cached) return cached;
  const guides: SearchDoc[] = INTERVIEW_ROLES.map((r) => ({
    kind: "guide",
    title: `${r.title} interview questions`,
    href: interviewPath(r),
    sub: `${r.questions.length} questions with answers`,
    names: [r.title, r.title.replace(/\s*\(.*\)/, ""), ...(r.title.match(/\(([^)]+)\)/)?.[1].split(/ and |,/) ?? []), r.slug.replace(/-/g, " "), r.query, ...(ROLE_ALIASES[r.slug] ?? [])],
    related: r.skills,
  }));
  const skills: SearchDoc[] = trends(stats as unknown as SkillStats).rows.map((s) => ({
    kind: "skill",
    title: s.name,
    href: `/skills/${skillSlug(s.name)}`,
    sub: `${s.field} skill · ${s.jobs.toLocaleString("en")} open jobs`,
    names: [s.name, ...s.name.split(" / "), ...(TERMS.get(s.name) ?? [])],
  }));
  cached = [...guides, ...skills];
  return cached;
}

/** Popular guides to show before anything is typed and when nothing matches. */
export const POPULAR_GUIDES = ["software-engineer", "python-developer", "data-analyst", "google-ads", "meta-ads", "digital-marketing", "customer-service-representative", "hr-recruiter", "business-development-executive", "nurse"];
