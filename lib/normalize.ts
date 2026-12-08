import type { Role, WorkMode } from "./types";
import { resolvePlace } from "./places";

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

// Skill names and the words that count as a mention. Covers tech, data, design, marketing, sales and business roles.
export const SKILL_TERMS: [string, string[]][] = [
  ["Python", ["python"]], ["JavaScript", ["javascript"]], ["TypeScript", ["typescript"]], ["React", ["react", "react.js", "reactjs"]], ["Next.js", ["next.js", "nextjs"]],
  ["Node.js", ["node.js", "nodejs"]], ["Vue", ["vue", "vue.js"]], ["Angular", ["angular"]], ["Go", []], ["Java", ["java"]], ["Kotlin", ["kotlin"]], ["Swift", []],
  ["Rust", ["rust"]], ["C#", ["c#"]], [".NET", [".net", "dotnet"]], ["C++", ["c++"]], ["PHP", ["php"]], ["Ruby", ["ruby", "rails"]], ["Django", ["django"]],
  ["Spring", ["spring boot"]], ["GraphQL", ["graphql"]], ["REST APIs", ["rest api", "restful", "rest apis"]], ["Microservices", ["microservices"]],
  ["Flutter", ["flutter"]], ["React Native", ["react native"]],
  ["SQL", ["sql"]], ["PostgreSQL", ["postgresql", "postgres"]], ["MySQL", ["mysql"]], ["MongoDB", ["mongodb"]], ["Redis", ["redis"]], ["Kafka", ["kafka"]],
  ["Spark", ["spark", "pyspark"]], ["Airflow", ["airflow"]], ["dbt", ["dbt"]], ["Snowflake", ["snowflake"]], ["Databricks", ["databricks"]], ["Data engineering", ["data engineering", "etl", "data pipelines"]],
  ["AWS", ["aws", "amazon web services"]], ["Azure", ["azure"]], ["GCP", ["gcp", "google cloud"]], ["Kubernetes", ["kubernetes", "k8s"]], ["Docker", ["docker"]],
  ["Terraform", ["terraform"]], ["CI/CD", ["ci/cd", "continuous integration"]], ["Linux", ["linux"]], ["DevOps", ["devops"]], ["SRE", ["sre", "site reliability"]],
  ["Machine learning", ["machine learning", "ml models"]], ["LLMs", ["llm", "llms", "large language model", "large language models", "generative ai", "genai", "gen ai"]],
  ["Prompt engineering", ["prompt engineering"]], ["PyTorch", ["pytorch"]], ["TensorFlow", ["tensorflow"]], ["Computer vision", ["computer vision"]], ["NLP", ["nlp", "natural language processing"]],
  ["MLOps", ["mlops"]], ["Statistics", ["statistics", "statistical"]], ["Data analysis", ["data analysis", "data analytics"]], ["R", []],
  ["Excel", ["ms excel", "microsoft excel", "advanced excel", "excel skills", "excel spreadsheets", "spreadsheets"]], ["Power BI", ["power bi"]], ["Tableau", ["tableau"]], ["Looker", ["looker"]], ["Analytics", ["analytics"]],
  ["Figma", ["figma"]], ["UX research", ["ux research", "user research", "usability testing"]], ["UI design", ["ui design", "interaction design", "visual design"]],
  ["Prototyping", ["prototyping"]], ["Design systems", ["design system", "design systems"]], ["Adobe Creative Suite", ["photoshop", "illustrator", "adobe creative", "indesign"]],
  ["Video editing", ["video editing", "premiere pro", "after effects"]],
  ["SEO", ["seo", "search engine optimization", "search engine optimisation"]], ["SEM / Google Ads", ["google ads", "ppc", "paid search", "adwords"]],
  ["Paid social", ["meta ads", "facebook ads", "paid social", "linkedin ads", "tiktok ads"]], ["Social media", ["social media"]], ["Content marketing", ["content marketing", "content strategy"]],
  ["Copywriting", ["copywriting", "copywriter"]], ["Email marketing", ["email marketing", "lifecycle marketing", "crm marketing"]], ["Marketing automation", ["marketing automation", "marketo", "braze", "klaviyo"]],
  ["Google Analytics", ["google analytics", "ga4"]], ["Growth marketing", ["growth marketing", "performance marketing"]], ["Brand marketing", ["brand marketing", "brand strategy"]],
  ["Salesforce", ["salesforce"]], ["HubSpot", ["hubspot"]], ["CRM", ["crm"]], ["B2B sales", ["b2b sales", "saas sales", "enterprise sales"]], ["Account management", ["account management", "account manager"]],
  ["Business development", ["business development", "lead generation"]], ["Customer success", ["customer success"]], ["Negotiation", ["negotiation"]],
  ["Project management", ["project management", "pmp"]], ["Product management", ["product management", "product roadmap"]], ["Agile", ["agile", "scrum", "kanban"]], ["Jira", ["jira"]],
  ["Financial modeling", ["financial modeling", "financial modelling", "fp&a"]], ["Accounting", ["accounting", "gaap", "ifrs", "bookkeeping"]], ["SAP", ["sap"]],
  ["Cybersecurity", ["cybersecurity", "cyber security", "information security", "infosec"]], ["Cloud security", ["cloud security"]], ["Incident response", ["incident response"]],
  ["SIEM", ["siem", "splunk"]], ["Penetration testing", ["penetration testing", "pentest", "pen testing"]], ["Networking", ["networking", "tcp/ip", "ccna"]],
  ["Test automation", ["test automation", "selenium", "cypress", "playwright"]],
];
const esc = (t: string) => t.replace(/[.+#/&()]/g, (c) => "\\" + c).replace(/ /g, "[ -]?");
const SKILL_RE = SKILL_TERMS.filter(([, terms]) => terms.length).map(([name, terms]) => [name, new RegExp(`(^|[^a-z0-9])(${terms.map(esc).join("|")})([^a-z0-9]|$)`, "i")] as const);
const MAX_SKILLS = 8;

/** Pick known skills mentioned in the text (and the source's own tags), at most 8. */
export function extractSkills(text: string, tags: string[] | null = []): string[] {
  const found = new Set<string>();
  const hay = text + " " + (tags ?? []).join(" ");
  // "Go" and "R" are ordinary words, so they need context.
  if (/\b(golang|go(?= developer| engineer|,| and| or|\/|\)))/i.test(hay) || /\bGo\b(?![- ]to\b| through| beyond| further| live| ahead| above|-[Ll]ive)/.test(hay)) found.add("Go");
  if (/(^|[\s,(\/])R(?=[\s,)\/]|$)(?! &)/.test(hay) && /\b(statistic|data|analytics|python|sql)/i.test(hay)) found.add("R");
  // "sem" is Portuguese for "without" and SEM is also a microscope: only upper-case SEM next to marketing words.
  if (/\bSEM\b/.test(hay) && /\b(marketing|ppc|paid|campaigns?|ads|adwords|search engine)\b/i.test(hay)) found.add("SEM / Google Ads");
  if (/\bSwift(UI)?\b/.test(hay) && /\b(ios|xcode|apple|swiftui)\b/i.test(hay)) found.add("Swift");
  for (const [name, re] of SKILL_RE) {
    if (found.size >= MAX_SKILLS) break;
    if (re.test(hay)) found.add(name);
  }
  return [...found].slice(0, MAX_SKILLS);
}

// Skills that are ordinary words; a stored tag alone isn't proof, the text must show them.
const AMBIGUOUS = new Set(["Go", "R", "Swift"]);

/** Re-read a saved job's skills with the current skill list, keeping its earlier tags except the ambiguous ones. */
export function refreshSkills(j: { title: string; summary?: string; skills: string[] }): string[] {
  const text = `${j.title} ${j.summary ?? ""}`;
  // Older crawls tagged "SEM / Google Ads" from the Portuguese word "sem": drop it where nothing in the job is marketing.
  const notMarketing = !/market|advertis|\bads?\b|ppc|paid|\bmedia\b|growth|campaign|brand|commerce|\bseo\b|search engine/i.test(text) && !/\bSEM\b/.test(text);
  return extractSkills(text, j.skills.filter((s) => !AMBIGUOUS.has(s) && !(s === "SEM / Google Ads" && notMarketing)));
}

/** Split a free-form location like "Bengaluru, Karnataka, India" or "Remote - Europe" into city, state and country. */
export function splitLocation(loc: string | undefined | null, mode: WorkMode): { city: string; country: string; region?: string } {
  return resolvePlace(loc || "", mode);
}
