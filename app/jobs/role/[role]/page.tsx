import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import { notFound } from "next/navigation";
import Listing from "@/components/Listing";
import { searchJobs } from "@/lib/store";
import { countryCounts, countryLinks, roleCounts, roleFromSlug, roleLinks, roleTitle } from "@/lib/browse";
import { rolePath } from "@/lib/seo";
import { byWhere, landingIndex } from "@/lib/landing";

type Props = { params: Promise<{ role: string }> };
export const revalidate = 3600;
// Rendered on first visit, then cached for an hour.
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const role = await roleFromSlug((await params).role);
  if (!role) return { title: "Not found" };
  const { total } = await searchJobs({ role, limit: 1 });
  const path = rolePath(role);
  const description = `${total.toLocaleString("en")} open ${role === "Other" ? "" : `${role} `}jobs from company career sites and job boards worldwide, remote and onsite, updated daily. Apply on the original posting.`;
  return pageMeta({ title: roleTitle(role), description, path, keywords: [roleTitle(role), `remote ${role} jobs`, `${role} careers`, `${role} openings`] });
}

export default async function RolePage({ params }: Props) {
  const role = await roleFromSlug((await params).role);
  if (!role) notFound();
  const [{ total, jobs }, roles, countries, ix] = await Promise.all([searchJobs({ role, limit: 60 }), roleCounts(), countryCounts(), landingIndex()]);
  if (!total) notFound();
  return (
    <Listing
      title={roleTitle(role)}
      intro={`Open ${role === "Other" ? "" : `${role.toLowerCase()} `}roles from company career pages and job boards around the world, checked every day. Each one links to the original posting so you apply directly with the employer.`}
      crumbs={[{ name: "Jobs", path: "/jobs" }, { name: role, path: rolePath(role) }]}
      jobs={jobs}
      total={total}
      filterHref={`/?role=${encodeURIComponent(role)}`}
      related={[
        { title: `${role} jobs by country`, links: role === "Other" ? [] : byWhere(ix, { role }, undefined, 40) },
        { title: "Other fields", links: roleLinks(roles.filter((r) => r.name !== role)) },
        { title: "Jobs by country", links: countryLinks(countries.slice(0, 24)) },
      ]}
    />
  );
}
