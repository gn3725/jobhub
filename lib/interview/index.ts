// Interview question pages: /interview-questions and /interview-questions/<role>.
// All questions and sample answers are written by hand in this folder (no AI service, no copied content).
import { ALL_SKILLS, skillSlug } from "../skills";
import { BUSINESS } from "./business";
import { DATA } from "./data";
import { ENGINEERING } from "./engineering";
import { HARD_BUSINESS_ROLES } from "./hard-business";
import { HARD_SERVICES } from "./hard-services";
import { HARD_TECH, type Hard } from "./hard-tech";
import { INDUSTRIES, MORE_TECH } from "./industries";
import { MORE } from "./more";
import { REPORTED } from "./reported";
import type { InterviewQuestion, InterviewRole, QuestionKind } from "./types";

export type { InterviewQuestion, InterviewRole, QuestionKind } from "./types";
import { GROWTH_ROLES } from "./growth";
import { POPULAR_OTHER, POPULAR_TECH } from "./popular";

export { COUNTRY_GUIDES, type CountryGuide } from "./countries";

/** Harder questions by role slug. */
export const HARD_BY_ROLE: Record<string, Hard[]> = { ...HARD_TECH, ...HARD_BUSINESS_ROLES, ...HARD_SERVICES };
const hardFor = (slug: string): InterviewQuestion[] => (HARD_BY_ROLE[slug] ?? []).map(([kind, q, a]) => ({ kind, q, a, hard: true }));

/** A role with its extra practice questions merged in. */
const withMore = (r: InterviewRole): InterviewRole => ({ ...r, questions: [...r.questions, ...(MORE[r.slug] ?? []), ...(REPORTED[r.slug] ?? []), ...hardFor(r.slug)] });
const TECH = [...ENGINEERING, ...MORE_TECH.filter((r) => r.field === "Engineering"), ...POPULAR_TECH].map(withMore);
const DATA_AI = [...DATA, ...MORE_TECH.filter((r) => r.field === "Data & AI")].map(withMore);
const BUSINESS_ROLES = BUSINESS.map(withMore);
const OTHER = [...INDUSTRIES, ...POPULAR_OTHER].map(withMore);

const GROWTH = GROWTH_ROLES.map(withMore);

export const INTERVIEW_ROLES: InterviewRole[] = [...TECH, ...DATA_AI, ...BUSINESS_ROLES, ...GROWTH, ...OTHER];
export const INTERVIEW_COUNTRIES_PATH = "/interview-questions/by-country";

export const INTERVIEW_BASE = "/interview-questions";
export const interviewPath = (r: { slug: string }) => `${INTERVIEW_BASE}/${r.slug}`;
export const interviewRole = (slug: string) => INTERVIEW_ROLES.find((r) => r.slug === slug);

/** Groups for the index page, in the order shown. */
export const INTERVIEW_GROUPS: { name: string; roles: InterviewRole[] }[] = [
  { name: "Software and engineering", roles: TECH },
  { name: "Data and AI", roles: DATA_AI },
  { name: "Product, design and business", roles: BUSINESS_ROLES },
  { name: "Ads, social media, sales and IT support", roles: GROWTH },
  { name: "Healthcare, education, engineering and services", roles: OTHER },
];

/** Order and labels for the question groups on a role page. */
export const KIND_ORDER: QuestionKind[] = ["Background", "Technical", "Behavioural", "Scenario"];
export const KIND_LABEL: Record<QuestionKind, string> = {
  Background: "About you and the role",
  Technical: "Skills and knowledge",
  Behavioural: "Past experience",
  Scenario: "What would you do?",
};

export function questionsByKind(r: InterviewRole): { kind: QuestionKind; label: string; items: InterviewQuestion[] }[] {
  return KIND_ORDER.map((kind) => ({ kind, label: KIND_LABEL[kind], items: r.questions.filter((x) => x.kind === kind) })).filter((g) => g.items.length);
}

const TRACKED = new Set(ALL_SKILLS);
/** The role's skills, with a link to the skill's trend page when the site tracks it. */
export const skillLinks = (r: InterviewRole) => r.skills.map((name) => ({ name, href: TRACKED.has(name) ? `/skills/${skillSlug(name)}` : null }));

/** Other roles in the same group, then the rest, for "More interview guides". */
export function relatedRoles(r: InterviewRole, n = 6): InterviewRole[] {
  const group = INTERVIEW_GROUPS.find((g) => g.roles.includes(r))?.roles ?? [];
  const rest = INTERVIEW_ROLES.filter((x) => !group.includes(x));
  return [...group, ...rest].filter((x) => x !== r).slice(0, n);
}

/** Search link for the role's open jobs on the main board. */
export const jobsHref = (r: InterviewRole) => `/?q=${encodeURIComponent(r.query)}`;

/** Questions asked in almost every interview, shown on the index page. */
export const COMMON_QUESTIONS: { q: string; a: string }[] = [
  { q: "Tell me about yourself.", a: "Give a two-minute story that leads to this job: who you are professionally, one or two achievements that match the role, and why you want this position now. Skip your life story and personal details. Practise it out loud until it sounds natural, not memorised." },
  { q: "Why do you want to work here?", a: "Show you did your homework. Mention something specific about the company, such as its product, customers, growth or values, and link it to your skills and goals. Generic praise like \"it is a great company\" does not count." },
  { q: "What are your strengths?", a: "Choose two or three strengths that matter for this job and prove each with a short example and, ideally, a result. \"I am organised\" is weak; \"I cut our month-end close from eight days to five by building a checklist\" is strong." },
  { q: "What is your biggest weakness?", a: "Pick a real but not job-breaking weakness, explain what you are doing to improve it and show progress. Avoid fake weaknesses such as \"I work too hard\"; interviewers hear them every day." },
  { q: "Why are you leaving your current job?", a: "Stay positive and look forward: you want more responsibility, a new challenge, to learn a skill or to work on a product you care about. Never criticise your current employer or manager, even if you have reasons." },
  { q: "Where do you see yourself in five years?", a: "Show ambition that fits the company: growing deeper in this field, taking on more responsibility, perhaps leading people or projects. Interviewers want to know you plan to stay and grow, not that you have a fixed title in mind." },
  { q: "What are your salary expectations?", a: "Research the market range for the role and city first. Give a range based on that research, or ask about the budget for the role. Mention that you are flexible depending on the full package, such as bonus, benefits and growth." },
  { q: "Tell me about a challenge you faced at work and how you dealt with it.", a: "Choose a real, work-related challenge with some difficulty, such as a tight deadline, a hard customer or a technical problem. Use STAR: the situation, your task, the specific actions you took and the result. End with what you learned, so the story shows growth." },
  { q: "How do you handle pressure or stress?", a: "Give a concrete example of a stressful period, then explain your methods: breaking work into steps, prioritising, communicating early when something is at risk and keeping healthy habits. Show that pressure does not stop you doing good work." },
  { q: "What is your greatest achievement?", a: "Pick a professional achievement relevant to the job, ideally recent, with a measurable result. Explain why it was hard and what you personally did. A student can use a project, competition or leadership role." },
  { q: "How do you deal with conflict with a colleague?", a: "Show that you address it early and privately, listen to understand their view, focus on the shared goal and facts instead of personalities, agree on a way forward and involve a manager only if needed. A short real example makes the answer believable." },
  { q: "Why should we hire you?", a: "Summarise how your skills and experience match the two or three most important needs in the job description, with one proof point each, and add something extra you bring, such as industry knowledge or a related skill. Keep it under a minute and confident, not arrogant." },
  { q: "What do you know about our company?", a: "Show real research: what they sell and to whom, recent news or launches, their values and competitors. Then connect one or two facts to why you want to join. Spend twenty minutes on their website, news and LinkedIn before every interview." },
  { q: "How do you keep learning and improving?", a: "Mention specific habits: courses or certifications you are taking, books, newsletters or communities you follow, feedback you ask for and side projects. Link one recent thing you learned to how it helps in this job." },
  { q: "Can you explain this gap in your resume?", a: "Answer briefly and honestly without over-explaining: study, caring for family, health, travel, a layoff or a job search. Mention anything useful you did during the gap, such as courses or freelance work, and move the conversation back to why you are ready and suited for this role." },
  { q: "Do you have any questions for us?", a: "Always say yes. Good questions: what does success look like in the first 90 days, what are the team's biggest challenges, how is performance reviewed, and what are the next steps. Avoid asking only about leave and pay in a first interview." },
];

/** Advice that helps for any role, shown on every role page. */
export const GENERAL_TIPS = [
  "Answer past-experience questions with STAR: the Situation, your Task, the Actions you took, and the Result.",
  "Read the job posting again before the interview and prepare one example for each main requirement.",
  "Prepare three questions to ask at the end. It shows real interest.",
];

/** Interview guides that test a skill, those where it matters most first. */
export function rolesForSkill(skill: string, n = 4): InterviewRole[] {
  return INTERVIEW_ROLES.map((r) => ({ r, at: r.skills.indexOf(skill) }))
    .filter((x) => x.at >= 0)
    .sort((a, b) => a.at - b.at)
    .slice(0, n)
    .map((x) => x.r);
}
