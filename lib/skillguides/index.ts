// Learning content for the skill pages: what the skill is, what it's used for, a course outline and interview questions.
// Fixed text that ships with the site, so it adds no database work to a page view.
import { BUSINESS_GUIDES } from "./business";
import { CLOUD_GUIDES } from "./cloud";
import { DATA_GUIDES } from "./data";
import { HARD_BUSINESS } from "./hard-business";
import { HARD_CLOUD } from "./hard-cloud";
import { HARD_DATA } from "./hard-data";
import { HARD_SOFTWARE } from "./hard-software";
import { SOFTWARE_GUIDES } from "./software";
import { SKILL_TOOLS } from "./tools";
import type { SkillGuide } from "./types";

export type { SkillGuide } from "./types";

const GUIDES: Record<string, SkillGuide> = { ...SOFTWARE_GUIDES, ...DATA_GUIDES, ...CLOUD_GUIDES, ...BUSINESS_GUIDES };

/** The guide for a skill, by the name used in lib/skills.ts, or undefined when none is written yet. */
export const skillGuide = (name: string): SkillGuide | undefined => (Object.hasOwn(GUIDES, name) ? GUIDES[name] : undefined);
export const GUIDED_SKILLS = Object.keys(GUIDES);

const HARD: Record<string, [string, string][]> = { ...HARD_SOFTWARE, ...HARD_DATA, ...HARD_CLOUD, ...HARD_BUSINESS };
/** Harder questions with first-person example answers, shown after the guide's own questions. */
export const hardQuestions = (name: string): [string, string][] => (Object.hasOwn(HARD, name) ? HARD[name] : []);
export const HARD_SKILLS = Object.keys(HARD);

/** Products and tools people use for a skill, as [name, what it's for]. */
export const skillTools = (name: string): [string, string][] => (Object.hasOwn(SKILL_TOOLS, name) ? SKILL_TOOLS[name] : []);
export const TOOLED_SKILLS = Object.keys(SKILL_TOOLS);
