// Remote landing pages by field and by skill: /remote-jobs/data-ai ("Remote Data & AI jobs"), /remote-jobs/python ("Remote Python jobs").
// People search "remote <job> jobs" far more than plain "remote jobs", so each field and skill with enough remote openings gets a page.
// Each country gets one too: /remote-jobs/in-india ("Work from home jobs in India"), one of the most searched job phrases.
import { dbHealthy, remoteRows } from "./store";
import { memo } from "./memo";
import { slugify } from "./seo";
import { COUNTRIES } from "./places";
import { ALL_SKILLS, skillSlug } from "./skills";
import { MIN_LANDING_JOBS } from "./landing";

export const REMOTE_BASE = "/remote-jobs";

export type RemoteKind = "role" | "skill" | "country";
export interface RemotePage {
  kind: RemoteKind;
  name: string;
  slug: string;
  count: number;
}

const SKILLS = new Set(ALL_SKILLS);

/** Fields first, then skills; a skill whose slug is taken by a field is left out so every address means one thing. */
export function buildRemoteIndex(rows: { roles: { key: string; n: number }[]; skills: { key: string; n: number }[]; countries?: { key: string; n: number }[] }): RemotePage[] {
  const out: RemotePage[] = [];
  const taken = new Set<string>();
  for (const r of rows.roles) {
    if (r.key === "Other" || !r.n) continue;
    const slug = slugify(r.key);
    if (!slug || taken.has(slug)) continue;
    taken.add(slug);
    out.push({ kind: "role", name: r.key, slug, count: r.n });
  }
  for (const r of rows.skills) {
    if (!SKILLS.has(r.key) || !r.n) continue;
    const slug = skillSlug(r.key);
    if (!slug || taken.has(slug)) continue;
    taken.add(slug);
    out.push({ kind: "skill", name: r.key, slug, count: r.n });
  }
  // "in-" keeps country addresses apart from field and skill ones (/remote-jobs/in-india).
  for (const r of rows.countries ?? []) {
    if (!COUNTRIES.has(r.key) || !r.n) continue;
    out.push({ kind: "country", name: r.key, slug: `in-${slugify(r.key)}`, count: r.n });
  }
  return out.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Remote pages, rebuilt at most once an hour (the old list is served while it rebuilds). */
export const remoteIndex: () => Promise<RemotePage[]> = memo(3600_000, () => remoteRows().then(buildRemoteIndex), dbHealthy);

export const remotePath = (p: { slug: string }) => `${REMOTE_BASE}/${p.slug}`;
export const remoteFind = (ix: RemotePage[], slug: string) => ix.find((p) => p.slug === slug);
export const remoteFor = (ix: RemotePage[], kind: RemoteKind, name: string) => ix.find((p) => p.kind === kind && p.name === name);
/** Pages with enough openings to be linked, indexed and put in the sitemap. */
export const remoteIndexable = (ix: RemotePage[]) => ix.filter((p) => p.count >= MIN_LANDING_JOBS);

/** "India", "the United States": country names that read with "the" in a sentence. */
export const theCountry = (c: string) => (/^(United |Netherlands$|Philippines$|UAE$|Czech Republic$|Dominican Republic$|Bahamas$|Maldives$)/.test(c) ? `the ${c}` : c);

/** "Remote Python jobs", "Remote Data & AI jobs", "Work from home jobs in India" */
export const remoteHeading = (p: { name: string; kind?: RemoteKind }) => (p.kind === "country" ? `Work from home jobs in ${theCountry(p.name)}` : `Remote ${p.name} jobs`);

/** Search title: "Remote Python jobs: 1,204 work from home openings (Dec 2026)", "Work from home jobs in India: 312 remote openings (Dec 2026)" */
export function remoteTitle(p: { name: string; kind?: RemoteKind }, count: number, month: string): string {
  const n = `${count.toLocaleString("en")} ${p.kind === "country" ? "remote" : "work from home"} ${count === 1 ? "opening" : "openings"}`;
  return `${remoteHeading(p)}: ${n} (${month})`;
}

/** Meta description from the page's own numbers, so no two pages read the same. */
export function remoteDescription(p: { name: string; kind: string }, count: number, companies: string[]): string {
  const firms = companies.slice(0, 3);
  const at = firms.length ? ` at ${firms.length < 2 ? firms[0] : `${firms.slice(0, -1).join(", ")} and ${firms[firms.length - 1]}`}${companies.length > 3 ? " and more" : ""}` : "";
  const what = p.kind === "skill" ? `jobs that ask for ${p.name}` : p.kind === "country" ? `jobs in ${theCountry(p.name)}` : `${p.name} jobs`;
  return `${count.toLocaleString("en")} remote and work-from-home ${what}${at}. Updated weekly. Apply directly with the employer.`;
}

/** Links to remote pages, biggest first. */
export const remoteLinks = (pages: RemotePage[], n = 40) =>
  remoteIndexable(pages).slice(0, n).map((p) => ({ name: remoteHeading(p), href: remotePath(p), count: p.count }));
