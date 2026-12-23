// Trending skills: which skills open jobs ask for, how that changes month to month, and where to learn them.
// Counts come from data/skill-stats.json, which the daily jobs update writes (see scripts/ingest.ts).
import { SKILL_TERMS } from "./normalize";

export type Field = "Software" | "Data & AI" | "Cloud & DevOps" | "Design" | "Marketing" | "Sales" | "Business" | "Security";

export interface LearnLink {
  name: string;
  url: string;
  cost: string;
}
export interface SkillInfo {
  name: string;
  field: Field;
  blurb: string;
  learn: LearnLink[];
}

/** Who asks for a skill this month: top roles, companies, countries, other skills asked for alongside it, and pay. */
export interface SkillDetail {
  roles: [string, number][];
  companies: [string, number][];
  countries: [string, number][];
  paired: [string, number][];
  /** How many open jobs these details were counted from */
  n: number;
  remote: number;
  /** Median of the yearly US-dollar pay ranges listed with it, and how many jobs that came from */
  payUsd?: { median: number; jobs: number };
}

/** Monthly counts written by the weekly update: month "YYYY-MM" → open jobs and how many mention each skill. */
export interface SkillStats {
  updatedAt: string | null;
  months: Record<string, { jobs: number; skills: Record<string, number>; info?: Record<string, SkillDetail> }>;
}

type L = [string, string, string];
const FREE = "Free";
const CATALOG: Record<string, [Field, string, L[]]> = {
  Python: ["Software", "The default language for data, AI and automation.", [["freeCodeCamp", "https://www.freecodecamp.org/learn/scientific-computing-with-python/", FREE], ["Kaggle Learn", "https://www.kaggle.com/learn/python", FREE], ["Python tutorial", "https://docs.python.org/3/tutorial/", FREE]]],
  JavaScript: ["Software", "The language of the web, front end and back end.", [["javascript.info", "https://javascript.info/", FREE], ["freeCodeCamp", "https://www.freecodecamp.org/learn/javascript-algorithms-and-data-structures-v8/", FREE], ["MDN guide", "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide", FREE]]],
  TypeScript: ["Software", "JavaScript with types; standard for larger front-end and Node projects.", [["TypeScript handbook", "https://www.typescriptlang.org/docs/handbook/intro.html", FREE], ["Total TypeScript beginners", "https://www.totaltypescript.com/tutorials", FREE]]],
  React: ["Software", "The most requested front-end library.", [["react.dev", "https://react.dev/learn", FREE], ["The Odin Project", "https://www.theodinproject.com/paths/full-stack-javascript", FREE]]],
  "Next.js": ["Software", "React framework for production sites and apps.", [["Next.js Learn", "https://nextjs.org/learn", FREE]]],
  "Node.js": ["Software", "JavaScript on the server.", [["Node.js learn", "https://nodejs.org/en/learn", FREE], ["The Odin Project", "https://www.theodinproject.com/paths/full-stack-javascript/courses/nodejs", FREE]]],
  Java: ["Software", "Enterprise back ends, Android and big systems.", [["MOOC.fi Java", "https://java-programming.mooc.fi/", FREE], ["Dev.java", "https://dev.java/learn/", FREE]]],
  Go: ["Software", "Fast, simple back-end and infrastructure language.", [["A Tour of Go", "https://go.dev/tour/", FREE], ["Go by Example", "https://gobyexample.com/", FREE]]],
  "C#": ["Software", "Microsoft's main language for apps, games and back ends.", [["Microsoft Learn C#", "https://learn.microsoft.com/dotnet/csharp/", FREE]]],
  ".NET": ["Software", "Microsoft's platform for web and enterprise apps.", [["Microsoft Learn .NET", "https://learn.microsoft.com/training/dotnet/", FREE]]],
  SQL: ["Data & AI", "Asking questions of data. Wanted in analyst, engineering and product roles.", [["SQLBolt", "https://sqlbolt.com/", FREE], ["Mode SQL tutorial", "https://mode.com/sql-tutorial/", FREE], ["Kaggle Learn SQL", "https://www.kaggle.com/learn/intro-to-sql", FREE]]],
  "Machine learning": ["Data & AI", "Building models that learn from data.", [["Google ML Crash Course", "https://developers.google.com/machine-learning/crash-course", FREE], ["fast.ai", "https://course.fast.ai/", FREE], ["Andrew Ng ML Specialization", "https://www.coursera.org/specializations/machine-learning-introduction", "Free to audit"]]],
  LLMs: ["Data & AI", "Building with large language models: prompting, retrieval, evaluation and fine-tuning.", [["Hugging Face LLM Course", "https://huggingface.co/learn/llm-course", FREE], ["DeepLearning.AI short courses", "https://www.deeplearning.ai/short-courses/", FREE]]],
  "Prompt engineering": ["Data & AI", "Getting reliable results from AI models.", [["Anthropic prompt engineering guide", "https://docs.anthropic.com/en/docs/build-with-claude/prompt-engineering/overview", FREE], ["Learn Prompting", "https://learnprompting.org/", FREE]]],
  "Data analysis": ["Data & AI", "Turning raw data into answers.", [["Google Data Analytics certificate", "https://www.coursera.org/professional-certificates/google-data-analytics", "Free to audit"], ["Kaggle Learn Pandas", "https://www.kaggle.com/learn/pandas", FREE]]],
  Statistics: ["Data & AI", "The maths behind experiments and analysis.", [["Khan Academy statistics", "https://www.khanacademy.org/math/statistics-probability", FREE], ["Seeing Theory", "https://seeing-theory.brown.edu/", FREE]]],
  Excel: ["Business", "Still the most used tool in business roles.", [["Microsoft Excel training", "https://support.microsoft.com/excel", FREE], ["Excel Easy", "https://www.excel-easy.com/", FREE]]],
  "Power BI": ["Data & AI", "Microsoft's dashboard tool.", [["Microsoft Learn Power BI", "https://learn.microsoft.com/training/powerplatform/power-bi", FREE]]],
  Tableau: ["Data & AI", "Popular tool for dashboards and visual analysis.", [["Tableau free training", "https://www.tableau.com/learn/training", FREE]]],
  "Data engineering": ["Data & AI", "Building the pipelines that move and clean data.", [["DataTalksClub DE Zoomcamp", "https://github.com/DataTalksClub/data-engineering-zoomcamp", FREE]]],
  AWS: ["Cloud & DevOps", "The biggest cloud platform.", [["AWS Skill Builder", "https://skillbuilder.aws/", "Free tier"], ["AWS Cloud Practitioner Essentials", "https://aws.amazon.com/training/digital/aws-cloud-practitioner-essentials/", FREE]]],
  Azure: ["Cloud & DevOps", "Microsoft's cloud, common in enterprises.", [["Microsoft Learn Azure", "https://learn.microsoft.com/training/azure/", FREE]]],
  GCP: ["Cloud & DevOps", "Google's cloud, strong in data and AI.", [["Google Cloud Skills Boost", "https://www.cloudskillsboost.google/", "Free tier"]]],
  Kubernetes: ["Cloud & DevOps", "Running containers in production.", [["Kubernetes tutorials", "https://kubernetes.io/docs/tutorials/", FREE], ["roadmap.sh DevOps", "https://roadmap.sh/devops", FREE]]],
  Docker: ["Cloud & DevOps", "Packaging apps into containers.", [["Docker getting started", "https://docs.docker.com/get-started/", FREE]]],
  Terraform: ["Cloud & DevOps", "Infrastructure as code.", [["HashiCorp tutorials", "https://developer.hashicorp.com/terraform/tutorials", FREE]]],
  DevOps: ["Cloud & DevOps", "Shipping and running software reliably.", [["roadmap.sh DevOps", "https://roadmap.sh/devops", FREE]]],
  Linux: ["Cloud & DevOps", "The OS behind most servers.", [["Linux Journey", "https://linuxjourney.com/", FREE], ["Linux Foundation intro", "https://training.linuxfoundation.org/training/introduction-to-linux/", FREE]]],
  Figma: ["Design", "The standard tool for interface design.", [["Figma Learn", "https://help.figma.com/hc/en-us/categories/360002051613", FREE]]],
  "UX research": ["Design", "Learning what users need and testing designs with them.", [["Google UX Design certificate", "https://www.coursera.org/professional-certificates/google-ux-design", "Free to audit"], ["NN/g articles", "https://www.nngroup.com/articles/", FREE]]],
  "UI design": ["Design", "Visual and interaction design for apps and sites.", [["Refactoring UI tips", "https://www.refactoringui.com/", "Free tips"], ["Google UX Design certificate", "https://www.coursera.org/professional-certificates/google-ux-design", "Free to audit"]]],
  "Adobe Creative Suite": ["Design", "Photoshop, Illustrator and friends.", [["Adobe tutorials", "https://helpx.adobe.com/learn.html", FREE]]],
  "Video editing": ["Design", "Editing for social, ads and brand content.", [["DaVinci Resolve training", "https://www.blackmagicdesign.com/products/davinciresolve/training", FREE]]],
  SEO: ["Marketing", "Getting found on search engines.", [["Google Search Central", "https://developers.google.com/search/docs/fundamentals/seo-starter-guide", FREE], ["Semrush Academy", "https://www.semrush.com/academy/", FREE], ["HubSpot SEO course", "https://academy.hubspot.com/courses/seo-training", FREE]]],
  "SEM / Google Ads": ["Marketing", "Paid search advertising.", [["Google Skillshop", "https://skillshop.withgoogle.com/", FREE]]],
  "Paid social": ["Marketing", "Ads on Meta, LinkedIn and TikTok.", [["Meta Blueprint", "https://www.facebook.com/business/learn", FREE], ["LinkedIn Marketing Labs", "https://business.linkedin.com/marketing-solutions/marketing-labs", FREE]]],
  "Social media": ["Marketing", "Growing and managing brand social channels.", [["HubSpot social media course", "https://academy.hubspot.com/courses/social-media", FREE], ["Hootsuite Academy", "https://education.hootsuite.com/", "Free tier"]]],
  "Content marketing": ["Marketing", "Planning and writing content that brings customers.", [["HubSpot content marketing", "https://academy.hubspot.com/courses/content-marketing", FREE], ["Semrush Academy", "https://www.semrush.com/academy/", FREE]]],
  Copywriting: ["Marketing", "Words that sell: ads, pages and emails.", [["Copyhackers blog", "https://copyhackers.com/blog/", FREE], ["HubSpot Academy", "https://academy.hubspot.com/", FREE]]],
  "Email marketing": ["Marketing", "Newsletters, lifecycle and retention emails.", [["HubSpot email marketing", "https://academy.hubspot.com/courses/email-marketing", FREE], ["Mailchimp guides", "https://mailchimp.com/resources/", FREE]]],
  "Google Analytics": ["Marketing", "Measuring traffic and conversions.", [["Google Analytics Academy (Skillshop)", "https://skillshop.withgoogle.com/", FREE]]],
  Analytics: ["Data & AI", "Turning numbers into decisions: dashboards, metrics and reporting.", [["Google Data Analytics (Coursera)", "https://www.coursera.org/professional-certificates/google-data-analytics", "Free to audit"], ["Kaggle Learn", "https://www.kaggle.com/learn/data-visualization", FREE]]],
  "Growth marketing": ["Marketing", "Experiments across channels to grow users and revenue.", [["Reforge free articles", "https://www.reforge.com/blog", FREE], ["Google Digital Marketing certificate", "https://www.coursera.org/professional-certificates/google-digital-marketing-ecommerce", "Free to audit"]]],
  Salesforce: ["Sales", "The most used CRM in sales teams.", [["Trailhead", "https://trailhead.salesforce.com/", FREE]]],
  HubSpot: ["Sales", "CRM and marketing platform popular with smaller companies.", [["HubSpot Academy", "https://academy.hubspot.com/", FREE]]],
  CRM: ["Sales", "Managing customer pipelines and relationships.", [["Trailhead", "https://trailhead.salesforce.com/", FREE], ["HubSpot CRM course", "https://academy.hubspot.com/courses/hubspot-crm", FREE]]],
  "B2B sales": ["Sales", "Selling to businesses, from prospecting to close.", [["HubSpot inbound sales", "https://academy.hubspot.com/courses/inbound-sales", FREE], ["LinkedIn Sales Navigator learning", "https://business.linkedin.com/sales-solutions/resources", FREE]]],
  "Customer success": ["Sales", "Keeping customers happy and growing accounts.", [["Gainsight resources", "https://www.gainsight.com/resources/", FREE]]],
  "Project management": ["Business", "Planning work and delivering on time.", [["Google Project Management certificate", "https://www.coursera.org/professional-certificates/google-project-management", "Free to audit"], ["PMI free resources", "https://www.pmi.org/learning/library", FREE]]],
  "Product management": ["Business", "Deciding what to build and why.", [["Product School resources", "https://productschool.com/resources", FREE], ["Lenny's newsletter (free posts)", "https://www.lennysnewsletter.com/", "Free posts"]]],
  Agile: ["Business", "Scrum and Kanban ways of working.", [["Scrum Guide", "https://scrumguides.org/", FREE], ["Atlassian Agile Coach", "https://www.atlassian.com/agile", FREE]]],
  "Financial modeling": ["Business", "Forecasts and valuations in spreadsheets.", [["CFI free courses", "https://corporatefinanceinstitute.com/collections/free-courses/", FREE]]],
  Accounting: ["Business", "Bookkeeping, reporting and standards.", [["Khan Academy accounting", "https://www.khanacademy.org/economics-finance-domain/core-finance/accounting-and-financial-stateme", FREE], ["AccountingCoach", "https://www.accountingcoach.com/", FREE]]],
  SAP: ["Business", "ERP software used by large companies.", [["SAP Learning", "https://learning.sap.com/", FREE]]],
  Cybersecurity: ["Security", "Protecting systems and responding to threats.", [["TryHackMe", "https://tryhackme.com/", "Free tier"], ["Google Cybersecurity certificate", "https://www.coursera.org/professional-certificates/google-cybersecurity", "Free to audit"]]],
  "Penetration testing": ["Security", "Finding security holes before attackers do.", [["PortSwigger Web Security Academy", "https://portswigger.net/web-security", FREE], ["Hack The Box Academy", "https://academy.hackthebox.com/", "Free tier"]]],
  SIEM: ["Security", "Monitoring security events (Splunk and similar).", [["Splunk free training", "https://www.splunk.com/en_us/training/free-courses/overview.html", FREE]]],
  "Test automation": ["Software", "Automated testing with Playwright, Cypress or Selenium.", [["Playwright docs", "https://playwright.dev/docs/intro", FREE], ["Test Automation University", "https://testautomationu.applitools.com/", FREE]]],
};

const FIELD_BY_TERM: Record<string, Field> = {
  Vue: "Software", Angular: "Software", Kotlin: "Software", Swift: "Software", Rust: "Software", "C++": "Software", PHP: "Software", Ruby: "Software", Django: "Software", Spring: "Software",
  GraphQL: "Software", "REST APIs": "Software", Microservices: "Software", Flutter: "Software", "React Native": "Software",
  PostgreSQL: "Data & AI", MySQL: "Data & AI", MongoDB: "Data & AI", Redis: "Data & AI", Kafka: "Data & AI", Spark: "Data & AI", Airflow: "Data & AI", dbt: "Data & AI", Snowflake: "Data & AI",
  Databricks: "Data & AI", PyTorch: "Data & AI", TensorFlow: "Data & AI", "Computer vision": "Data & AI", NLP: "Data & AI", MLOps: "Data & AI", R: "Data & AI", Looker: "Data & AI", Analytics: "Data & AI",
  "CI/CD": "Cloud & DevOps", SRE: "Cloud & DevOps", Prototyping: "Design", "Design systems": "Design", "Marketing automation": "Marketing", "Brand marketing": "Marketing",
  "Account management": "Sales", "Business development": "Sales", Negotiation: "Sales", Jira: "Business", "Cloud security": "Security", "Incident response": "Security", Networking: "Security",
};

/** Free search links on well-known learning sites, for skills without a hand-picked list. */
function searchLinks(name: string): LearnLink[] {
  const q = encodeURIComponent(name.replace(/ \/ .*/, ""));
  return [
    { name: "Coursera", url: `https://www.coursera.org/search?query=${q}&productDifficultyLevel=Beginner`, cost: "Free to audit" },
    { name: "freeCodeCamp", url: `https://www.freecodecamp.org/news/search/?query=${q}`, cost: FREE },
    { name: "YouTube tutorials", url: `https://www.youtube.com/results?search_query=${q}+full+course`, cost: FREE },
  ];
}

export function skillInfo(name: string): SkillInfo {
  const c = CATALOG[name];
  if (c) return { name, field: c[0], blurb: c[1], learn: c[2].map(([n, url, cost]) => ({ name: n, url, cost })) };
  return { name, field: FIELD_BY_TERM[name] ?? "Software", blurb: `Asked for in ${FIELD_BY_TERM[name] === "Marketing" ? "marketing" : "many"} job openings.`, learn: searchLinks(name) };
}

export const ALL_SKILLS = SKILL_TERMS.map(([n]) => n);

type StatJob = { skills: string[]; expiredAt?: string; role?: string; company?: string; country?: string; mode?: string; pay?: string | null };

/** Midpoint of a yearly US-dollar range like "$120,000 – $150,000" or "USD 90k-110k"; null for other currencies or hourly pay. */
export function usdYearly(pay: string | null | undefined): number | null {
  if (!pay || !/(^|[^A-Za-z])(\$|USD)/.test(pay) || /(CA|AU|A|C|NZ|S|HK|MX|R)\$|CAD|AUD|SGD|hour|hr\b|month/i.test(pay)) return null;
  const nums = [...pay.matchAll(/(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s?([kK])?/g)].map((m) => parseFloat(m[1].replace(/,/g, "")) * (m[2] ? 1000 : 1)).filter((n) => n >= 15000 && n <= 1500000);
  if (!nums.length) return null;
  return Math.round(nums.slice(0, 2).reduce((x, y) => x + y, 0) / Math.min(2, nums.length));
}

const topN = (m: Map<string, number>, n: number): [string, number][] => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n);
const bump = (m: Map<string, number>, k: string | undefined) => {
  if (k && k !== "—") m.set(k, (m.get(k) ?? 0) + 1);
};

/** Count skills across open jobs into this month's bucket, with who hires for each; keep the last 13 months. */
export function recordSkillStats(prev: SkillStats | null, jobs: StatJob[], now: string): SkillStats {
  const open = jobs.filter((j) => !j.expiredAt);
  const skills: Record<string, number> = {};
  const acc = new Map<string, { roles: Map<string, number>; companies: Map<string, number>; countries: Map<string, number>; paired: Map<string, number>; remote: number; pay: number[] }>();
  for (const j of open) {
    const usd = usdYearly(j.pay);
    for (const s of j.skills) {
      skills[s] = (skills[s] ?? 0) + 1;
      let a = acc.get(s);
      if (!a) acc.set(s, (a = { roles: new Map(), companies: new Map(), countries: new Map(), paired: new Map(), remote: 0, pay: [] }));
      bump(a.roles, j.role);
      bump(a.companies, j.company);
      bump(a.countries, j.mode === "Remote" && (j.country === "Worldwide" || !j.country) ? "Remote (anywhere)" : j.country);
      for (const o of j.skills) if (o !== s) bump(a.paired, o);
      if (j.mode === "Remote") a.remote++;
      if (usd) a.pay.push(usd);
    }
  }
  const info: Record<string, SkillDetail> = {};
  for (const [s, a] of acc) {
    const pay = a.pay.sort((x, y) => x - y);
    info[s] = {
      roles: topN(a.roles, 4), companies: topN(a.companies, 8), countries: topN(a.countries, 6), paired: topN(a.paired, 6), n: skills[s], remote: a.remote,
      ...(pay.length >= 5 ? { payUsd: { median: Math.round(pay[Math.floor(pay.length / 2)] / 1000) * 1000, jobs: pay.length } } : {}),
    };
  }
  return addSkillMonth(prev, { jobs: open.length, skills, info }, now);
}

/** Put one month's counts (from recordSkillStats, or counted by the database) into the stats; keep the last 13 months. */
export function addSkillMonth(prev: SkillStats | null, bucket: SkillStats["months"][string], now: string): SkillStats {
  const months = { ...(prev?.months ?? {}), [now.slice(0, 7)]: bucket };
  const keep = Object.keys(months).sort().slice(-13);
  return { updatedAt: now, months: Object.fromEntries(keep.map((m) => [m, months[m]])) };
}

/** Everything the skill page needs: this month's numbers, rank, history and who hires. */
export function skillReport(stats: SkillStats, name: string) {
  const t = trends(stats);
  const idx = t.rows.findIndex((r) => r.name === name);
  if (idx < 0 || !t.month) return null;
  const history = Object.keys(stats.months).sort().filter((m) => comparable(stats.months[m], stats.months[t.month!])).map((m) => {
    const b = stats.months[m];
    return { month: m, jobs: b.skills[name] ?? 0, share: b.jobs ? (100 * (b.skills[name] ?? 0)) / b.jobs : 0 };
  });
  return { ...t.rows[idx], rank: idx + 1, of: t.rows.length, month: t.month, previous: t.previous, total: t.total, history, detail: stats.months[t.month].info?.[name] ?? null };
}

export const skillSlug = (name: string) => name.toLowerCase().replace(/\+/g, "plus").replace(/#/g, "sharp").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export interface TrendRow extends SkillInfo {
  jobs: number;
  /** Share of open jobs that mention it, 0–100 */
  share: number;
  /** Change in share versus last month, in percent; null when there's no earlier month */
  growth: number | null;
}

const MIN_COMPARE = 20;

/** Two months compare fairly only when both counted a similar number of jobs; the first months of the site counted far fewer. */
export const comparable = (a: { jobs: number }, b: { jobs: number }) => Math.min(a.jobs, b.jobs) * 2 >= Math.max(a.jobs, b.jobs);

/** Rank skills for the page: this month's demand and growth against the previous month. */
export function trends(stats: SkillStats): { month: string | null; previous: string | null; total: number; rows: TrendRow[] } {
  const keys = Object.keys(stats.months).sort();
  const month = keys.at(-1) ?? null;
  const before = keys.at(-2);
  const previous = month && before && comparable(stats.months[month], stats.months[before]) ? before : null;
  if (!month) return { month: null, previous: null, total: 0, rows: [] };
  const cur = stats.months[month];
  const prev = previous ? stats.months[previous] : null;
  const rows = Object.entries(cur.skills)
    .map(([name, jobs]) => {
      const share = cur.jobs ? (100 * jobs) / cur.jobs : 0;
      const before = prev && prev.jobs ? (100 * (prev.skills[name] ?? 0)) / prev.jobs : null;
      // Too few jobs last month to compare fairly: call it new rather than show a huge percentage.
      const growth = before === null || (prev!.skills[name] ?? 0) < MIN_COMPARE ? null : Math.round(((share - before) / before) * 100);
      return { ...skillInfo(name), jobs, share, growth };
    })
    .sort((a, b) => b.jobs - a.jobs);
  return { month, previous, total: cur.jobs, rows };
}
