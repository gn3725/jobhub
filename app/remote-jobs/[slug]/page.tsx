// "Remote Python jobs", "Work from home jobs in India": one page per field, skill or country with remote openings.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Listing from "@/components/Listing";
import { facetStats, searchJobs, type Filters } from "@/lib/store";
import { monthYear, pageMeta } from "@/lib/meta";
import { abs } from "@/lib/site";
import { countryPath, rolePath } from "@/lib/seo";
import { skillSlug } from "@/lib/skills";
import { facetPath, MIN_LANDING_JOBS } from "@/lib/landing";
import { theCountry, REMOTE_BASE, remoteDescription, remoteFind, remoteHeading, remoteIndex, remoteLinks, remotePath, remoteTitle, type RemotePage } from "@/lib/remote";

type Props = { params: Promise<{ slug: string }> };
export const revalidate = 21600;
// Rendered on first visit, then cached for 6 hours (jobs change weekly).
export async function generateStaticParams() {
  return [];
}

/** The page's own filter: the field, skill or country, always remote. */
const facetOf = (p: RemotePage): Record<string, string> => (p.kind === "role" ? { role: p.name } : p.kind === "skill" ? { skill: p.name } : { country: p.name });
const filtersOf = (p: RemotePage): Filters => ({ mode: "Remote", ...facetOf(p) });
/** What people type for this page, beyond the title. */
function keywordsOf(p: RemotePage): string[] {
  if (p.kind === "country") {
    const c = p.name;
    return [`work from home jobs in ${c}`, `remote jobs in ${c}`, `online jobs in ${c}`, `work from home jobs ${c}`, `remote jobs ${c}`, `wfh jobs ${c}`, `home based jobs in ${c}`];
  }
  return [`work from home ${p.name} jobs`, `${p.name} remote jobs`, `remote ${p.name} jobs worldwide`, `${p.name} jobs work from anywhere`, `online ${p.name} jobs`];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = remoteFind(await remoteIndex(), (await params).slug);
  if (!page) return { title: "Not found", robots: { index: false } };
  const stats = await facetStats(filtersOf(page), page.count);
  return pageMeta({
    title: remoteTitle(page, page.count, monthYear()),
    description: remoteDescription(page, page.count, stats.companies.map((c) => c.name)),
    path: remotePath(page),
    keywords: [remoteHeading(page), ...keywordsOf(page)],
    noindex: page.count < MIN_LANDING_JOBS,
  });
}

export default async function RemoteFacetPage({ params }: Props) {
  const ix = await remoteIndex();
  const page = remoteFind(ix, (await params).slug);
  if (!page) notFound();
  const filters = filtersOf(page);
  const total = page.count;
  const [{ jobs }, stats] = await Promise.all([searchJobs({ ...filters, limit: 60, count: false }), facetStats(filters, total)]);
  if (!total || !jobs.length) notFound();
  const path = remotePath(page);
  const heading = remoteHeading(page);
  const firms = stats.companies.slice(0, 3).map((c) => c.name);
  const intro = [
    page.kind === "country"
      ? `${total.toLocaleString("en")} remote ${total === 1 ? "job" : "jobs"} in ${theCountry(page.name)} you can do from home, checked every week.`
      : `${total.toLocaleString("en")} remote ${page.name} ${total === 1 ? "job" : "jobs"} you can do from home, checked every week.`,
    firms.length ? `${firms.join(", ")} ${firms.length > 1 ? "are" : "is"} hiring the most.` : "",
    "Check each posting for the countries or time zones it accepts, then apply directly with the employer.",
  ].filter(Boolean).join(" ");
  const boardParams = new URLSearchParams({ mode: "Remote", ...(page.kind === "skill" ? { q: page.name } : facetOf(page)) });
  const of = (kind: RemotePage["kind"]) => ix.filter((p) => p.kind === kind && p.slug !== page.slug);
  const KIND_TITLE = { role: "Remote jobs by field", skill: "Remote jobs by skill", country: "Work from home jobs by country" } as const;
  const OTHER_TITLE = { role: "Other remote fields", skill: "Other remote skills", country: "Work from home jobs in other countries" } as const;
  const kinds = (["role", "skill", "country"] as const).filter((k) => k !== page.kind);
  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: heading,
      url: abs(path),
      description: remoteDescription(page, total, stats.companies.map((c) => c.name)),
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: total,
        itemListElement: jobs.slice(0, 20).map((j, i) => ({ "@type": "ListItem", position: i + 1, url: abs(`/jobs/${encodeURIComponent(j.id)}`), name: `${j.title} at ${j.company}` })),
      },
    },
  ];
  const extra = (
    <div className="landing-facts">
      {stats.companies.length > 0 && (
        <>
          <h2 className="browse-h">Who is hiring remotely</h2>
          <ul className="browse-grid">
            {stats.companies.map((c) => (
              <li key={c.name}>
                <a href={`/?${new URLSearchParams({ mode: "Remote", q: [page.kind === "skill" ? page.name : "", c.name].filter(Boolean).join(" "), ...(page.kind === "skill" ? {} : facetOf(page)) })}`}>
                  {c.name}<em>{c.count.toLocaleString("en")}</em>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="landing-learn">
        Want onsite or hybrid roles too? See{" "}
        <Link href={page.kind === "role" ? rolePath(page.name) : page.kind === "country" ? countryPath(page.name) : facetPath({ skill: page.name })}>
          all {page.kind === "country" ? `jobs in ${theCountry(page.name)}` : `${page.name} jobs`}
        </Link>
        {page.kind === "skill" && <> and <Link href={`/skills/${skillSlug(page.name)}`}>free places to learn {page.name}</Link></>}.
      </p>
    </div>
  );
  return (
    <Listing
      title={heading}
      intro={intro}
      crumbs={[{ name: "Jobs", path: "/jobs" }, { name: "Remote", path: REMOTE_BASE }, { name: page.name, path }]}
      jobs={jobs}
      total={total}
      filterHref={`/?${boardParams}`}
      extra={extra}
      feed={{ mode: "Remote", ...facetOf(page) }}
      ld={ld}
      related={[{ title: OTHER_TITLE[page.kind], links: remoteLinks(of(page.kind), 40) }, ...kinds.map((k) => ({ title: KIND_TITLE[k], links: remoteLinks(of(k), 24) }))]}
    />
  );
}
