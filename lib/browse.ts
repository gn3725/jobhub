// Data for the browse pages (/jobs, /jobs/role/*, /jobs/in/*, /remote-jobs).
import { dbHealthy, getOverview, searchJobs } from "./store";
import { memo } from "./memo";
import { COUNTRIES } from "./places";
import { countryPath, rolePath, slugify } from "./seo";

/** Countries with at least this many open jobs are listed on /jobs and in the sitemap (any country with an open job has a page). */
export const MIN_COUNTRY_JOBS = 3;

/** Open jobs per field: one count per field, so kept for 10 minutes (not kept if the database failed meanwhile). */
export const roleCounts = memo(
  10 * 60_000,
  async () => {
    const { roles } = await getOverview();
    const rows = await Promise.all(roles.map(async (role) => ({ name: role, count: (await searchJobs({ role, limit: 1 })).total })));
    // "Other" goes last: it is a catch-all, not a field people look for.
    return rows.filter((r) => r.count > 0).sort((a, b) => Number(a.name === "Other") - Number(b.name === "Other") || b.count - a.count);
  },
  dbHealthy,
);

export async function countryCounts(min = MIN_COUNTRY_JOBS) {
  const { countries } = await getOverview();
  return countries.filter((c) => c.count >= min && c.name !== "—");
}

/** "Engineering jobs", or "Jobs in other fields" for the catch-all. */
export const roleTitle = (role: string) => (role === "Other" ? "Jobs in other fields" : `${role} jobs`);
export const roleLinks = (rows: { name: string; count: number }[]) => rows.map((r) => ({ name: roleTitle(r.name), href: rolePath(r.name), count: r.count }));
export const countryLinks = (rows: { name: string; count: number }[]) =>
  rows.map((r) => ({ name: COUNTRIES.has(r.name) ? `Jobs in ${r.name}` : `${r.name} jobs`, href: countryPath(r.name), count: r.count }));

export async function roleFromSlug(slug: string) {
  return (await getOverview()).roles.find((r) => slugify(r) === slug);
}
export async function countryFromSlug(slug: string) {
  return (await countryCounts(1)).find((c) => slugify(c.name) === slug)?.name;
}
