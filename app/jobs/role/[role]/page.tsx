import type { Metadata } from "next";
import { monthYear, openings, pageMeta } from "@/lib/meta";
import { notFound } from "next/navigation";
import Listing from "@/components/Listing";
import { searchJobs } from "@/lib/store";
import { countryCounts, countryLinks, roleCounts, roleFromSlug, roleLinks, roleTitle } from "@/lib/browse";
import { rolePath } from "@/lib/seo";
import { byWhere, landingIndex, MIN_LANDING_JOBS } from "@/lib/landing";
import { remoteFor, remoteHeading, remoteIndex, remotePath } from "@/lib/remote";

type Props = { params: Promise<{ role: string }> };
// Landing pages re-render every 6 hours (jobs change weekly); thousands of them re-rendering hourly loaded the database.
export const revalidate = 21600;
// Rendered on first visit, then cached for an hour.
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const role = await roleFromSlug((await params).role);
  if (!role) return { title: "Not found" };
  // The field counts are cached, so this doesn't count the jobs table again for every page view.
  const total = (await roleCounts()).find((r) => r.name === role)?.count ?? (await searchJobs({ role, limit: 1 })).total;
  const path = rolePath(role);
  const what = role === "Other" ? "" : `${role} `;
  const title = `${role === "Other" ? "Jobs in other fields" : `${role} jobs`}: ${openings(total)} worldwide (${monthYear()})`;
  const description = `Find ${total.toLocaleString("en")} open ${what}jobs worldwide: remote, hybrid and onsite roles at companies hiring now. See pay, skills and job details, then apply directly with the employer. Updated weekly.`;
  return pageMeta({ title, description, path, keywords: [roleTitle(role), `${role} jobs near me`, `remote ${role} jobs`, `${role} vacancies`, `${role} careers`, `${role} openings`, `${role} hiring now`] });
}

export default async function RolePage({ params }: Props) {
  const role = await roleFromSlug((await params).role);
  if (!role) notFound();
  const [{ total, jobs }, roles, countries, ix, remote] = await Promise.all([searchJobs({ role, limit: 60 }), roleCounts(), countryCounts(), landingIndex(), remoteIndex()]);
  if (!total) notFound();
  const rp = remoteFor(remote, "role", role);
  const remoteLink = rp && rp.count >= MIN_LANDING_JOBS ? [{ name: remoteHeading(rp), href: remotePath(rp), count: rp.count }] : [];
  return (
    <Listing
      title={roleTitle(role)}
      intro={`Open ${role === "Other" ? "" : `${role.toLowerCase()} `}roles around the world, checked every week. Each one links to the employer's posting, so you apply directly.`}
      crumbs={[{ name: "Jobs", path: "/jobs" }, { name: role, path: rolePath(role) }]}
      jobs={jobs}
      total={total}
      filterHref={`/?role=${encodeURIComponent(role)}`}
      feed={{ role }}
      related={[
        { title: `${role} jobs by country`, links: role === "Other" ? [] : [...remoteLink, ...byWhere(ix, { role }, undefined, 40)] },
        { title: "Other fields", links: roleLinks(roles.filter((r) => r.name !== role)) },
        { title: "Jobs by country", links: countryLinks(countries.slice(0, 24)) },
      ]}
    />
  );
}
