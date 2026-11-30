import type { Role, WorkMode } from "./types";
import { placeCountry, tidyCountry } from "./countries";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " ", apos: "'" };

export function decodeEntities(s: string): string {
  return s.replace(/&(#\d+|#x[0-9a-f]+|[a-z]+|#39);/gi, (m, e: string) => {
    if (ENTITIES[e]) return ENTITIES[e];
    if (e[0] === "#") {
      const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return m;
  });
}

/** HTML (possibly entity-escaped, as Greenhouse sends it) to plain text. */
export function htmlToText(html: string): string {
  return decodeEntities(decodeEntities(html))
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|li|h\d|div)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

/** A short summary we write ourselves from the posting: first sentences, capped. */
export function summarize(text: string, max = 400): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return (end > max * 0.5 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, "") + "…").trim();
}

const ROLE_RULES: [Role, RegExp][] = [
  ["Security", /secur|cyber|soc analyst|penetration|infosec/i],
  ["Data & AI", /data|machine learning|\bml\b|\bai\b|analyst|scientist|llm|nlp|computer vision|analytics/i],
  ["Design", /design|ux|ui\b|researcher|illustrat|motion|creative/i],
  ["Product", /product manager|product owner|\bpm\b|program manager/i],
  ["Engineering", /engineer|developer|devops|sre|architect|programmer|qa\b|test|frontend|backend|full.?stack|mobile|ios|android|software/i],
  ["Marketing", /market|seo|content|growth|brand|copywrit|social media|communications/i],
  ["Sales", /sales|account exec|business development|\bsdr\b|\bbdr\b|account manager/i],
  ["Finance", /financ|accountant|accounting|controller|tax|audit/i],
  ["Operations", /operations|support|customer success|\bhr\b|people|recruit|talent|admin|office|logistics/i],
];

export function classifyRole(title: string, hint = ""): Role {
  for (const [role, re] of ROLE_RULES) if (re.test(title)) return role;
  for (const [role, re] of ROLE_RULES) if (re.test(hint)) return role;
  return "Other";
}

export function detectMode(...texts: (string | undefined | null | boolean)[]): WorkMode {
  const t = texts.filter((x) => typeof x === "string").join(" ").toLowerCase();
  if (/hybrid/.test(t)) return "Hybrid";
  if (/remote|anywhere|work from home|wfh/.test(t)) return "Remote";
  return "Onsite";
}

const SKILLS = [
  "Python", "JavaScript", "TypeScript", "React", "Next.js", "Node.js", "Go", "Java", "Kotlin", "Swift", "Rust", "C#", "C++", "PHP", "Ruby",
  "SQL", "PostgreSQL", "MySQL", "MongoDB", "Redis", "Kafka", "Spark", "Airflow", "dbt", "Snowflake",
  "AWS", "Azure", "GCP", "Kubernetes", "Docker", "Terraform", "CI/CD", "Linux",
  "PyTorch", "TensorFlow", "LLMs", "Machine learning", "Computer vision", "NLP",
  "Figma", "UX research", "Prototyping", "Design systems",
  "Power BI", "Tableau", "Analytics", "Copywriting", "Prompt engineering", "Cloud security", "Incident response", "SIEM", "Excel", "SEO", "Salesforce", "HubSpot", "Flutter", "React Native", "GraphQL", "Playwright",
];
const SKILL_RE = SKILLS.map((s) => [s, new RegExp(`(^|[^a-z0-9])${s.replace(/[.+#/]/g, (c) => "\\" + c).replace(/ /g, "[ -]?")}([^a-z0-9]|$)`, "i")] as const);

/** Pick known skills mentioned in the text (and the source's own tags), max 6. */
export function extractSkills(text: string, tags: string[] = []): string[] {
  const found = new Set<string>();
  const hay = text + " " + tags.join(" ");
  for (const [name, re] of SKILL_RE) {
    const hit = name === "Go" ? /\b(golang|go(?= developer| engineer|,| and| or|\/|\)))/i.test(hay) || /\bGo\b(?! to| through| beyond| further)/.test(hay) : re.test(hay);
    if (hit) found.add(name);
    if (found.size >= 6) break;
  }
  return [...found];
}

const REGIONS = /worldwide|anywhere|global|europe|emea|americas|north america|latam|apac|asia/i;

/** Split a free-form location like "Bengaluru, Karnataka, India" or "Remote - Europe". */
export function splitLocation(loc: string | undefined | null, mode: WorkMode): { city: string; country: string } {
  const raw = (loc || "").trim();
  if (!raw) return { city: mode === "Remote" ? "Remote" : "—", country: mode === "Remote" ? "Worldwide" : "—" };
  const cleaned = raw.replace(/\(?\b(remote|hybrid|on-?site)\b\)?/gi, "").replace(/^[\s,\-–|/]+|[\s,\-–|/]+$/g, "").trim();
  if (!cleaned) return { city: "Remote", country: "Worldwide" };
  if (REGIONS.test(cleaned) && !cleaned.includes(",")) return { city: mode === "Remote" ? "Remote" : cleaned, country: cleaned };
  // A lone known country ("India", "Remote - Canada") is a country, not a city.
  if (!cleaned.includes(",") && tidyCountry(cleaned) !== cleaned) return { city: mode === "Remote" ? "Remote" : tidyCountry(cleaned), country: tidyCountry(cleaned) };
  const parts = cleaned.split(/\s*[,|]\s*/).filter(Boolean);
  const last = parts.length > 1 ? parts[parts.length - 1] : parts[0];
  const country = placeCountry(last) || tidyCountry(last, parts.length > 1);
  const city = mode === "Remote" ? "Remote" : parts[0];
  return { city, country };
}
