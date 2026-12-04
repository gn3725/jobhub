import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import { notFound } from "next/navigation";
import Listing from "@/components/Listing";
import { searchJobs } from "@/lib/store";
import { countryCounts, countryFromSlug, countryLinks, roleCounts, roleLinks } from "@/lib/browse";
import { countryPath } from "@/lib/seo";
import { COUNTRIES } from "@/lib/places";
import { byWhat, landingIndex, regionWord, topCities, topRegions } from "@/lib/landing";

type Props = { params: Promise<{ country: string }> };
export const revalidate = 3600;
// Rendered on first visit, then cached for an hour.
export async function generateStaticParams() {
  return [];
}

const heading = (c: string) => (COUNTRIES.has(c) ? `Jobs in ${c}` : `${c} jobs`);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const country = await countryFromSlug((await params).country);
  if (!country) return { title: "Not found" };
  const { total } = await searchJobs({ country, limit: 1 });
  const path = countryPath(country);
  const description = `${total.toLocaleString("en")} open jobs ${COUNTRIES.has(country) ? `in ${country}` : `for ${country}`}: engineering, data, design, marketing, sales and more, from career sites and job boards, updated daily.`;
  return pageMeta({ title: heading(country), description, path, keywords: [heading(country), `${country} jobs`, `jobs in ${country}`, `remote jobs ${country}`, `hiring in ${country}`] });
}

export default async function CountryPage({ params }: Props) {
  const country = await countryFromSlug((await params).country);
  if (!country) notFound();
  const [{ total, jobs }, countries, roles, ix] = await Promise.all([searchJobs({ country, limit: 60 }), countryCounts(), roleCounts(), landingIndex()]);
  if (!total) notFound();
  return (
    <Listing
      title={heading(country)}
      intro={`Openings ${COUNTRIES.has(country) ? `in ${country}` : `open to people in ${country}`}, onsite, hybrid and remote, gathered daily from company career pages and job boards. Apply on the original posting.`}
      crumbs={[{ name: "Jobs", path: "/jobs" }, { name: country, path: countryPath(country) }]}
      jobs={jobs}
      total={total}
      filterHref={`/?country=${encodeURIComponent(country)}`}
      related={[
        { title: `Jobs by city in ${country}`, links: topCities(ix, country, 40) },
        { title: `Jobs by ${regionWord(country)} in ${country}`, links: topRegions(ix, country) },
        { title: `Jobs by field in ${country}`, links: byWhat(ix, "role", { country }) },
        { title: `Skills in demand in ${country}`, links: byWhat(ix, "skill", { country }) },
        { title: "Jobs by field worldwide", links: roleLinks(roles) },
        { title: "Other countries", links: countryLinks(countries.filter((c) => c.name !== country).slice(0, 24)) },
      ]}
    />
  );
}
