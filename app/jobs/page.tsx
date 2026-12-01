import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import Link from "next/link";
import { getOverview, searchJobs } from "@/lib/store";
import { countryCounts, countryLinks, roleCounts, roleLinks } from "@/lib/browse";
import { breadcrumbLd, ldJson } from "@/lib/seo";
import AdSlot from "@/components/AdSlot";
import { AD_SLOTS } from "@/lib/site";
import { BRAND } from "@/lib/brand";

export const revalidate = 3600;

export const metadata: Metadata = pageMeta({
  title: "Browse jobs by country and field",
  description: "Browse open jobs worldwide by country and by field: engineering, data and AI, design, product, marketing, sales and more. Remote and onsite, updated daily.",
  path: "/jobs",
  keywords: ["jobs by country", "jobs by field", "engineering jobs", "data jobs", "design jobs", "marketing jobs", "sales jobs"],
});

export default async function BrowsePage() {
  const [overview, roles, countries, remote] = await Promise.all([getOverview(), roleCounts(), countryCounts(), searchJobs({ mode: "Remote", limit: 1 })]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(breadcrumbLd([{ name: "Jobs", path: "/jobs" }])) }} />
      <section className="ohero wrap">
        <div className="in">
          <h1>Browse {overview.open.toLocaleString("en")} open jobs</h1>
          <p>
            {BRAND.name} checks company career pages and job boards in {overview.countryCount} countries every day. Pick a field or a country, or <Link href="/">search everything</Link>.
          </p>
        </div>
      </section>
      <section className="wrap">
        <div className="in">
          <h2 className="browse-h">By field</h2>
          <ul className="browse-grid">
            <li><Link href="/remote-jobs">Remote jobs<em>{remote.total.toLocaleString("en")}</em></Link></li>
            {roleLinks(roles).map((l) => <li key={l.href}><Link href={l.href}>{l.name}<em>{l.count.toLocaleString("en")}</em></Link></li>)}
          </ul>
          <AdSlot slot={AD_SLOTS.feed} />
          <h2 className="browse-h">By country and region</h2>
          <ul className="browse-grid">
            {countryLinks(countries).map((l) => <li key={l.href}><Link href={l.href}>{l.name}<em>{l.count.toLocaleString("en")}</em></Link></li>)}
          </ul>
        </div>
      </section>
    </>
  );
}
