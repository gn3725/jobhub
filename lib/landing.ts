// Landing pages for a city or a state/province, and for a field or skill in a country, state or city ("Python jobs in Bengaluru").
// Only combinations with at least MIN_LANDING_JOBS open jobs are linked, and only those with MIN_INDEX_JOBS are listed in
// the sitemap and carry ads, so search engines don't see thin pages. Smaller ones still open (marked noindex); empty ones 404.
import { dataVersion, placeRows, type Filters, type PlaceRow } from "./store";
import { memo } from "./memo";
import { monthYear } from "./meta";
import { AREAS, COUNTRIES } from "./places";
import { ALL_SKILLS, skillSlug } from "./skills";
import { slugify } from "./seo";

/** A landing page needs at least this many open jobs to be linked from other pages. */
export const MIN_LANDING_JOBS = 5;
/** Search engines are asked to list a landing page only from this many open jobs: smaller ones repeat what the bigger page says. */
export const MIN_INDEX_JOBS = 20;
/** At most this many landing pages go in the sitemap (biggest first). */
export const MAX_LANDING_URLS = 45000;

/** Other spellings of a city, mapped to the name people search for most. Keys are lower case without accents. */
const CITY_ALIASES: Record<string, string> = {
  bangalore: "Bengaluru", "bengaluru urban": "Bengaluru", gurgaon: "Gurugram", bombay: "Mumbai", madras: "Chennai", calcutta: "Kolkata",
  mysore: "Mysuru", cochin: "Kochi", trivandrum: "Thiruvananthapuram", "new delhi": "Delhi", "delhi ncr": "Delhi", ncr: "Delhi",
  munchen: "Munich", muenchen: "Munich", koln: "Cologne", "frankfurt am main": "Frankfurt", wien: "Vienna", praha: "Prague", warszawa: "Warsaw",
  krakow: "Krakow", lisboa: "Lisbon", milano: "Milan", roma: "Rome", torino: "Turin", bruxelles: "Brussels", brussel: "Brussels",
  zurich: "Zurich", geneve: "Geneva", "den haag": "The Hague", "s-gravenhage": "The Hague", kobenhavn: "Copenhagen", goteborg: "Gothenburg",
  "sao paulo": "São Paulo", "ciudad de mexico": "Mexico City", cdmx: "Mexico City", "bogota": "Bogotá", "montreal": "Montreal",
  "ho chi minh": "Ho Chi Minh City", saigon: "Ho Chi Minh City",
};

const plain = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
/** The name a city's landing page uses ("Bangalore" → "Bengaluru"). */
export const canonCity = (city: string) => CITY_ALIASES[plain(city)] ?? city;
/** URL slug for a city, accents dropped: "São Paulo" → "sao-paulo". */
export const citySlug = (city: string) => slugify(plain(canonCity(city)));

/** Whether a job's city text is a real city worth a page (not "Remote", a country, or a state). */
export function isCity(city: string, country: string, region: string | null): boolean {
  if (!city || city === "—" || city === "Remote" || city === country || city === region) return false;
  if (COUNTRIES.has(city) || AREAS.has(city) || /\bremote\b/i.test(city)) return false;
  return COUNTRIES.has(country) && citySlug(city).length > 1;
}

export interface City {
  country: string;
  slug: string;
  /** Name shown on the page: the most common spelling after aliases. */
  name: string;
  /** Every spelling the jobs use, for the search filter. */
  spellings: string[];
  region: string | null;
  count: number;
}

/** A state, province, emirate or other part of a country ("Karnataka", "California", "Ontario"). */
export interface Region {
  country: string;
  /** Shares the URL space with cities: /jobs/in/india/karnataka. "-state" is added when a big city has the same name. */
  slug: string;
  name: string;
  count: number;
}

/** What a part of a country is called there. */
export function regionWord(country: string, plural = false): string {
  const w = ({ Canada: "province", UAE: "emirate", "United Kingdom": "nation", Germany: "state", "United States": "state", India: "state", Australia: "state" } as Record<string, string>)[country] ?? "region";
  return plural ? `${w}s` : w;
}

/** Whether a job's region is a real state/province worth a page. */
export const isRegion = (region: string | null, country: string) => !!region && region !== country && COUNTRIES.has(country) && !AREAS.has(region) && slugify(plain(region)).length > 1;

export interface LandingIndex {
  cities: City[];
  /** "india/bengaluru" → city */
  cityBy: Map<string, City>;
  /** States and provinces, biggest first. */
  regions: Region[];
  /** "india/karnataka" → region */
  regionBy: Map<string, Region>;
  /** Open jobs per combination; see comboKey(). */
  counts: Map<string, number>;
}

export type Facet = { role?: string; skill?: string; country?: string; city?: City; region?: Region };
/** The city's or state's slug, which is the last part of the page's address. */
const placeSlug = (f: { city?: City; region?: Region }) => f.city?.slug ?? f.region?.slug ?? "";
/** "r:Engineering|India|bengaluru", "s:Python|India|", "s:Python||", "c:|India|bengaluru", "c:|India|karnataka" */
export const comboKey = (f: { role?: string; skill?: string; country?: string; city?: City | string; region?: Region }) => {
  const city = typeof f.city === "string" ? f.city : f.city?.slug ?? f.region?.slug ?? "";
  return `${f.role ? `r:${f.role}` : f.skill ? `s:${f.skill}` : "c:"}|${f.country ?? ""}|${city}`;
};

const SKILLS = new Set(ALL_SKILLS);

/** Build the city list and combination counts from grouped job counts. */
export function buildIndex(roles: PlaceRow[], skills: PlaceRow[]): LandingIndex {
  const counts = new Map<string, number>();
  const bump = (k: string, n: number) => counts.set(k, (counts.get(k) ?? 0) + n);

  // States first, so they can share the city URL space: /jobs/in/india/karnataka next to /jobs/in/india/bengaluru.
  const cityTotal = new Map<string, number>();
  const regionAgg = new Map<string, Region>();
  for (const r of roles) {
    if (isCity(r.city, r.country, r.region)) {
      const id = `${slugify(r.country)}/${citySlug(r.city)}`;
      cityTotal.set(id, (cityTotal.get(id) ?? 0) + r.n);
    }
    if (!isRegion(r.region, r.country)) continue;
    const id = `${r.country}|${r.region}`;
    const g = regionAgg.get(id) ?? regionAgg.set(id, { country: r.country, name: r.region!, slug: slugify(plain(r.region!)), count: 0 }).get(id)!;
    g.count += r.n;
  }
  /** "India|Karnataka" → "karnataka" */
  const regionSlug = new Map<string, string>();
  for (const [id, g] of regionAgg) {
    const same = cityTotal.get(`${slugify(g.country)}/${g.slug}`) ?? 0;
    // A city-state (Berlin, Delhi, Dubai) is the same jobs as its city: keep only the city page.
    if (same >= 0.8 * g.count) continue;
    // New York state next to New York City: /jobs/in/united-states/new-york-state.
    if (same) g.slug = `${g.slug}-state`;
    regionSlug.set(id, g.slug);
  }
  const regionOf = (r: PlaceRow) => (isRegion(r.region, r.country) ? regionSlug.get(`${r.country}|${r.region}`) ?? "" : "");
  const cityAgg = new Map<string, { country: string; slug: string; names: Map<string, number>; region: Map<string, number>; count: number }>();

  for (const r of roles) {
    const city = isCity(r.city, r.country, r.region) ? citySlug(r.city) : "";
    if (city) {
      const id = `${slugify(r.country)}/${city}`;
      let c = cityAgg.get(id);
      if (!c) cityAgg.set(id, (c = { country: r.country, slug: city, names: new Map(), region: new Map(), count: 0 }));
      const name = canonCity(r.city);
      c.names.set(name, (c.names.get(name) ?? 0) + r.n);
      if (r.region) c.region.set(r.region, (c.region.get(r.region) ?? 0) + r.n);
      c.count += r.n;
      bump(`c:|${r.country}|${city}`, r.n);
    }
    const region = regionOf(r);
    if (region) bump(`c:|${r.country}|${region}`, r.n);
    if (r.key === "Other" || !COUNTRIES.has(r.country)) continue;
    bump(`r:${r.key}|${r.country}|`, r.n);
    if (city) bump(`r:${r.key}|${r.country}|${city}`, r.n);
    if (region) bump(`r:${r.key}|${r.country}|${region}`, r.n);
  }
  for (const r of skills) {
    if (!SKILLS.has(r.key)) continue;
    bump(`s:${r.key}||`, r.n);
    if (!COUNTRIES.has(r.country)) continue;
    bump(`s:${r.key}|${r.country}|`, r.n);
    if (isCity(r.city, r.country, r.region)) bump(`s:${r.key}|${r.country}|${citySlug(r.city)}`, r.n);
    const region = regionOf(r);
    if (region) bump(`s:${r.key}|${r.country}|${region}`, r.n);
  }

  // Every spelling seen for a city, including ones that only show up on skill rows.
  const spellings = new Map<string, Set<string>>();
  for (const r of [...roles, ...skills]) {
    if (!isCity(r.city, r.country, r.region)) continue;
    const id = `${slugify(r.country)}/${citySlug(r.city)}`;
    (spellings.get(id) ?? spellings.set(id, new Set()).get(id)!).add(r.city);
  }
  const top = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
  const cities = [...cityAgg].map(([id, c]) => ({
    country: c.country,
    slug: c.slug,
    name: top(c.names)!,
    spellings: [...(spellings.get(id) ?? [])].sort(),
    region: top(c.region),
    count: c.count,
  }));
  cities.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const regions = [...regionAgg].filter(([id]) => regionSlug.has(id)).map(([, g]) => g);
  regions.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return {
    cities,
    cityBy: new Map(cities.map((c) => [`${slugify(c.country)}/${c.slug}`, c])),
    regions,
    regionBy: new Map(regions.map((g) => [`${slugify(g.country)}/${g.slug}`, g])),
    counts,
  };
}

/** The landing index, rebuilt at most once an hour per server instance (the old one is served while it rebuilds). */
export const landingIndex: () => Promise<LandingIndex> = memo(86_400_000, () => placeRows().then(({ roles, skills }) => buildIndex(roles, skills)), undefined, dataVersion);

export const countOf = (ix: LandingIndex, f: Facet) => (f.city || f.region || f.country || f.role || f.skill ? ix.counts.get(comboKey(f)) ?? 0 : 0);

/** The city or state with this slug in a country (a city wins if both exist, which buildIndex avoids). */
export function placeAt(ix: LandingIndex, country: string, slug: string): { city?: City; region?: Region } | undefined {
  const id = `${slugify(country)}/${slug}`;
  const city = ix.cityBy.get(id);
  if (city) return { city };
  const region = ix.regionBy.get(id);
  return region ? { region } : undefined;
}

/* ---------- URLs ---------- */

export const skillFromSlug = (slug: string) => ALL_SKILLS.find((s) => skillSlug(s) === slug);
const wherePath = (f: Facet) => (f.country ? `/in/${slugify(f.country)}${placeSlug(f) ? `/${placeSlug(f)}` : ""}` : "");
/** The page's one true address. */
export function facetPath(f: Facet): string {
  if (f.role) return `/jobs/role/${slugify(f.role)}${wherePath(f)}`;
  if (f.skill) return `/jobs/skill/${skillSlug(f.skill)}${wherePath(f)}`;
  return `/jobs${wherePath(f)}`;
}

/** Search filters for the jobs on a landing page. */
export const facetFilters = (f: Facet): Filters => ({
  ...(f.role ? { role: f.role } : {}),
  ...(f.skill ? { skill: f.skill } : {}),
  ...(f.country ? { country: f.country } : {}),
  ...(f.city ? { cities: f.city.spellings } : {}),
  ...(f.region && !f.city ? { region: f.region.name } : {}),
});

/** Link to the full search board with the same filters. */
export function boardHref(f: Facet): string {
  const p = new URLSearchParams();
  if (f.skill) p.set("q", f.skill);
  if (f.role) p.set("role", f.role);
  if (f.country) p.set("country", f.country);
  if (f.city) p.set("place", f.city.name);
  else if (f.region) p.set("place", f.region.name);
  return `/?${p}`;
}

/* ---------- Words ---------- */

/** "Python", "Data & AI", or "" for a plain city page. */
export const facetWhat = (f: Facet) => f.role ?? f.skill ?? "";
/** "Bengaluru", "India" */
export const facetWhere = (f: Facet) => f.city?.name ?? f.region?.name ?? f.country ?? "";
/** "Bengaluru, India" (city and state pages name the country so "Cambridge" or "Georgia" is clear) */
export const facetWhereLong = (f: Facet) => (f.city || f.region ? `${facetWhere(f)}, ${f.country}` : f.country ?? "");

/** "Python jobs in Bengaluru", "Jobs in Bengaluru", "Python jobs" */
export function facetHeading(f: Facet): string {
  const what = facetWhat(f);
  const where = facetWhere(f);
  if (!where) return `${what} jobs`;
  return what ? `${what} jobs in ${where}` : `Jobs in ${where}`;
}

/** Search title: "Python jobs in Bengaluru, India: 42 openings" */
export function facetTitle(f: Facet, count: number, now = new Date()): string {
  const what = facetWhat(f);
  const where = facetWhereLong(f);
  const head = where ? (what ? `${what} jobs in ${where}` : `Jobs in ${where}`) : `${what} jobs worldwide`;
  return `${head}: ${count.toLocaleString("en")} ${count === 1 ? "opening" : "openings"} (${monthYear(now)})`;
}

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const pct = (n: number, total: number) => (total ? Math.round((100 * n) / total) : 0);

export interface FacetSummary {
  companies: { name: string; count: number }[];
  modes: Record<string, number>;
  skills: { name: string; count: number }[];
  withPay: number;
}

/** Meta description built from the page's own numbers, so no two pages read the same. */
export function facetDescription(f: Facet, count: number, s: FacetSummary): string {
  const what = facetWhat(f);
  const where = facetWhereLong(f);
  const jobs = `${count.toLocaleString("en")} open ${what ? `${what} ` : ""}jobs${where ? ` in ${where}` : " worldwide"}`;
  const firms = s.companies.slice(0, 3).map((c) => c.name);
  const flex = pct((s.modes.Remote ?? 0) + (s.modes.Hybrid ?? 0), count);
  return [
    `${jobs}${firms.length ? ` at ${list(firms)}${s.companies.length > 3 ? " and more" : ""}` : ""}.`,
    flex ? `${flex}% remote or hybrid.` : "",
    "Updated weekly. Apply directly with the employer.",
  ].filter(Boolean).join(" ");
}

/** Plain questions and answers from the page's numbers, shown on the page and marked up as an FAQ. */
export function facetFaq(f: Facet, count: number, s: FacetSummary): { q: string; a: string }[] {
  const what = facetWhat(f);
  const where = facetWhere(f) || "the world";
  const kind = what ? `${what} jobs` : "jobs";
  const out: { q: string; a: string }[] = [];
  out.push({
    q: `How many ${kind} are open in ${where}?`,
    a: `There are ${count.toLocaleString("en")} open ${kind} in ${facetWhereLong(f) || "the world"} right now. The list is checked every week, and closed postings are taken off it.`,
  });
  if (s.companies.length) {
    out.push({
      q: `Which companies are hiring for ${kind} in ${where}?`,
      a: `${list(s.companies.slice(0, 5).map((c) => `${c.name} (${c.count})`))} have the most openings at the moment.`,
    });
  }
  const remote = s.modes.Remote ?? 0, hybrid = s.modes.Hybrid ?? 0, onsite = s.modes.Onsite ?? 0;
  out.push({
    q: `Are there remote ${kind}${f.city || f.region || f.country ? ` in ${where}` : ""}?`,
    a: remote + hybrid
      ? `${remote ? `${remote.toLocaleString("en")} are fully remote` : "None are fully remote"}, ${hybrid.toLocaleString("en")} hybrid and ${onsite.toLocaleString("en")} onsite.`
      : `Not at the moment: all ${count.toLocaleString("en")} are onsite.`,
  });
  const skills = s.skills.filter((x) => x.name !== f.skill).slice(0, 6).map((x) => x.name);
  if (skills.length) out.push({ q: `What skills do ${kind} in ${where} ask for?`, a: `The skills named most often are ${list(skills)}.` });
  if (s.withPay) out.push({ q: `Do these jobs show pay?`, a: `${s.withPay.toLocaleString("en")} of the ${count.toLocaleString("en")} openings (${pct(s.withPay, count)}%) list a salary or pay range.` });
  return out;
}

/* ---------- Links between pages ---------- */

export type LinkRow = { name: string; href: string; count: number };

/** Every landing page with enough jobs, biggest first (for the sitemap). */
export function indexablePages(ix: LandingIndex, min = MIN_INDEX_JOBS): { path: string; count: number }[] {
  const out: { path: string; count: number }[] = [];
  for (const [k, n] of ix.counts) {
    if (n < min) continue;
    const m = /^(r|s|c):([^|]*)\|([^|]*)\|(.*)$/.exec(k);
    if (!m) continue;
    const [, kind, key, country, slugPart] = m;
    const place = slugPart ? placeAt(ix, country, slugPart) : {};
    if (!place) continue;
    // Plain country pages and plain field pages already exist elsewhere in the sitemap.
    if (kind === "c" && !slugPart) continue;
    if (kind === "r" && !country) continue;
    const f: Facet = { ...(kind === "r" ? { role: key } : kind === "s" ? { skill: key } : {}), ...(country ? { country } : {}), ...place };
    out.push({ path: facetPath(f), count: n });
  }
  return out.sort((a, b) => b.count - a.count || a.path.localeCompare(b.path)).slice(0, MAX_LANDING_URLS);
}

/** Cities in a country or state (or anywhere) with enough jobs for a page. */
export const topCities = (ix: LandingIndex, country?: string, n = 24, region?: string): LinkRow[] =>
  ix.cities
    .filter((c) => (!country || c.country === country) && (!region || c.region === region) && c.count >= MIN_LANDING_JOBS)
    .slice(0, n)
    .map((c) => ({ name: country ? `Jobs in ${c.name}` : `Jobs in ${c.name}, ${c.country}`, href: facetPath({ country: c.country, city: c }), count: c.count }));

/** States and provinces in a country with enough jobs for a page. */
export const topRegions = (ix: LandingIndex, country: string, n = 40): LinkRow[] =>
  ix.regions
    .filter((g) => g.country === country && g.count >= MIN_LANDING_JOBS)
    .slice(0, n)
    .map((g) => ({ name: `Jobs in ${g.name}`, href: facetPath({ country, region: g }), count: g.count }));

/** Pages for the same place, one per field or skill (e.g. all fields hiring in Bengaluru). */
export function byWhat(ix: LandingIndex, kind: "role" | "skill", where: { country?: string; city?: City; region?: Region }, n = 24, skip?: string): LinkRow[] {
  const prefix = kind === "role" ? "r:" : "s:";
  const suffix = `|${where.country ?? ""}|${placeSlug(where)}`;
  const rows: LinkRow[] = [];
  for (const [k, count] of ix.counts) {
    if (!k.startsWith(prefix) || !k.endsWith(suffix) || count < MIN_LANDING_JOBS) continue;
    const key = k.slice(2, k.length - suffix.length);
    if (key === skip) continue;
    const f: Facet = { ...(kind === "role" ? { role: key } : { skill: key }), ...where };
    rows.push({ name: facetHeading(f), href: facetPath(f), count });
  }
  return rows.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, n);
}

/** Pages for the same field or skill in other places (countries, or cities inside one country or state). */
export function byWhere(ix: LandingIndex, what: { role?: string; skill?: string }, country?: string, n = 24, skipCity?: string, region?: string): LinkRow[] {
  const rows: LinkRow[] = [];
  if (country) {
    for (const c of ix.cities) {
      if (c.country !== country || c.slug === skipCity || (region && c.region !== region)) continue;
      const f: Facet = { ...what, country, city: c };
      const count = countOf(ix, f);
      if (count >= MIN_LANDING_JOBS) rows.push({ name: facetHeading(f), href: facetPath(f), count });
    }
  } else {
    const prefix = what.role ? `r:${what.role}|` : `s:${what.skill}|`;
    for (const [k, count] of ix.counts) {
      if (!k.startsWith(prefix) || !k.endsWith("|") || count < MIN_LANDING_JOBS) continue;
      const c = k.slice(prefix.length, -1);
      if (!c) continue;
      const f: Facet = { ...what, country: c };
      rows.push({ name: facetHeading(f), href: facetPath(f), count });
    }
  }
  return rows.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, n);
}

/** Pages for the same field or skill in each state of a country. */
export function byRegion(ix: LandingIndex, what: { role?: string; skill?: string }, country: string, n = 24, skip?: string): LinkRow[] {
  const rows: LinkRow[] = [];
  for (const g of ix.regions) {
    if (g.country !== country || g.slug === skip) continue;
    const f: Facet = { ...what, country, region: g };
    const count = countOf(ix, f);
    if (count >= MIN_LANDING_JOBS) rows.push({ name: facetHeading(f), href: facetPath(f), count });
  }
  return rows.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, n);
}

/** The state a city belongs to, when that state has its own page. */
export const regionOfCity = (ix: LandingIndex, city: City): Region | undefined =>
  city.region ? ix.regions.find((g) => g.country === city.country && g.name === city.region) : undefined;

/**
 * Links from one job's page to the landing pages it belongs to ("Engineering jobs in Bengaluru", "Jobs in Bengaluru",
 * "Python jobs in India"...), so search engines reach those pages, and the jobs on them, from every job page.
 * Only pages with enough jobs are linked.
 */
export function jobLinks(ix: LandingIndex, job: { role: string; skills: string[]; city: string; country: string; region?: string | null }, n = 8): LinkRow[] {
  const country = COUNTRIES.has(job.country) ? job.country : undefined;
  if (!country) return [];
  const city = isCity(job.city, job.country, job.region ?? null) ? ix.cityBy.get(`${slugify(country)}/${citySlug(job.city)}`) : undefined;
  const region = isRegion(job.region ?? null, country) ? ix.regions.find((g) => g.country === country && g.name === job.region) : undefined;
  const facets: Facet[] = [];
  if (city) facets.push({ role: job.role, country, city }, { country, city });
  if (region) facets.push({ country, region });
  facets.push({ role: job.role, country });
  for (const skill of job.skills.slice(0, 4)) {
    if (city) facets.push({ skill, country, city });
    facets.push({ skill, country });
  }
  const seen = new Set<string>();
  const rows: LinkRow[] = [];
  for (const f of facets) {
    const count = countOf(ix, f);
    const href = facetPath(f);
    if (count < MIN_LANDING_JOBS || seen.has(href)) continue;
    seen.add(href);
    rows.push({ name: facetHeading(f), href, count });
  }
  return rows.slice(0, n);
}
