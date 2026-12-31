// Structured data (schema.org) and URL helpers for search engines and AI crawlers.
import type { Job, SectionKind } from "./types";
import { AREAS, COUNTRIES, countryCode } from "./places";
import { abs, SITE_DESCRIPTION, SITE_NAME } from "./site";
import { cleanSummary } from "./jobmeta";

export const HEADINGS: Record<SectionKind, string> = {
  Responsibilities: "What you'll do",
  Requirements: "What they're looking for",
  "Nice to have": "Nice to have",
  Benefits: "Benefits and perks",
};

/** JSON for a <script type="application/ld+json">, safe to put inside HTML. */
export const ldJson = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");

/** Google's employmentType values from the many ways sources write job types ("Full Time", "CDI", "Werkstudent"...). */
export function employmentType(raw: string): string | undefined {
  const t = raw.toLowerCase();
  if (/part[\s-]?time|teilzeit|minijob/.test(t)) return "PART_TIME";
  if (/intern|praktik|stage|trainee|student|apprentice|ausbildung/.test(t)) return "INTERN";
  if (/contract(or)?\b|freelanc|self-employed|selbstständig|zzp|interim|independent/.test(t) && !/permanent|open-ended|indefinite|unbefristet/.test(t)) return "CONTRACTOR";
  if (/temporar|fixed[\s-]?term|\bcdd\b|(?<!un)befristet/.test(t)) return "TEMPORARY";
  if (/full|permanent|\bcdi\b|unbefristet|indefinite|open-ended|employee|onbepaalde/.test(t)) return "FULL_TIME";
  return undefined;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The description as simple HTML: summary, then each list of key points. */
export function jobDescriptionHtml(job: Job): string {
  const summary = cleanSummary(job.summary, job.company);
  const parts = [summary ? `<p>${esc(summary)}</p>` : `<p>${esc(job.company)} is hiring a ${esc(job.title)}.</p>`];
  for (const d of job.details ?? []) parts.push(`<p><strong>${esc(HEADINGS[d.kind])}</strong></p><ul>${d.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`);
  if (job.skills.length) parts.push(`<p><strong>Skills:</strong> ${esc(job.skills.join(", "))}</p>`);
  return parts.join("");
}

const CURRENCY: Record<string, string> = { $: "USD", "£": "GBP", "€": "EUR", "₹": "INR", "¥": "JPY" };

/**
 * Google's baseSalary from the pay text we show ("USD 90,000–120,000", "£55K – £75.5K", "$19.71 - $26.44 per hour", "12-18 LPA").
 * Returns nothing when the currency or the period (hour, month, year) can't be told for sure, because a wrong salary is worse than none.
 */
export function baseSalary(pay: string | null | undefined) {
  if (!pay) return undefined;
  const t = pay.replace(/\u00a0/g, " ");
  const code = t.match(/\b(USD|GBP|EUR|CAD|AUD|INR|SGD|CHF|NZD|JPY|SEK|NOK|DKK|PLN|BRL|MXN|ZAR|AED)\b/i)?.[1]?.toUpperCase();
  const lakh = /\b(lpa|lakhs?|lacs?)\b/i.test(t);
  const currency = code ?? (lakh ? "INR" : Object.entries(CURRENCY).find(([sym]) => t.includes(sym))?.[1]);
  if (!currency) return undefined;
  // "72,150" and "72.150" (European) are both seventy-two thousand; "19.71" is a decimal.
  const num = (raw: string) => parseFloat(/^\d{1,3}(\.\d{3})+$/.test(raw) ? raw.replace(/\./g, "") : raw.replace(/,/g, ""));
  const nums = [...t.matchAll(/(\d[\d,.]*\d|\d)\s*([kK])?/g)]
    .map((m) => num(m[1]) * (m[2] ? 1000 : lakh ? 100000 : 1))
    .filter((n) => n > 0);
  if (!nums.length || nums.length > 2) return undefined;
  const min = Math.min(...nums), max = Math.max(...nums);
  let unit: string | undefined;
  if (/(per|an|\/)\s*(hour|hr)\b|hourly/i.test(t)) unit = "HOUR";
  else if (/(per|a|\/)\s*(month|mo)\b|monthly/i.test(t)) unit = "MONTH";
  else if (/(per|a|\/)\s*(year|yr|annum)\b|annual|yearly|lpa/i.test(t) || lakh) unit = "YEAR";
  else if (min >= 15000) unit = "YEAR";
  else if (max <= 100) unit = "HOUR";
  if (!unit) return undefined;
  const value = min === max ? { value: min } : { minValue: min, maxValue: max };
  return { "@type": "MonetaryAmount", currency, value: { "@type": "QuantitativeValue", ...value, unitText: unit } };
}

function place(name: string) {
  if (COUNTRIES.has(name)) return { "@type": "Country", name: countryCode(name) ?? name };
  return { "@type": "AdministrativeArea", name };
}

/**
 * Google for Jobs markup. Closed jobs keep the markup with a past validThrough date,
 * which is how Google says to take an expired posting out of job search.
 * Returns null when the job has no place at all (no country, city or state): Google rejects a JobPosting
 * without a location, and an invalid one only adds errors to Search Console.
 */
export function jobPostingLd(job: Job) {
  const known = !!job.country && job.country !== "—";
  const address: Record<string, string> = { "@type": "PostalAddress" };
  if (job.city && job.city !== "Remote" && job.city !== "—" && job.city !== job.country) address.addressLocality = job.city;
  if (job.region) address.addressRegion = job.region;
  if (known && !AREAS.has(job.country)) address.addressCountry = countryCode(job.country) ?? job.country;
  if (job.mode === "Remote" ? !known : Object.keys(address).length === 1) return null;
  const type = employmentType(job.type);
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: jobDescriptionHtml(job),
    identifier: { "@type": "PropertyValue", name: job.company, value: job.id },
    datePosted: job.postedAt,
    ...(job.expiredAt ? { validThrough: job.expiredAt } : {}),
    ...(type ? { employmentType: type } : {}),
    ...(baseSalary(job.pay) ? { baseSalary: baseSalary(job.pay) } : {}),
    // Google asks for the word "confidential" when the employer is not named.
    hiringOrganization: { "@type": "Organization", name: job.company === "Confidential employer" ? "confidential" : job.company },
    ...(job.mode === "Remote"
      ? { jobLocationType: "TELECOMMUTE", ...(known ? { applicantLocationRequirements: place(job.country) } : {}) }
      : { jobLocation: { "@type": "Place", address } }),
    ...(job.skills.length ? { skills: job.skills.join(", ") } : {}),
    industry: job.role,
    directApply: false,
    url: abs(`/jobs/${encodeURIComponent(job.id)}`),
  };
}

export function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: abs(it.path) })),
  };
}

export function websiteLd() {
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: SITE_NAME,
      url: abs("/"),
      potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${abs("/")}?q={search_term_string}` }, "query-input": "required name=search_term_string" },
    },
    { "@context": "https://schema.org", "@type": "Organization", name: SITE_NAME, url: abs("/"), logo: abs("/logo.png"), description: SITE_DESCRIPTION },
  ];
}

/** URL slugs for browse pages: "Data & AI" -> "data-ai", "United States" -> "united-states". */
export const slugify = (s: string) => s.toLowerCase().replace(/&/g, " ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const rolePath = (role: string) => `/jobs/role/${slugify(role)}`;
export const countryPath = (country: string) => `/jobs/in/${slugify(country)}`;
