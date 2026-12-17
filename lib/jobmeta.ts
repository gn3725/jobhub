// Search title and description for a single job page, built only from the job itself:
// its title, company, place, work mode, type, pay, skills and description.
// They never name the site or board the job was found on.
import type { Job } from "./types";
import { snippet } from "./meta";

/** Job boards, career-site platforms and feeds a job can come from. Their names never go in a title or description. */
const SOURCE_WORDS = [
  "linkedin", "glassdoor", "naukri", "ziprecruiter", "greenhouse", "workday", "myworkdayjobs",
  "smartrecruiters", "ashby", "ashbyhq", "workable", "recruitee", "personio", "teamtailor", "pinpoint", "bamboohr", "jobvite",
  "icims", "taleo", "successfactors", "breezy", "jazzhr", "remotive", "arbeitnow", "himalayas", "jobicy", "the muse", "devitjobs",
  "arbeitsagentur", "bundesagentur", "jobtech", "platsbanken", "arbetsförmedlingen", "working nomads", "get on board", "adzuna",
  "remoteok", "remote ok", "we work remotely", "weworkremotely", "germantechjobs", "swissdevjobs", "indianapi", "usajobs",
];
const SOURCE_RE = new RegExp(`\\b(${SOURCE_WORDS.map((w) => w.replace(/ /g, "\\s+")).join("|")})\\b`, "i");
/** Names that are also everyday words ("indeed", "lever"), so only their capitalised brand spelling counts. */
const SOURCE_CASED = /\b(Indeed|Lever|Monster)(\.com|\.co)?\b/;

/**
 * The job's own description with anything that points at where it was posted taken out:
 * links, email addresses, and sentences that name a job board or say "posted on / apply via / originally published".
 */
export function cleanSummary(text: string, company = ""): string {
  // A job at LinkedIn or Workday may name its own employer.
  const own = (s: string) => !!company && SOURCE_RE.exec(s)?.[0] !== undefined && company.toLowerCase().includes(SOURCE_RE.exec(s)![0].toLowerCase());
  const t = (text || "")
    .replace(/(https?:\/\/|www\.)\S+?(?=[.,;!?)]?(\s|$))/gi, "")
    .replace(/\S+@\S+\.\w+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const sentences = t.match(/[^.!?]+[.!?]*/g) ?? [];
  return sentences
    .filter((s) => (!SOURCE_RE.test(s) || own(s)) && !SOURCE_CASED.test(s) && !/\b(originally|first)\s+(posted|published)\b|\b(posted|listed|found)\s+(on|at|via)\b|\bapply\s+(via|through)\b|\bsee the full (job )?description\b/i.test(s) && !/\bvia\s+[A-Z]/.test(s))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

const known = (s?: string) => !!s && !!s.trim() && s !== "—";

/** "Bengaluru, India", or "" when the place isn't known. */
function placeOf(job: Pick<Job, "city" | "region" | "country">): string {
  const parts = [job.city, job.country].filter((p, i, a) => known(p) && p !== "Remote" && a.indexOf(p) === i);
  return parts.join(", ");
}

/** The place, leaving out the city when the job title already names it ("Store Manager in Kassel"). */
function placeFor(job: Pick<Job, "title" | "city" | "region" | "country">): string {
  const t = job.title.toLowerCase();
  if (known(job.city) && job.city !== "Remote" && t.includes(job.city.toLowerCase())) return known(job.country) && !t.includes(job.country.toLowerCase()) ? job.country : "";
  return placeOf(job);
}

const clean = (s: string) => (s || "").replace(/\s+/g, " ").trim();

/**
 * Page title for a job, the words people type into a job search:
 * "Data Engineer job at Acme in Berlin, Germany", "Remote Product Designer job at Acme (Europe)".
 * The layout adds " · UrJobHub".
 */
export function jobTitle(job: Pick<Job, "title" | "company" | "city" | "region" | "country" | "mode" | "expiredAt">): string {
  const title = clean(job.title);
  const company = clean(job.company);
  const remote = job.mode === "Remote";
  const lead = remote && !/\bremote\b/i.test(title) ? `Remote ${title}` : title;
  const jobWord = /\b(job|jobs|vacancy|opening)\b/i.test(title) ? "" : " job";
  const co = known(company) && !title.toLowerCase().includes(company.toLowerCase()) ? ` at ${company}` : "";
  const where = placeFor({ ...job, title });
  const place = remote ? (known(job.country) && !["Worldwide", "Remote"].includes(job.country) ? ` (${job.country})` : "") : where ? ` in ${where}` : "";
  return `${job.expiredAt ? "Closed: " : ""}${lead}${jobWord}${co}${place}`;
}

/**
 * Meta description for a job: who is hiring, what, where and how (mode and type), pay when given,
 * then the start of the job's own description, and its main skills when there is room.
 * "Acme is hiring: Data Engineer in Berlin, Germany. Onsite, full-time. Pay: … You will build …"
 * The colon keeps it readable for titles in any language ("Almia AB is hiring: Almia söker barnmorska till Växjö").
 */
export function jobDescription(job: Pick<Job, "title" | "company" | "city" | "region" | "country" | "mode" | "type" | "pay" | "summary" | "skills" | "role" | "expiredAt">): string {
  const title = clean(job.title);
  const company = clean(job.company);
  const where = job.mode === "Remote" ? "" : placeFor({ ...job, title });
  const how = [job.mode, known(job.type) ? job.type.toLowerCase() : ""].filter(Boolean).join(", ");
  const who = known(company) ? company : "An employer";
  const lead = job.expiredAt
    ? `Closed: ${title} at ${who}${where ? ` in ${where}` : ""}. See similar open jobs.`
    : `${who} is hiring: ${title}${where ? ` in ${where}` : ""}.${how ? ` ${how}.` : ""}`;
  const pay = job.pay ? ` Pay: ${clean(job.pay)}.` : "";
  // Some descriptions open with "Acme is hiring a …", which the lead already says.
  const about = cleanSummary(job.summary, company).replace(new RegExp(`^${escapeRe(company)} is hiring(:| an?) [^.]*\\.\\s*`, "i"), "");
  const skills = job.skills.length ? ` Skills: ${job.skills.slice(0, 4).join(", ")}.` : "";
  // Facts first: they fit in the snippet even when the description is long.
  const text = `${lead}${pay}${about ? ` ${about}` : ""}`;
  // A posting with little text still gets a full, useful snippet.
  const filler = `${skills}${known(job.role) && job.role !== "Other" ? ` Category: ${job.role}.` : ""} Apply directly with the employer.`;
  return snippet(text.length < 120 ? `${text}${filler}` : text);
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
