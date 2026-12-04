// Interview question pages: /interview-questions and /interview-questions/<role>.
// All questions and sample answers are written by hand in this folder (no AI service, no copied content).
import { ALL_SKILLS, skillSlug } from "../skills";
import { BUSINESS } from "./business";
import { DATA } from "./data";
import { ENGINEERING } from "./engineering";
import type { InterviewQuestion, InterviewRole, QuestionKind } from "./types";

export type { InterviewQuestion, InterviewRole, QuestionKind } from "./types";

export const INTERVIEW_ROLES: InterviewRole[] = [...ENGINEERING, ...DATA, ...BUSINESS];

export const INTERVIEW_BASE = "/interview-questions";
export const interviewPath = (r: { slug: string }) => `${INTERVIEW_BASE}/${r.slug}`;
export const interviewRole = (slug: string) => INTERVIEW_ROLES.find((r) => r.slug === slug);

/** Groups for the index page, in the order shown. */
export const INTERVIEW_GROUPS: { name: string; roles: InterviewRole[] }[] = [
  { name: "Software and engineering", roles: ENGINEERING },
  { name: "Data and AI", roles: DATA },
  { name: "Product, design and business", roles: BUSINESS },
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
  { q: "Do you have any questions for us?", a: "Always say yes. Good questions: what does success look like in the first 90 days, what are the team's biggest challenges, how is performance reviewed, and what are the next steps. Avoid asking only about leave and pay in a first interview." },
];

/** Advice that helps for any role, shown on every role page. */
export const GENERAL_TIPS = [
  "Answer past-experience questions with STAR: the Situation, your Task, the Actions you took, and the Result.",
  "Read the job posting again before the interview and prepare one example for each main requirement.",
  "Prepare three questions to ask at the end. It shows real interest.",
];
