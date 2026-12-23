// Internship and fresher (entry-level) job pages: /internships, /internships/in-india, /entry-level-jobs/in-india.
// "Fresher jobs", "internship" and "entry level jobs" are some of the most searched job phrases, India above all.
// A job's level is read from its title, the same way in SQL and in JavaScript, so no crawl change is needed.

export type Level = "intern" | "entry";
export const LEVELS: Level[] = ["intern", "entry"];

/** Title words per level (Postgres regex syntax; \m and \M are word edges). Kept as literals so the partial indexes in db/schema.sql match. */
export const LEVEL_SQL: Record<Level, string> = {
  intern: "title ~* '\\m(intern|interns|internship|internships|apprentice|apprenticeship|werkstudent|working student|praktikum|praktikant|stagiaire)\\M'",
  entry: "title ~* '\\m(fresher|freshers|graduate|graduates|entry[- ]level|junior|jr|trainee|trainees|new grad|early career)\\M'",
};
const LEVEL_RE: Record<Level, RegExp> = {
  intern: /\b(intern|interns|internship|internships|apprentice|apprenticeship|werkstudent|working student|praktikum|praktikant|stagiaire)\b/i,
  entry: /\b(fresher|freshers|graduate|graduates|entry[- ]level|junior|jr|trainee|trainees|new grad|early career)\b/i,
};
export const isLevel = (title: string, level: Level) => LEVEL_RE[level].test(title);

export const LEVEL_BASE: Record<Level, string> = { intern: "/internships", entry: "/entry-level-jobs" };

/** "the United States", "India" */
export const theCountry = (c: string) => (/^(United |Netherlands$|Philippines$|UAE$|Czech Republic$|Dominican Republic$|Bahamas$|Maldives$)/.test(c) ? `the ${c}` : c);

/** Page heading. India says "fresher", which is what people there search for. */
export function levelHeading(level: Level, country?: string): string {
  if (level === "intern") return country ? `Internships in ${theCountry(country)}` : "Internships worldwide";
  if (!country) return "Entry-level and fresher jobs";
  return country === "India" ? "Fresher jobs in India" : `Entry-level jobs in ${theCountry(country)}`;
}

export function levelTitle(level: Level, count: number, month: string, country?: string): string {
  const n = `${count.toLocaleString("en")} ${count === 1 ? "opening" : "openings"}`;
  const tail = level === "intern" ? "" : country === "India" ? ", entry level" : ", graduate and junior";
  return `${levelHeading(level, country)}: ${n}${tail} (${month})`;
}

export function levelDescription(level: Level, count: number, companies: string[], country?: string): string {
  const firms = companies.slice(0, 3);
  const at = firms.length ? ` at ${firms.length < 2 ? firms[0] : `${firms.slice(0, -1).join(", ")} and ${firms[firms.length - 1]}`}${companies.length > 3 ? " and more" : ""}` : "";
  const where = country ? ` in ${theCountry(country)}` : " worldwide";
  const what = level === "intern" ? "internships and apprenticeships" : country === "India" ? "fresher, trainee and entry-level jobs" : "entry-level, graduate and junior jobs";
  return `${count.toLocaleString("en")} open ${what}${where}${at}. Updated weekly. Apply directly with the employer.`;
}

export function levelKeywords(level: Level, country?: string): string[] {
  const c = country ? ` in ${country}` : "";
  if (level === "intern") return [`internship${c}`, `internships${c}`, `paid internship${c}`, `summer internship${c}`, `apprenticeship${c}`, `internship for students${c}`];
  return [`fresher jobs${c}`, `jobs for freshers${c}`, `entry level jobs${c}`, `graduate jobs${c}`, `junior jobs${c}`, `trainee jobs${c}`, `jobs for graduates${c}`];
}

export interface LevelPage {
  level: Level;
  /** undefined = worldwide */
  country?: string;
  slug: string;
  count: number;
}

export const levelPath = (p: { level: Level; slug?: string }) => `${LEVEL_BASE[p.level]}${p.slug ? `/${p.slug}` : ""}`;
