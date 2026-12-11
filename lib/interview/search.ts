// Search for the interview guides and trending skills pages ("meta ads", "python developer interview questions", "customer support").
// Pure code, no database: the index is tiny (one entry per guide and per skill), so it runs in the browser as you type
// and on the server for /interview-questions/search. Typos within one or two letters still match.

/** Other names people search for, per guide slug. The title and slug are searched too, so only add real alternatives. */
export const ROLE_ALIASES: Record<string, string[]> = {
  "software-engineer": ["software developer", "sde", "programmer", "coding", "dsa"],
  "frontend-developer": ["front end", "web developer", "react developer", "javascript developer", "angular developer", "ui developer", "html css"],
  "backend-developer": ["back end", "api developer", "node developer", "nodejs developer", "server side"],
  "full-stack-developer": ["fullstack", "mern", "mean stack", "web developer"],
  "devops-engineer": ["sre", "site reliability", "ci cd", "kubernetes", "docker"],
  "cloud-engineer": ["aws", "azure", "gcp", "cloud architect", "cloud computing"],
  "mobile-developer": ["android developer", "ios developer", "flutter", "react native", "app developer", "kotlin", "swift"],
  "qa-engineer": ["software tester", "testing", "manual testing", "automation testing", "selenium", "sdet", "quality assurance"],
  "cybersecurity-analyst": ["security analyst", "soc analyst", "information security", "ethical hacking", "network security"],
  "java-developer": ["java", "spring boot", "core java"],
  "python-developer": ["python", "django", "flask", "python programmer"],
  "data-analyst": ["sql", "excel", "power bi", "tableau", "mis executive", "reporting analyst"],
  "data-scientist": ["statistics", "machine learning", "ai"],
  "machine-learning-engineer": ["ml engineer", "ai engineer", "deep learning", "llm", "genai", "generative ai", "nlp"],
  "data-engineer": ["etl", "spark", "big data", "airflow", "snowflake", "databricks"],
  "product-manager": ["product owner", "apm", "product management"],
  "project-manager": ["scrum master", "program manager", "pmp", "agile"],
  "ux-designer": ["ui designer", "ux ui", "product designer", "figma", "user experience"],
  "digital-marketing": ["digital marketer", "online marketing", "marketing executive", "performance marketing", "email marketing"],
  "seo-specialist": ["seo", "search engine optimization", "seo executive", "seo analyst"],
  "meta-ads": ["facebook ads", "instagram ads", "media buyer", "paid social", "fb ads"],
  "google-ads": ["ppc", "pay per click", "sem", "search ads", "adwords", "paid search", "performance max", "google adwords"],
  "social-media-manager": ["social media", "social media executive", "smm", "instagram", "community manager", "social media marketing"],
  "business-development-executive": ["bde", "bdm", "business development manager", "business development", "sales development", "sdr", "inside sales"],
  "it-support-engineer": ["help desk", "helpdesk", "desktop support", "technical support", "it support", "service desk", "system administrator", "l1 support"],
  "telesales-executive": ["telecaller", "tele caller", "telecalling", "telemarketing", "call center sales", "inside sales", "outbound calling"],
  "sales-executive": ["account executive", "sales representative", "field sales", "sales manager", "sales"],
  "customer-success-manager": ["csm", "client success", "account manager"],
  "customer-service-representative": ["customer support", "customer care", "call center", "call centre", "bpo", "voice process", "chat support", "csr", "customer service"],
  "business-analyst": ["ba", "requirements analyst", "functional consultant"],
  "financial-analyst": ["finance", "fp&a", "investment analyst", "equity research"],
  "accountant": ["accounts executive", "chartered accountant", "ca", "bookkeeper", "tally", "gst", "accounting"],
  "hr-recruiter": ["hr", "human resources", "talent acquisition", "recruiter", "hr executive", "hr generalist"],
  "operations-manager": ["operations", "operations executive", "ops manager"],
  "content-writer": ["copywriter", "content writing", "blog writer", "technical writer"],
  "graphic-designer": ["graphic design", "photoshop", "illustrator", "visual designer", "canva"],
  "supply-chain-analyst": ["logistics", "supply chain", "procurement", "warehouse", "inventory"],
  "teacher": ["tutor", "lecturer", "faculty", "school teacher", "educator"],
  "nurse": ["nursing", "staff nurse", "registered nurse", "rn"],
  "mechanical-engineer": ["mechanical", "design engineer", "production engineer", "autocad", "solidworks"],
  "react-developer": ["react", "reactjs", "react js", "next js", "nextjs", "redux"],
  "dotnet-developer": ["dotnet", "dot net", "csharp", "c sharp", "asp net", "asp dotnet", "asp net core", "net core", "dotnet core"],
  "sap-consultant": ["sap", "sap fico", "sap mm", "sap sd", "sap abap", "s4 hana", "s 4hana", "erp consultant"],
  "electrical-engineer": ["electrical", "electrical maintenance", "power engineer", "electrician", "eee"],
  "relationship-manager": ["rm", "bank", "banking", "personal banker", "wealth manager", "branch banking", "bank po", "credit card sales"],
  "medical-coder": ["medical coding", "cpc", "icd 10", "medical billing", "rcm", "ar caller"],
  "pharmacist": ["pharmacy", "chemist", "clinical pharmacist", "b pharm", "d pharm"],
  "store-manager": ["retail", "retail manager", "shop manager", "store", "floor manager", "sales associate", "retail sales"],
  "civil-engineer": ["civil", "site engineer", "structural engineer", "construction"],
  "administrative-assistant": ["admin", "office assistant", "receptionist", "executive assistant", "data entry", "back office"],
};

/** Words that say nothing about the role: "python developer interview questions for freshers" is just "python developer". */
const FILLER = new Set(
  "interview interviews question questions answer answers and for the of a an in to with on top best common most asked ask job jobs role roles position freshers fresher experienced experience beginners beginner level senior junior entry 2024 2025 2026 2027 pdf tips guide preparation prep prepare how what is are".split(" "),
);

/** Job-title words that help ranking but are not required: "customer care executive" still finds the customer service guide. */
const SOFT = new Set("executive specialist associate officer representative manager lead head staff consultant professional".split(" "));

export const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/c\+\+/g, "cpp")
    .replace(/c#/g, "csharp")
    .replace(/\.net\b/g, " dotnet")
    .replace(/[^a-z0-9&]+/g, " ")
    .trim();

/** The words of a search that carry meaning. */
export const searchWords = (q: string) => normalize(q).split(" ").filter((w) => w && !FILLER.has(w));

/** One thing the box can find: an interview guide or a trending skill page. */
export interface SearchDoc {
  kind: "guide" | "skill";
  title: string;
  href: string;
  /** Small text under the title, e.g. "16 questions with answers" or "Marketing skill". */
  sub: string;
  /** Names that count as a full match: the title, aliases. */
  names: string[];
  /** Words that count less: the skills a guide covers. */
  related?: string[];
}

export interface SearchHit {
  doc: SearchDoc;
  score: number;
  /** Every meaningful word of the search matched this entry. */
  full: boolean;
}

/** Levenshtein distance, stopping early once it is past max. */
function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** How well one search word matches one word of an entry: 0 = no match. */
function wordScore(q: string, w: string): number {
  if (q === w) return 10;
  if (q.length >= 2 && w.startsWith(q)) return q.length >= 3 ? 8 : 3;
  if (q.length >= 4 && w.length >= 4) {
    const d = editDistance(q, w, q.length >= 7 ? 2 : 1);
    if (d <= (q.length >= 7 ? 2 : 1)) return 6;
  }
  // "developer" vs "dev", "engineer" vs "eng": a long word that starts with a short typed one is handled above;
  // plural or "-ing" forms of the same word, e.g. "testers" vs "tester".
  if (q.length >= 5 && w.length >= 5 && (q.startsWith(w) || w.startsWith(q))) return 6;
  return 0;
}

const wordsOf = (names: string[]) => names.flatMap((n) => normalize(n).split(" ").filter(Boolean));

/** Score every entry against the search, best first. Entries that match no word are left out. */
export function searchGuides(index: SearchDoc[], q: string, limit = 8): SearchHit[] {
  const words = searchWords(q);
  if (!words.length) return [];
  const phrase = words.join(" ");
  const hits: SearchHit[] = [];
  for (const doc of index) {
    const main = wordsOf(doc.names);
    const rel = wordsOf(doc.related ?? []);
    let score = 0;
    let matched = 0;
    let missedHard = false;
    for (const w of words) {
      const m = Math.max(0, ...main.map((x) => wordScore(w, x)));
      const r = Math.max(0, ...rel.map((x) => wordScore(w, x))) / 2;
      const best = Math.max(m, r);
      if (best > 0) matched++;
      else if (!SOFT.has(w)) missedHard = true;
      score += best;
    }
    if (!matched) continue;
    // The whole search is one of the entry's names, or starts one: strongest signal.
    const names = doc.names.map(normalize);
    if (names.includes(phrase)) score += 40;
    else if (names.some((n) => n.startsWith(phrase) || (` ${n} `).includes(` ${phrase} `))) score += 20;
    if (doc.kind === "guide") score += 1;
    const full = !missedHard;
    // Normalise by length so "python" beats "python developer jobs in pune" on equal footing, then reward full matches.
    hits.push({ doc, score: score / words.length + (full ? 15 : 0), full });
  }
  return hits.sort((a, b) => b.score - a.score || a.doc.title.localeCompare(b.doc.title)).slice(0, limit);
}

/** Matches worth showing as answers; when there are none, the caller shows the closest ones as suggestions. */
export const goodHits = (hits: SearchHit[]) => hits.filter((h) => h.full && h.score >= 20);
