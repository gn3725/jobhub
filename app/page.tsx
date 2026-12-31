import Link from "next/link";
import JobsBoard from "@/components/JobsBoard";
import { getOverview, searchJobs } from "@/lib/store";
import stats from "@/data/skill-stats.json";
import { skillSlug, trends, type SkillStats } from "@/lib/skills";
import { pct } from "@/lib/skillfmt";
import type { Metadata } from "next";
import AdSlot from "@/components/AdSlot";
import { AD_SLOTS, SITE_DESCRIPTION } from "@/lib/site";
import { BRAND } from "@/lib/brand";
import { pageMeta } from "@/lib/meta";
import { ldJson, websiteLd } from "@/lib/seo";
import { countryCounts, countryLinks } from "@/lib/browse";
import { landingIndex, topCities } from "@/lib/landing";
import { COUNTRIES } from "@/lib/places";

// Title and description carry the live job and country counts; the overview is cached, so this costs no extra query.
export async function generateMetadata(): Promise<Metadata> {
  const o = await getOverview().catch(() => null);
  const title = `${BRAND.name}: Find jobs worldwide, remote and onsite${o?.open ? ` (${Math.floor(o.open / 1000).toLocaleString("en")}k+ openings)` : ""}`;
  const description = o?.open
    ? `Search ${o.open.toLocaleString("en")} open jobs in ${o.countryCount} countries: remote, hybrid and onsite roles at companies hiring now, updated weekly. Apply directly with the employer. Free resume builder.`
    : SITE_DESCRIPTION;
  return { ...pageMeta({ title, description, path: "/", keywords: ["jobs near me", "latest jobs", "jobs hiring now", "job vacancies"] }), title: { absolute: title } };
}

// With a database the page refreshes hourly; with data/jobs.json it updates on each deploy.
export const revalidate = 3600;

export default async function Home() {
  const [overview, first, countries, ix] = await Promise.all([getOverview(), searchJobs({ limit: 60 }), countryCounts(), landingIndex().catch(() => null)]);
  // Links to the biggest country and city pages, so people and search engines can go straight to them.
  const topCountries = countryLinks(countries.filter((c) => COUNTRIES.has(c.name)).slice(0, 16));
  const cities = ix ? topCities(ix, undefined, 24) : [];
  const top = trends(stats as unknown as SkillStats).rows.slice(0, 6);
  const max = Math.max(0.0001, ...top.map((r) => r.share));
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(websiteLd()) }} />
      <JobsBoard initial={first} overview={overview} />
      <div className="wrap"><AdSlot slot={AD_SLOTS.feed} /></div>
      <section className="wrap">
        <div className="in promos">
          {top.length > 0 && (
            <div className="promo-skills">
              <div className="promo-h">
                <h2>Trending skills</h2>
                <Link href="/skills">All skills →</Link>
              </div>
              <ul>
                {top.map((r) => (
                  <li key={r.name}>
                    <Link href={`/skills/${skillSlug(r.name)}`}>{r.name}</Link>
                    <span className="gbar"><i style={{ width: `${(100 * r.share) / max}%` }} /></span>
                    <em>{pct(r.share)}</em>
                  </li>
                ))}
              </ul>
              <p className="note">Share of this month&apos;s openings that ask for each skill, with free places to learn it.</p>
            </div>
          )}
          <div className="promo-resume">
            <span className="eyebrow">Free resume builder</span>
            <h2>A fresh resume, ready in a minute</h2>
            <p>Upload or paste your resume, pick a design, change the colours and download a PDF. No sign-up, and it stays in your browser.</p>
            <Link className="btn-light" href="/resume">Build my resume</Link>
          </div>
        </div>
      </section>
      <section className="wrap">
        <div className="in home-places">
          <h2 className="browse-h">Jobs by country</h2>
          <ul className="browse-grid">
            {topCountries.map((l) => <li key={l.href}><Link href={l.href}>{l.name}<em>{l.count.toLocaleString("en")}</em></Link></li>)}
          </ul>
          {cities.length > 0 && (
            <>
              <h2 className="browse-h">Popular cities</h2>
              <ul className="browse-grid">
                {cities.map((l) => <li key={l.href}><Link href={l.href}>{l.name}<em>{l.count.toLocaleString("en")}</em></Link></li>)}
              </ul>
            </>
          )}
          <p className="note"><Link href="/jobs">Browse every country, city, field and skill →</Link></p>
          <p className="note"><Link href="/job-market">Job market report: where the jobs are, what is remote and which skills pay most →</Link></p>
        </div>
      </section>
    </>
  );
}
