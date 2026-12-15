// Germany's Federal Employment Agency job search (Bundesagentur für Arbeit, "Jobsuche"). Free; the client id below is
// the public one its own website uses, documented at https://github.com/bundesAPI/jobsuche-api. gopi approved it Dec 4 2026.
// Every job links to its page on arbeitsagentur.de.
//
// One search returns at most a few thousand results, so the search is split into slices (job type, hours, contract,
// field, state) until every slice is small enough to page through, and each page goes to the database as it arrives.
import type { Job, WorkMode } from "../types";
import { classifyRole, extractSkills } from "../normalize";
import { UA } from "./http";

const BASE = "https://rest.arbeitsagentur.de/jobboerse/jobsuche-service";
const HEADERS = { "User-Agent": UA, Accept: "application/json", "X-API-Key": "jobboerse-jobsuche" };
const SIZE = 100;

export interface BaJob {
  refnr?: string;
  referenznummer?: string;
  titel?: string;
  beruf?: string;
  arbeitgeber?: string;
  aktuelleVeroeffentlichungsdatum?: string;
  modifikationsTimestamp?: string;
  arbeitsort?: { ort?: string; plz?: string | number; region?: string; land?: string };
  arbeitsorte?: { ort?: string; plz?: string | number; region?: string; land?: string }[];
  // Names used by the /pc/v6/jobs search (Dec 2026): region and land come in capitals, e.g. "RHEINLAND_PFALZ", "DEUTSCHLAND".
  stellenangebotsTitel?: string;
  hauptberuf?: string;
  firma?: string;
  datumErsteVeroeffentlichung?: string;
  stellenlokationen?: { adresse?: { ort?: string; plz?: string | number; region?: string; land?: string } }[];
}
interface BaPage {
  stellenangebote?: BaJob[];
  ergebnisliste?: BaJob[];
  maxErgebnisse?: string | number;
  facetten?: unknown;
}

const STATES = ["Baden-Württemberg", "Bayern", "Berlin", "Brandenburg", "Bremen", "Hamburg", "Hessen", "Mecklenburg-Vorpommern", "Niedersachsen", "Nordrhein-Westfalen", "Rheinland-Pfalz", "Saarland", "Sachsen", "Sachsen-Anhalt", "Schleswig-Holstein", "Thüringen"];
const STATE_EN: Record<string, string> = { Bayern: "Bavaria", "Nordrhein-Westfalen": "North Rhine-Westphalia", Hessen: "Hesse", Niedersachsen: "Lower Saxony", Sachsen: "Saxony", "Sachsen-Anhalt": "Saxony-Anhalt", Thüringen: "Thuringia", "Rheinland-Pfalz": "Rhineland-Palatinate", "Mecklenburg-Vorpommern": "Mecklenburg-Western Pomerania", "Baden-Württemberg": "Baden-Wurttemberg" };
const COUNTRY_EN: Record<string, string> = { Deutschland: "Germany", Österreich: "Austria", Schweiz: "Switzerland", Niederlande: "Netherlands", Polen: "Poland", Frankreich: "France", Luxemburg: "Luxembourg", Belgien: "Belgium", Dänemark: "Denmark", Tschechien: "Czechia" };

/** "RHEINLAND_PFALZ" -> "Rheinland-Pfalz", "THUERINGEN" -> "Thüringen", "DEUTSCHLAND" -> "Deutschland". */
const capsKey = (s: string) => s.toUpperCase().replace(/Ä/g, "AE").replace(/Ö/g, "OE").replace(/Ü/g, "UE").replace(/ß/g, "SS").replace(/[^A-Z]+/g, "_");
const BY_CAPS = new Map([...STATES, ...Object.keys(COUNTRY_EN)].map((n) => [capsKey(n), n]));
const fromCaps = (s?: string) => (s && /^[A-Z_ÄÖÜ]+$/.test(s) ? BY_CAPS.get(capsKey(s)) ?? s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, " ") : s);

export function mapBa(b: BaJob, now = Date.now()): Job | null {
  const ref = b.refnr || b.referenznummer;
  const title = (b.titel || b.stellenangebotsTitel || b.beruf || b.hauptberuf || "").trim();
  if (!ref || !title) return null;
  const raw = b.arbeitsort || b.arbeitsorte?.[0] || b.stellenlokationen?.[0]?.adresse || {};
  const a = { ...raw, region: fromCaps(raw.region), land: fromCaps(raw.land) };
  const country = COUNTRY_EN[a.land || "Deutschland"] || a.land || "Germany";
  const region = a.region && country === "Germany" ? STATE_EN[a.region] || a.region : undefined;
  const mode: WorkMode = /home.?office|remote|telearbeit/i.test(title) ? "Remote" : "Onsite";
  const company = (b.arbeitgeber || b.firma || "Employer in Germany").trim();
  const beruf = b.beruf || b.hauptberuf;
  const place = a.ort || region || country;
  return {
    id: `ba-${ref}`, title, company, city: place, ...(region ? { region } : {}), country, mode, role: classifyRole(title, beruf), type: "Full Time", pay: null,
    postedAt: new Date(Date.parse(b.aktuelleVeroeffentlichungsdatum || b.datumErsteVeroeffentlichung || "") || now).toISOString(),
    source: "Bundesagentur für Arbeit", url: `https://www.arbeitsagentur.de/jobsuche/jobdetail/${encodeURIComponent(ref)}`,
    skills: extractSkills(`${title} ${beruf || ""}`),
    summary: `${company} is hiring: ${title}${beruf && beruf !== title ? ` (${beruf})` : ""} in ${place}. See the full description on arbeitsagentur.de.`,
  };
}

type Slice = Record<string, string>;
/** Ways to split a search that has too many results, tried in this order. "berufsfeld" values come from the search's own facets. */
const SPLITS: [string, string[]][] = [
  ["angebotsart", ["1", "34", "4"]],
  ["arbeitszeit", ["vz", "tz", "snw", "ho", "mj"]],
  ["befristung", ["1", "2"]],
  ["berufsfeld", []],
  ["wo", STATES],
];

/** Field names from the facets of a response, whatever shape they come in. */
export function facetValues(facetten: unknown, name: string): string[] {
  const pick = (f: unknown): string[] => {
    const counts = (f as { counts?: unknown })?.counts;
    return counts && typeof counts === "object" ? Object.keys(counts as object) : [];
  };
  if (Array.isArray(facetten)) for (const f of facetten) if (JSON.stringify(f).toLowerCase().includes(`"${name}"`)) return pick(f);
  if (facetten && typeof facetten === "object") {
    for (const [k, f] of Object.entries(facetten as object)) if (k.toLowerCase() === name) return pick(f);
  }
  return [];
}

/** The agency has moved its search between these paths; the old one now answers 403 "No match found for request".
 *  Each is tried in turn and the first that answers is used for the rest of the run. */
export const BA_PATHS = ["/pc/v6/jobs", "/pc/v4/app/jobs", "/pc/v4/jobs"];
let pathAt = 0;
async function search(slice: Slice, page: number, days: number): Promise<BaPage> {
  const qs = new URLSearchParams({ ...slice, veroeffentlichtseit: String(days), page: String(page), size: String(SIZE) });
  for (let i = 0; ; i++) {
    const at = pathAt;
    const res = await fetch(`${BASE}${BA_PATHS[at]}?${qs}`, { headers: HEADERS, signal: AbortSignal.timeout(60000) });
    if (res.ok) return (await res.json()) as BaPage;
    if ((res.status === 403 || res.status === 404) && at < BA_PATHS.length - 1) {
      if (pathAt === at) pathAt = at + 1;
      continue;
    }
    if (i >= 3 || ![429, 500, 502, 503, 504].includes(res.status)) throw new Error(`${res.status} ${res.statusText} for Arbeitsagentur search (${BA_PATHS[at]})`);
    await new Promise((r) => setTimeout(r, 3000 * 2 ** i));
  }
}

export interface BaOptions {
  /** Jobs published in the last this many days (the API allows up to 100). */
  days?: number;
  /** The most results one search will page through; bigger searches are split. */
  maxPerSearch?: number;
  /** Stop after this many jobs in total. */
  maxJobs?: number;
  /** Stop starting new searches at this time (ms). */
  deadline?: number;
  log?: (m: string) => void;
}

/**
 * Every open job in the agency's search, handed to `emit` a page at a time. `parallel` searches run at once
 * (gently: the agency's own site uses this API, so don't hammer it). Returns how many jobs were found.
 */
export async function fetchArbeitsagentur(emit: (jobs: Job[]) => Promise<void>, o: BaOptions & { parallel?: number } = {}): Promise<number> {
  const days = Math.min(100, o.days ?? 60);
  const cap = o.maxPerSearch ?? 10000;
  const maxJobs = o.maxJobs ?? 300000;
  const deadline = o.deadline ?? Infinity;
  const queue: { slice: Slice; depth: number }[] = [{ slice: {}, depth: 0 }];
  let total = 0, searches = 0, truncated = 0, busy = 0, failed = 0;
  const more = () => total < maxJobs && Date.now() < deadline;
  async function work(slice: Slice, depth: number) {
    const first = await search(slice, 1, days);
    searches++;
    const n = Number(first.maxErgebnisse ?? 0);
    if (n > cap && depth < SPLITS.length) {
      const [key, fixed] = SPLITS[depth];
      const values = fixed.length ? fixed : facetValues(first.facetten, key);
      if (values.length) for (const v of values) queue.push({ slice: { ...slice, [key]: v }, depth: depth + 1 });
      else queue.push({ slice, depth: depth + 1 });
      return;
    }
    if (n > cap) truncated += n - cap;
    let page = first;
    for (let p = 1; ; p++) {
      const list = page.stellenangebote ?? page.ergebnisliste ?? [];
      const jobs = list.map((b) => mapBa(b)).filter((j): j is Job => !!j);
      total += jobs.length;
      if (jobs.length) await emit(jobs);
      if (list.length < SIZE || p * SIZE >= Math.min(n, cap) || !more()) break;
      try {
        page = await search(slice, p + 1, days);
      } catch (e) {
        // A search that stops paging early still gave us its first pages.
        o.log?.(`Arbeitsagentur: stopped ${JSON.stringify(slice)} at page ${p + 1}: ${e instanceof Error ? e.message : e}`);
        break;
      }
    }
  }
  // Workers take searches off the queue; a split adds more searches to it while others are running.
  await Promise.all(Array.from({ length: o.parallel ?? 3 }, async () => {
    while (more()) {
      const next = queue.shift();
      if (!next) {
        if (!busy) return;
        await new Promise((r) => setTimeout(r, 200));
        continue;
      }
      busy++;
      try {
        await work(next.slice, next.depth);
      } catch (e) {
        if (++failed > 20) throw e;
        o.log?.(`Arbeitsagentur: ${JSON.stringify(next.slice)} failed: ${e instanceof Error ? e.message : e}`);
      } finally {
        busy--;
      }
    }
  }));
  if (!searches && failed) throw new Error("Arbeitsagentur search failed");
  o.log?.(`Arbeitsagentur: ${total} jobs from ${searches} searches${truncated ? `, ${truncated} left out of searches that couldn't be split further` : ""}${queue.length ? `, ${queue.length} searches left for the next run` : ""}`);
  return total;
}
