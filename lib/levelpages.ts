// The list of internship and entry-level pages, from one grouped count per level (cached like the other landing pages).
import { dataVersion, dbHealthy, levelRows } from "./store";
import { memo } from "./memo";
import { COUNTRIES } from "./places";
import { slugify } from "./seo";
import { MIN_LANDING_JOBS } from "./landing";
import { LEVELS, levelHeading, levelPath, type Level, type LevelPage } from "./level";

/** One worldwide page per level (all jobs, any place) plus one per real country, biggest first. */
export function buildLevelIndex(rows: { level: Level; country: string; n: number }[]): LevelPage[] {
  const out: LevelPage[] = [];
  for (const level of LEVELS) {
    const mine = rows.filter((r) => r.level === level && r.n > 0);
    const total = mine.reduce((a, r) => a + r.n, 0);
    if (total) out.push({ level, slug: "", count: total });
    for (const r of mine) if (COUNTRIES.has(r.country)) out.push({ level, country: r.country, slug: `in-${slugify(r.country)}`, count: r.n });
  }
  return out.sort((a, b) => Number(!!a.country) - Number(!!b.country) || b.count - a.count || (a.country ?? "").localeCompare(b.country ?? ""));
}

/**
 * Rebuilt when the weekly crawl changes the jobs (or once a day at most), like the other landing page counts.
 * An empty list (indexes not made yet) is not kept, so the pages appear within minutes of the crawl creating them.
 */
export const levelIndex: () => Promise<LevelPage[]> = memo(86_400_000, () => levelRows().then(buildLevelIndex), (v) => v.length > 0 && dbHealthy(), dataVersion);

export const levelFind = (ix: LevelPage[], level: Level, slug = "") => ix.find((p) => p.level === level && p.slug === slug);
export const levelIndexable = (ix: LevelPage[]) => ix.filter((p) => p.count >= MIN_LANDING_JOBS);
/** Links to a level's country pages (or every level's page for one country), biggest first. */
export const levelLinks = (ix: LevelPage[], f: { level?: Level; country?: string; worldwide?: boolean }, n = 40) =>
  levelIndexable(ix)
    .filter((p) => (!f.level || p.level === f.level) && (f.country ? p.country === f.country : f.worldwide ? !p.country : !!p.country))
    .slice(0, n)
    .map((p) => ({ name: levelHeading(p.level, p.country), href: levelPath(p), count: p.count }));
