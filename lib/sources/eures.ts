// EURES, the European Union's job portal (https://europa.eu/eures), with openings from the public employment services of
// 31 countries. Free, no key. Its legal notice allows re-use when the European Labour Authority (ELA) is named as the
// source, and robots.txt asks for 10 seconds between requests, which the pace below keeps to. Every job links to its EURES page.
//
// One page holds at most 50 jobs, so a crawl reads only so many: the plan in data/sources.json ("eures.countries") says
// how many of the newest to take per country until the time is up, and euresPlan below which countries go first.
import type { Job } from "../types";
import { classifyRole, detectMode, extractSkills, htmlToText, summarize } from "../normalize";
import { withDetails } from "../details";
import { countryFromCode } from "../places";
import { UA } from "./http";

const API = "https://europa.eu/eures/api/jv-searchengine/public/jv-search/search";
const SIZE = 50; // the most it allows
const MAX_RESULTS = 10000; // it refuses pages past this
const PACE_MS = 10_000; // robots.txt: Crawl-delay: 10

export interface EuresJob {
  id: string;
  title?: string;
  description?: string | null;
  creationDate?: number;
  locationMap?: Record<string, (string | null)[]>;
  positionScheduleCodes?: string[] | null;
  positionOfferingCode?: string | null;
  employer?: { name?: string | null } | null;
}

/* Region codes (the EU's NUTS codes) to place names, for the countries read in full. Others show the country only. */
const list = (prefix: string, s: string) => s.split("|").map((x) => [prefix + x.slice(0, x.indexOf(" ")), x.slice(x.indexOf(" ") + 1)] as [string, string]);
const PLACES = new Map<string, string>([
  ...list("ES", "111 A Coruña|112 Lugo|113 Ourense|114 Pontevedra|12 Asturias|13 Cantabria|211 Álava|212 Gipuzkoa|213 Bizkaia|22 Navarra|23 La Rioja|241 Huesca|242 Teruel|243 Zaragoza|30 Madrid|411 Ávila|412 Burgos|413 León|414 Palencia|415 Salamanca|416 Segovia|417 Soria|418 Valladolid|419 Zamora|421 Albacete|422 Ciudad Real|423 Cuenca|424 Guadalajara|425 Toledo|431 Badajoz|432 Cáceres|511 Barcelona|512 Girona|513 Lleida|514 Tarragona|521 Alicante|522 Castellón|523 Valencia|531 Ibiza|532 Mallorca|533 Menorca|611 Almería|612 Cádiz|613 Córdoba|614 Granada|615 Huelva|616 Jaén|617 Málaga|618 Sevilla|62 Murcia|63 Ceuta|64 Melilla|703 El Hierro|704 Fuerteventura|705 Gran Canaria|706 La Gomera|707 La Palma|708 Lanzarote|709 Tenerife"),
  ...list("CH", "011 Vaud|012 Valais|013 Geneva|021 Bern|022 Fribourg|023 Solothurn|024 Neuchâtel|025 Jura|031 Basel|032 Basel-Landschaft|033 Aargau|04 Zurich|051 Glarus|052 Schaffhausen|053 Appenzell Ausserrhoden|054 Appenzell Innerrhoden|055 St. Gallen|056 Graubünden|057 Thurgau|061 Lucerne|062 Uri|063 Schwyz|064 Obwalden|065 Nidwalden|066 Zug|07 Ticino"),
  ...list("IT", "C1 Piedmont|C2 Aosta Valley|C3 Liguria|C4 Lombardy|F1 Abruzzo|F2 Molise|F3 Campania|F4 Apulia|F5 Basilicata|F6 Calabria|G1 Sicily|G2 Sardinia|H1 South Tyrol|H2 Trentino|H3 Veneto|H4 Friuli Venezia Giulia|H5 Emilia-Romagna|I1 Tuscany|I2 Umbria|I3 Marche|I4 Lazio"),
  ...list("BE", "10 Brussels|21 Antwerp|22 Limburg|23 East Flanders|24 Flemish Brabant|25 West Flanders|31 Walloon Brabant|32 Hainaut|33 Liège|35 Namur"),
]);
/** "ES705" -> "Gran Canaria", "ITC4C" -> "Lombardy" (the closest wider area we know), or undefined. */
export function nutsPlace(code: string | null | undefined): string | undefined {
  for (let c = code || ""; c.length > 2; c = c.slice(0, -1)) if (PLACES.has(c)) return PLACES.get(c);
  return undefined;
}

/** EURES writes Greece as "el" and the United Kingdom as "uk". */
const nameOf = (cc: string) => countryFromCode(cc.toLowerCase() === "el" ? "gr" : cc);

/** `cc` is the country searched for: a job open in several countries is listed under that one. */
export function mapEures(e: EuresJob, cc: string): Job | null {
  const title = htmlToText(e.title || "").trim();
  const country = nameOf(cc);
  if (!e.id || !title || !country || !e.creationDate) return null;
  // "Worldwide" agency ads list many countries; they aren't really openings in this one.
  if (Object.keys(e.locationMap ?? {}).length > 3) return null;
  const text = htmlToText(e.description || "");
  const company = e.employer?.name?.trim() || "Confidential employer";
  const mode = detectMode(title);
  const codes = Object.entries(e.locationMap ?? {}).find(([k]) => k.toLowerCase() === cc.toLowerCase())?.[1] ?? [];
  const place = codes.map(nutsPlace).find(Boolean) || country;
  const hours = e.positionScheduleCodes ?? [];
  const type = e.positionOfferingCode === "apprenticeship" ? "Apprenticeship" : ["temporary", "contract", "seasonal"].includes(e.positionOfferingCode || "") ? "Contract" : hours.length === 1 && /part/i.test(hours[0]) ? "Part Time" : "Full Time";
  return withDetails({
    id: `eures-${e.id}`, title, company, city: mode === "Remote" ? "Remote" : place, country, mode, role: classifyRole(title), type, pay: null,
    postedAt: new Date(e.creationDate).toISOString(), source: "EURES, European Labour Authority",
    url: `https://europa.eu/eures/portal/jv-se/jv-details/${encodeURIComponent(e.id)}?lang=en`,
    skills: extractSkills(`${title} ${text}`), summary: text ? summarize(text) : `${company} is hiring: ${title} in ${place}.`,
  }, e.description);
}

type Plan = [string, number][];
/**
 * The order to read countries in this week. They don't all fit in one crawl, so the `alternate` groups take turns
 * to go first (by calendar week), then come the countries read every week, then the groups whose turn it isn't.
 */
export function euresPlan(c: { countries?: Plan; alternate?: Plan[] }, now: number): Plan {
  const groups = c.alternate ?? [];
  const turn = groups.length ? Math.floor(now / (7 * 86400000)) % groups.length : 0;
  return [...(groups[turn] ?? []), ...(c.countries ?? []), ...groups.filter((_, i) => i !== turn).flat()];
}

export interface EuresOptions {
  /** [country code, how many of its newest jobs to read], most wanted first. */
  countries: [string, number][];
  /** Stop asking for more at this time (ms). */
  deadline?: number;
  paceMs?: number;
  log?: (m: string) => void;
}

export async function* fetchEures(o: EuresOptions): AsyncGenerator<Job[]> {
  const pace = o.paceMs ?? PACE_MS;
  const seen = new Set<string>();
  const got: string[] = [];
  let asked = 0, failed = 0;
  for (const [cc, want] of o.countries) {
    let n = 0;
    for (let page = 1; (page - 1) * SIZE < Math.min(want, MAX_RESULTS); page++) {
      if (Date.now() > (o.deadline ?? Infinity)) {
        o.log?.(`EURES: time is up in ${cc}. Read ${got.concat(`${cc} ${n}`).join(", ")}`);
        return;
      }
      if (asked++) await new Promise((r) => setTimeout(r, pace));
      let list: EuresJob[];
      try {
        const res = await fetch(API, {
          method: "POST", headers: { "User-Agent": UA, Accept: "application/json", "Content-Type": "application/json" }, signal: AbortSignal.timeout(60000),
          body: JSON.stringify({
            resultsPerPage: SIZE, page, sortSearch: "MOST_RECENT", keywords: [], publicationPeriod: null, occupationUris: [], skillUris: [], requiredExperienceCodes: [],
            positionScheduleCodes: [], sectorCodes: [], educationAndQualificationLevelCodes: [], positionOfferingCodes: [], locationCodes: [cc.toLowerCase()], euresFlagCodes: [],
            otherBenefitsCodes: [], requiredLanguages: [], minNumberPost: null, sessionId: "urjobhub", requestLanguage: "en",
          }),
        });
        if (!res.ok) throw new Error(`${res.status} ${res.statusText} for EURES ${cc} page ${page}`);
        list = ((await res.json()) as { jvs?: EuresJob[] }).jvs ?? [];
      } catch (e) {
        // One bad page is skipped; a site that keeps failing (or refuses us) ends the source.
        if (++failed >= 5) throw e;
        o.log?.(`EURES: ${e instanceof Error ? e.message : e}`);
        continue;
      }
      const jobs = list.filter((j) => !seen.has(j.id)).map((j) => mapEures(j, cc)).filter((j): j is Job => !!j);
      for (const j of list) seen.add(j.id);
      n += jobs.length;
      if (jobs.length) yield jobs;
      if (list.length < SIZE) break;
    }
    got.push(`${cc} ${n}`);
  }
  o.log?.(`EURES: read ${got.join(", ")}`);
}
