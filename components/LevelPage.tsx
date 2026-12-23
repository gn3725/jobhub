// One page of internships or fresher/entry-level jobs, worldwide or in one country.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Listing from "./Listing";
import { facetStats, searchJobs, type Filters } from "@/lib/store";
import { monthYear, pageMeta } from "@/lib/meta";
import { abs } from "@/lib/site";
import { countryPath } from "@/lib/seo";
import { MIN_LANDING_JOBS } from "@/lib/landing";
import { LEVEL_BASE, levelDescription, levelHeading, levelKeywords, levelPath, levelTitle, theCountry, type Level, type LevelPage as Page } from "@/lib/level";
import { levelFind, levelIndex, levelLinks } from "@/lib/levelpages";

const filtersOf = (p: Page): Filters => ({ level: p.level, ...(p.country ? { country: p.country } : {}) });
const other = (l: Level): Level => (l === "intern" ? "entry" : "intern");

export async function levelMetadata(level: Level, slug = ""): Promise<Metadata> {
  const page = levelFind(await levelIndex(), level, slug);
  if (!page) return { title: "Not found", robots: { index: false } };
  const stats = await facetStats(filtersOf(page), page.count);
  return pageMeta({
    title: levelTitle(level, page.count, monthYear(), page.country),
    description: levelDescription(level, page.count, stats.companies.map((c) => c.name), page.country),
    path: levelPath(page),
    keywords: [levelHeading(level, page.country), ...levelKeywords(level, page.country)],
    noindex: page.count < MIN_LANDING_JOBS,
  });
}

export default async function LevelPage({ level, slug = "" }: { level: Level; slug?: string }) {
  const ix = await levelIndex();
  const page = levelFind(ix, level, slug);
  if (!page) notFound();
  const filters = filtersOf(page);
  const total = page.count;
  const [{ jobs }, stats] = await Promise.all([searchJobs({ ...filters, limit: 60, count: false }), facetStats(filters, total)]);
  if (!total || !jobs.length) notFound();
  const c = page.country;
  const heading = levelHeading(level, c);
  const path = levelPath(page);
  const firms = stats.companies.slice(0, 3).map((x) => x.name);
  const what = level === "intern" ? "internships and apprenticeships" : c === "India" ? "fresher and entry-level jobs" : "entry-level, graduate and junior jobs";
  const intro = [
    `${total.toLocaleString("en")} open ${what}${c ? ` in ${theCountry(c)}` : " around the world"}, checked every week.`,
    firms.length ? `${firms.join(", ")} ${firms.length > 1 ? "are" : "is"} hiring the most.` : "",
    "Each one links to the employer's posting, so you apply directly.",
  ].filter(Boolean).join(" ");
  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: heading,
      url: abs(path),
      description: levelDescription(level, total, stats.companies.map((x) => x.name), c),
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: total,
        itemListElement: jobs.slice(0, 20).map((j, i) => ({ "@type": "ListItem", position: i + 1, url: abs(`/jobs/${encodeURIComponent(j.id)}`), name: `${j.title} at ${j.company}` })),
      },
    },
  ];
  const crumbs = [{ name: "Jobs", path: "/jobs" }, { name: level === "intern" ? "Internships" : "Entry level", path: LEVEL_BASE[level] }, ...(c ? [{ name: c, path }] : [])];
  const extra = (
    <div className="landing-facts">
      {stats.companies.length > 0 && (
        <>
          <h2 className="browse-h">Who is hiring</h2>
          <ul className="browse-grid">
            {stats.companies.map((x) => (
              <li key={x.name}>
                <a href={`/?${new URLSearchParams({ q: x.name, ...(c ? { country: c } : {}) })}`}>{x.name}<em>{x.count.toLocaleString("en")}</em></a>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="landing-learn">
        Getting ready to apply? Make a fresh resume with the <Link href="/resume">free resume builder</Link> and practise with{" "}
        <Link href="/interview-questions">common interview questions</Link>.{c && <> See <Link href={countryPath(c)}>all jobs in {theCountry(c)}</Link> too.</>}
      </p>
    </div>
  );
  return (
    <Listing
      title={heading}
      intro={intro}
      crumbs={crumbs}
      jobs={jobs}
      total={total}
      filterHref={`/?${new URLSearchParams({ q: level === "intern" ? "intern" : "junior", ...(c ? { country: c } : {}) })}`}
      extra={extra}
      ld={ld}
      related={[
        { title: level === "intern" ? "Internships by country" : c === "India" || !c ? "Fresher and entry-level jobs by country" : "Entry-level jobs by country", links: levelLinks(ix, { level }).filter((l) => l.href !== path) },
        { title: level === "intern" ? "Entry-level and fresher jobs" : "Internships", links: levelLinks(ix, c ? { level: other(level), country: c } : { level: other(level), worldwide: true }) },
      ]}
    />
  );
}
