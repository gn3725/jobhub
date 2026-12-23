import type { Metadata } from "next";
import { monthYear, openings, pageMeta } from "@/lib/meta";
import { notFound } from "next/navigation";
import Listing from "@/components/Listing";
import { searchJobs } from "@/lib/store";
import { countryCounts, countryFromSlug, countryLinks, roleCounts, roleLinks } from "@/lib/browse";
import { countryPath } from "@/lib/seo";
import { COUNTRIES } from "@/lib/places";
import { byWhat, landingIndex, MIN_LANDING_JOBS, regionWord, topCities, topRegions } from "@/lib/landing";
import { remoteFor, remoteHeading, remoteIndex, remotePath } from "@/lib/remote";
import { levelIndex, levelLinks } from "@/lib/levelpages";

type Props = { params: Promise<{ country: string }> };
// Landing pages re-render every 6 hours (jobs change weekly); thousands of them re-rendering hourly loaded the database.
export const revalidate = 21600;
// Rendered on first visit, then cached for an hour.
export async function generateStaticParams() {
  return [];
}

const heading = (c: string) => (COUNTRIES.has(c) ? `Jobs in ${c}` : `${c} jobs`);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const country = await countryFromSlug((await params).country);
  if (!country) return { title: "Not found" };
  // Country counts are cached with the site overview, so this doesn't count the jobs table again.
  const total = (await countryCounts(1)).find((c) => c.name === country)?.count ?? (await searchJobs({ country, limit: 1 })).total;
  const path = countryPath(country);
  const inC = COUNTRIES.has(country) ? `in ${country}` : `for ${country}`;
  const title = `${heading(country)}: ${openings(total)} (${monthYear()})`;
  const description = `Find ${total.toLocaleString("en")} open jobs ${inC}: IT, engineering, data, healthcare, sales, marketing, finance and more. Remote, hybrid and onsite roles, updated weekly. Apply directly with the employer.`;
  return pageMeta({ title, description, path, keywords: [heading(country), `${country} jobs`, `jobs in ${country}`, `vacancies in ${country}`, `latest jobs ${country}`, `remote jobs ${country}`, `hiring in ${country}`] });
}

export default async function CountryPage({ params }: Props) {
  const country = await countryFromSlug((await params).country);
  if (!country) notFound();
  const [{ total, jobs }, countries, roles, ix, remote, levels] = await Promise.all([searchJobs({ country, limit: 60 }), countryCounts(), roleCounts(), landingIndex(), remoteIndex(), levelIndex()]);
  if (!total) notFound();
  const rp = remoteFor(remote, "country", country);
  const wfh = rp && rp.count >= MIN_LANDING_JOBS ? [{ name: remoteHeading(rp), href: remotePath(rp), count: rp.count }] : [];
  return (
    <Listing
      title={heading(country)}
      intro={`Openings ${COUNTRIES.has(country) ? `in ${country}` : `open to people in ${country}`}, onsite, hybrid and remote, updated every week. Each one links to the employer's posting, so you apply directly.`}
      crumbs={[{ name: "Jobs", path: "/jobs" }, { name: country, path: countryPath(country) }]}
      jobs={jobs}
      total={total}
      filterHref={`/?country=${encodeURIComponent(country)}`}
      feed={{ country }}
      related={[
        { title: `Jobs by city in ${country}`, links: topCities(ix, country, 40) },
        { title: `Jobs by ${regionWord(country)} in ${country}`, links: topRegions(ix, country) },
        { title: `Jobs by field in ${country}`, links: [...wfh, ...levelLinks(levels, { country }), ...byWhat(ix, "role", { country })] },
        { title: `Skills in demand in ${country}`, links: byWhat(ix, "skill", { country }) },
        { title: "Jobs by field worldwide", links: roleLinks(roles) },
        { title: "Other countries", links: countryLinks(countries.filter((c) => c.name !== country).slice(0, 24)) },
      ]}
    />
  );
}
