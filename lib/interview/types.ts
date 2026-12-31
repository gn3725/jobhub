// Shapes for the interview question pages (/interview-questions). The content is written by hand in this folder, no AI service.
import type { Role } from "../types";

export type QuestionKind = "Background" | "Technical" | "Behavioural" | "Scenario";

export interface InterviewQuestion {
  q: string;
  /** A short sample answer: what a strong answer covers, in plain words. */
  a: string;
  kind: QuestionKind;
  /** Candidates report being asked this in real interviews; the answer is written in the first person. */
  reported?: boolean;
  /** A harder question with a first-person example answer. */
  hard?: boolean;
}

export interface InterviewRole {
  /** URL slug: /interview-questions/<slug> */
  slug: string;
  /** Job title as people search for it, e.g. "Data Analyst". */
  title: string;
  /** The site field its jobs are filed under, for the "browse the field" link. */
  field: Role;
  /** Words for the job search box that find this role's openings, e.g. "data analyst". */
  query: string;
  /** One or two sentences on what the job is and what interviews test. */
  intro: string;
  /** Skills these interviews test; ones tracked on /skills get a link. */
  skills: string[];
  /** Short prep tips specific to the role. */
  tips: string[];
  questions: InterviewQuestion[];
}
