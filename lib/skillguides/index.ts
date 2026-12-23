// Learning content for the skill pages: what the skill is, what it's used for, a course outline and interview questions.
// Fixed text that ships with the site, so it adds no database work to a page view.
import { BUSINESS_GUIDES } from "./business";
import { CLOUD_GUIDES } from "./cloud";
import { DATA_GUIDES } from "./data";
import { SOFTWARE_GUIDES } from "./software";
import type { SkillGuide } from "./types";

export type { SkillGuide } from "./types";

const GUIDES: Record<string, SkillGuide> = { ...SOFTWARE_GUIDES, ...DATA_GUIDES, ...CLOUD_GUIDES, ...BUSINESS_GUIDES };

/** The guide for a skill, by the name used in lib/skills.ts, or undefined when none is written yet. */
export const skillGuide = (name: string): SkillGuide | undefined => (Object.hasOwn(GUIDES, name) ? GUIDES[name] : undefined);
export const GUIDED_SKILLS = Object.keys(GUIDES);
