// The job market report (/job-market): our own analysis, worked out from the jobs on the site. Pure code, so it is easy to
// test; the page passes in counts that are already saved by the weekly crawl, so the report costs the database nothing.
import type { SkillStats } from "./skills";
import { COUNTRIES } from "./places";

export const REPORT_PATH = "/job-market";

type Count = { name: string; count: number };
export interface ReportInput {
  open: number;
  countries: Count[];
  roles: Count[];
  /** Open remote jobs per country and per field. */
  remote: { kind: string; name: string; count: number }[];
  /** Internship ("intern") and entry-level ("entry") jobs per country. */
  levels: { level: string; country?: string; count: number }[];
  stats: SkillStats;
}

export interface PlaceRow extends Count {
  /** Share of all open jobs, 0–100 */
  share: number;
  /** Share of this row's jobs that are remote, 0–100 */
  remote: number;
  /** Internships and entry-level jobs together */
  early: number;
}
export interface PayRow {
  name: string;
  median: number;
  /** Jobs that listed a yearly US-dollar pay range */
  jobs: number;
}
export interface Report {
  countries: PlaceRow[];
  fields: PlaceRow[];
  /** Jobs that fit none of our fields, as a share of all jobs */
  otherShare: number;
  mostRemoteCountries: PlaceRow[];
  mostRemoteFields: PlaceRow[];
  pay: PayRow[];
  remoteSkills: { name: string; remote: number; jobs: number }[];
  month: string | null;
  skillJobs: number;
}

/** Below these sizes a percentage or a median says more about chance than about the market. */
export const MIN_COUNTRY = 1000;
export const MIN_PAY_JOBS = 200;
export const MIN_SKILL_JOBS = 1000;

const share = (n: number, of: number) => (of ? Math.min(100, (100 * n) / of) : 0);

export function buildReport(d: ReportInput): Report {
  const remote = (kind: string, name: string) => d.remote.find((r) => r.kind === kind && r.name === name)?.count ?? 0;
  const early = (c: string) => d.levels.filter((l) => l.country === c).reduce((a, l) => a + l.count, 0);
  const countries = d.countries
    .filter((c) => COUNTRIES.has(c.name))
    .map((c) => ({ ...c, share: share(c.count, d.open), remote: share(remote("country", c.name), c.count), early: early(c.name) }))
    .sort((a, b) => b.count - a.count);
  const fields = d.roles
    .filter((r) => r.name !== "Other")
    .map((r) => ({ ...r, share: share(r.count, d.open), remote: share(remote("role", r.name), r.count), early: 0 }))
    .sort((a, b) => b.count - a.count);
  const month = Object.keys(d.stats.months).sort().at(-1) ?? null;
  const info = Object.entries((month && d.stats.months[month].info) || {});
  const byRemote = (a: PlaceRow, b: PlaceRow) => b.remote - a.remote;
  return {
    countries,
    fields,
    otherShare: share(d.roles.find((r) => r.name === "Other")?.count ?? 0, d.open),
    mostRemoteCountries: countries.filter((c) => c.count >= MIN_COUNTRY && c.remote > 0).sort(byRemote).slice(0, 5),
    mostRemoteFields: fields.filter((f) => f.count >= MIN_COUNTRY && f.remote > 0).sort(byRemote).slice(0, 5),
    pay: info
      .flatMap(([name, i]) => (i.payUsd && i.payUsd.jobs >= MIN_PAY_JOBS ? [{ name, median: i.payUsd.median, jobs: i.payUsd.jobs }] : []))
      .sort((a, b) => b.median - a.median || b.jobs - a.jobs),
    remoteSkills: info
      .filter(([, i]) => i.n >= MIN_SKILL_JOBS)
      .map(([name, i]) => ({ name, remote: share(i.remote, i.n), jobs: i.n }))
      .sort((a, b) => b.remote - a.remote)
      .slice(0, 8),
    month,
    skillJobs: month ? d.stats.months[month].jobs : 0,
  };
}
