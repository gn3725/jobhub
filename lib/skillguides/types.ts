// Shape of the learning content on each skill page (/skills/<slug>). Written by hand in this folder, no AI service, no copied content.
export interface SkillGuide {
  /** What the skill is, in plain words: two or three sentences. */
  what: string;
  /** What people do with it at work. */
  uses: string[];
  /** A short course outline, in learning order: [topic, what to learn]. */
  path: [string, string][];
  /** One practice project that proves the skill to an employer. */
  project: string;
  /** Interview questions about the skill itself, with short sample answers: [question, answer]. */
  qa: [string, string][];
}
