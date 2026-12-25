import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import Link from "next/link";
import { getOverview, searchJobs } from "@/lib/store";
import { countryCounts, countryLinks, roleCounts, roleLinks } from "@/lib/browse";
import { breadcrumbLd, ldJson } from "@/lib/seo";
import AdSlot from "@/components/AdSlot";
import { AD_SLOTS } from "@/lib/site";
import { BRAND } from "@/lib/brand";
import { countOf, facetPath, landingIndex, MIN_LANDING_JOBS, topCities } from "@/lib/landing";
import { ALL_SKILLS } from "@/lib/skills";

import { levelIndex, levelLinks } from "@/lib/levelpages";
export const revalidate = 3600;

// The count comes from the cached site overview, so the title costs no extra query.
export async function generateMetadata(): Promise<Metadata> {
  const o = await getOverview().catch(() => null);
  const n = o?.open ? `${o.open.toLocaleString("en")} ` : "";
  return pageMeta({
    title: `Browse ${n}open jobs by country, city, field and skill`,
    description: `Browse ${n}open jobs${o?.countryCount ? ` in ${o.countryCount} countries` : " worldwide"} by country, city, field and skill: IT, engineering, data and AI, healthcare, sales, marketing and more. Remote and onsite, updated weekly.`,
    path: "/jobs",
    keywords: ["jobs by country", "jobs by city", "jobs by field", "engineering jobs", "data jobs", "healthcare jobs", "marketing jobs", "sales jobs"],
  });
}

export default async function BrowsePage() {
  const [overview, roles, countries, remote, ix, levels] = await Promise.all([getOverview(), roleCounts(), countryCounts(), searchJobs({ mode: "Remote", limit: 1 }), landingIndex(), levelIndex()]);
  const cities = topCities(ix, undefined, 48);
  const skills = ALL_SKILLS.map((skill) => ({ name: `${skill} jobs`, href: facetPath({ skill }), count: countOf(ix, { skill }) }))
    .filter((s) => s.count >= MIN_LANDING_JOBS)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 36);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(breadcrumbLd([{ name: "Jobs", path: "/jobs" }])) }} />
      <section className="ohero wrap">
        <div className="in">
          <h1>Browse {overview.open.toLocaleString("en")} open jobs</h1>
          <p>
            {BRAND.name} lists open jobs in {overview.countryCount} countries, updated every week. Pick a field or a country, or <Link href="/">search everything</Link>.
          </p>
        </div>
      </section>
      <section className="wrap">
        <div className="in">
          <h2 className="browse-h">By field</h2>
          <ul className="browse-grid">
            <li><Link href="/remote-jobs">Remote jobs<em>{remote.total.toLocaleString("en")}</em></Link></li>
            {levelLinks(levels, { worldwide: true }).map((l) => <li key={l.href}><Link href={l.href}>{l.name}<em>{l.count.toLocaleString("en")}</em></Link></li>)}
            {roleLinks(roles).map((l) => <li key={l.href}><Link href={l.href}>{l.name}<em>{l.count.toLocaleString("en")}</em></Link></li>)}
          </ul>
          <AdSlot slot={AD_SLOTS.feed} />
          <h2 className="browse-h">By country and region</h2>
          <ul className="browse-grid">
            {countryLinks(countries).map((l) => <li key={l.href}><Link href={l.href}>{l.name}<em>{l.count.toLocaleString("en")}</em></Link></li>)}
          </ul>
          {cities.length > 0 && (
            <>
              <h2 className="browse-h">By city</h2>
              <ul className="browse-grid">
                {cities.map((l) => <li key={l.href}><Link href={l.href}>{l.name}<em>{l.count.toLocaleString("en")}</em></Link></li>)}
              </ul>
            </>
          )}
          {skills.length > 0 && (
            <>
              <h2 className="browse-h">By skill</h2>
              <ul className="browse-grid">
                {skills.map((l) => <li key={l.href}><Link href={l.href}>{l.name}<em>{l.count.toLocaleString("en")}</em></Link></li>)}
              </ul>
            </>
          )}
        </div>
      </section>
    </>
  );
}
