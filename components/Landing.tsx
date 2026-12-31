// One landing page for a city or state, or a field or skill in a country, state or city ("Python jobs in Bengaluru").
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Listing from "./Listing";
import { facetStats, searchJobs } from "@/lib/store";
import { countryFromSlug, roleFromSlug } from "@/lib/browse";
import { pageMeta } from "@/lib/meta";
import { abs } from "@/lib/site";
import { countryPath, rolePath } from "@/lib/seo";
import { skillSlug } from "@/lib/skills";
import { skillGuide } from "@/lib/skillguides";
import { SkillBrief } from "./SkillGuide";
import { remoteFor, remoteHeading, remoteIndex, remotePath } from "@/lib/remote";
import {
  boardHref, byRegion, byWhat, byWhere, countOf, facetDescription, facetFaq, facetFilters, facetHeading, facetPath, facetTitle, facetWhat, facetWhere,
  facetWhereLong, landingIndex, MIN_INDEX_JOBS, MIN_LANDING_JOBS, placeAt, regionOfCity, regionWord, skillFromSlug, topCities, topRegions, type Facet, type LinkRow,
} from "@/lib/landing";

/** Turn URL slugs into a facet, or undefined when any part is unknown. */
export async function resolveFacet(s: { role?: string; skill?: string; country?: string; city?: string }): Promise<Facet | undefined> {
  const f: Facet = {};
  if (s.role) {
    const role = await roleFromSlug(s.role);
    if (!role || role === "Other") return;
    f.role = role;
  }
  if (s.skill) {
    const skill = skillFromSlug(s.skill);
    if (!skill) return;
    f.skill = skill;
  }
  if (s.country) {
    const country = await countryFromSlug(s.country);
    if (!country) return;
    f.country = country;
  }
  if (s.city) {
    if (!f.country) return;
    // The last part of the address is a city ("bengaluru") or a state ("karnataka").
    const place = placeAt(await landingIndex(), f.country, s.city);
    if (!place) return;
    Object.assign(f, place);
  }
  return f;
}

export async function landingMetadata(f: Facet | undefined): Promise<Metadata> {
  if (!f) return { title: "Not found", robots: { index: false } };
  const count = countOf(await landingIndex(), f);
  const stats = await facetStats(facetFilters(f), count);
  const what = facetWhat(f), where = facetWhere(f);
  const keywords = [
    facetHeading(f),
    where ? `${what ? `${what} ` : ""}jobs ${where}` : `${what} jobs`,
    where ? `${what ? `${what} ` : ""}vacancies in ${where}` : `${what} vacancies`,
    where ? `hiring in ${where}` : `${what} hiring`,
    `remote ${what ? `${what} ` : ""}jobs${where ? ` ${where}` : ""}`,
    ...(f.city?.spellings.filter((s) => s !== f.city!.name).map((s) => `${what ? `${what} ` : ""}jobs in ${s}`) ?? []),
  ];
  return pageMeta({
    title: facetTitle(f, count),
    description: facetDescription(f, count, stats),
    path: facetPath(f),
    keywords,
    noindex: count < MIN_INDEX_JOBS,
  });
}

/** The search board for one company's openings on this page. */
function companyHref(f: Facet, company: string) {
  const p = new URLSearchParams(boardHref(f).slice(2));
  p.set("q", [f.skill, company].filter(Boolean).join(" "));
  return `/?${p}`;
}

function crumbsOf(f: Facet, ix: Awaited<ReturnType<typeof landingIndex>>) {
  const c = [{ name: "Jobs", path: "/jobs" }];
  if (f.role) c.push({ name: f.role, path: rolePath(f.role) });
  if (f.skill) c.push({ name: f.skill, path: facetPath({ skill: f.skill }) });
  if (f.country) c.push({ name: f.country, path: f.role || f.skill ? facetPath({ role: f.role, skill: f.skill, country: f.country }) : countryPath(f.country) });
  // Jobs / India / Karnataka / Bengaluru, when the state has its own page.
  const region = f.region ?? (f.city ? regionOfCity(ix, f.city) : undefined);
  if (region && (f.region || countOf(ix, { role: f.role, skill: f.skill, country: f.country, region }) >= MIN_LANDING_JOBS)) {
    c.push({ name: region.name, path: facetPath({ role: f.role, skill: f.skill, country: f.country, region }) });
  }
  if (f.city) c.push({ name: f.city.name, path: facetPath(f) });
  return c;
}

export default async function Landing({ facet: f }: { facet: Facet | undefined }) {
  if (!f) notFound();
  const ix = await landingIndex();
  const filters = facetFilters(f);
  // The count comes from the landing index (worked out once an hour), not from counting this page's jobs again.
  // (If the index has no count for this page, count its jobs as before.)
  const known = countOf(ix, f);
  const [res, stats] = await Promise.all([searchJobs({ ...filters, limit: 60, count: !known ? undefined : false }), facetStats(filters, known || undefined)]);
  const total = known || res.total;
  const jobs = res.jobs;
  if (!total || !jobs.length) notFound();
  const what = facetWhat(f), where = facetWhere(f);
  const heading = facetHeading(f);
  const faq = facetFaq(f, total, stats);
  const path = facetPath(f);
  const guide = f.skill ? skillGuide(f.skill) : undefined;

  const related: { title: string; links: LinkRow[] }[] = [];
  const place = { country: f.country, city: f.city, region: f.region };
  if (f.region && f.country) {
    const word = regionWord(f.country);
    if (!what) {
      related.push({ title: `Cities in ${where}`, links: topCities(ix, f.country, 40, f.region.name) });
      related.push({ title: `Fields hiring in ${where}`, links: byWhat(ix, "role", place) });
      related.push({ title: `Skills in demand in ${where}`, links: byWhat(ix, "skill", place) });
      related.push({ title: `Other ${regionWord(f.country, true)} in ${f.country}`, links: topRegions(ix, f.country).filter((l) => l.href !== path) });
    } else {
      related.push({ title: `${what} jobs by city in ${where}`, links: byWhere(ix, { role: f.role, skill: f.skill }, f.country, 24, undefined, f.region.name) });
      related.push({ title: `${what} jobs in other ${word}s of ${f.country}`, links: byRegion(ix, { role: f.role, skill: f.skill }, f.country, 24, f.region.slug) });
      related.push({ title: `More jobs in ${where}`, links: [...byWhat(ix, "role", place, 12, f.role), ...byWhat(ix, "skill", place, 12, f.skill)] });
    }
  } else if (f.city) {
    if (!what) {
      related.push({ title: `Fields hiring in ${where}`, links: byWhat(ix, "role", place) });
      related.push({ title: `Skills in demand in ${where}`, links: byWhat(ix, "skill", place) });
      related.push({ title: `Other cities in ${f.country}`, links: topCities(ix, f.country).filter((l) => l.href !== path) });
    } else {
      related.push({ title: `${what} jobs in other cities in ${f.country}`, links: byWhere(ix, { role: f.role, skill: f.skill }, f.country, 24, f.city.slug) });
      related.push({ title: `More jobs in ${where}`, links: [...byWhat(ix, "role", place, 12, f.role), ...byWhat(ix, "skill", place, 12, f.skill)] });
    }
  } else if (f.country) {
    related.push({ title: `${what} jobs by city in ${f.country}`, links: byWhere(ix, { role: f.role, skill: f.skill }, f.country) });
    related.push({ title: `${what} jobs by ${regionWord(f.country)} in ${f.country}`, links: byRegion(ix, { role: f.role, skill: f.skill }, f.country) });
    related.push({ title: `${what} jobs in other countries`, links: byWhere(ix, { role: f.role, skill: f.skill }).filter((l) => l.href !== path) });
    related.push({ title: `More jobs in ${f.country}`, links: [...byWhat(ix, "role", place, 12, f.role), ...byWhat(ix, "skill", place, 12, f.skill)] });
  } else {
    // Worldwide field or skill page: the remote page first, since "remote <skill> jobs" is what many people look for.
    const rp = remoteFor(await remoteIndex(), f.role ? "role" : "skill", what);
    const remote = rp && rp.count >= MIN_LANDING_JOBS ? [{ name: remoteHeading(rp), href: remotePath(rp), count: rp.count }] : [];
    related.push({ title: `${what} jobs by country`, links: [...remote, ...byWhere(ix, { role: f.role, skill: f.skill })] });
  }

  const skillLinks = stats.skills
    .filter((s) => s.name !== f.skill)
    .slice(0, 10)
    .map((s) => {
      const g: Facet = { skill: s.name, country: f.country, city: f.city, region: f.region };
      const href = countOf(ix, g) >= MIN_LANDING_JOBS ? facetPath(g) : null;
      return { ...s, href };
    });

  const intro = [
    `${total.toLocaleString("en")} open ${what ? `${what} ` : ""}${total === 1 ? "job" : "jobs"}${where ? ` in ${facetWhereLong(f)}` : " worldwide"}, updated every week.`,
    stats.companies.length ? `${stats.companies.slice(0, 3).map((c) => c.name).join(", ")} ${stats.companies.length > 1 ? "are" : "is"} hiring the most.` : "",
    "Each one links to the employer's posting, so you apply directly.",
  ].filter(Boolean).join(" ");

  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: heading,
      url: abs(path),
      description: facetDescription(f, total, stats),
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: total,
        itemListElement: jobs.slice(0, 20).map((j, i) => ({ "@type": "ListItem", position: i + 1, url: abs(`/jobs/${encodeURIComponent(j.id)}`), name: `${j.title} at ${j.company}` })),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faq.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
    },
  ];

  const extra = (
    <div className="landing-facts">
      {stats.companies.length > 0 && (
        <>
          <h2 className="browse-h">Who is hiring</h2>
          <ul className="browse-grid">
            {stats.companies.map((c) => (
              <li key={c.name}>
                <a href={companyHref(f, c.name)}>
                  {c.name}<em>{c.count.toLocaleString("en")}</em>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
      {skillLinks.length > 0 && (
        <>
          <h2 className="browse-h">Skills these jobs ask for</h2>
          <ul className="skill-chips">
            {skillLinks.map((s) => (
              <li key={s.name}>{s.href ? <Link href={s.href}>{s.name} · {s.count}</Link> : <span>{s.name} · {s.count}</span>}</li>
            ))}
          </ul>
        </>
      )}
      {/* The worldwide skill page explains the skill; its country and city pages link to it, so the text isn't repeated on thousands of pages. */}
      {f.skill && guide && !f.country && <SkillBrief name={f.skill} guide={guide} />}
      {f.skill && !(guide && !f.country) && (
        <p className="landing-learn">
          New to {f.skill}? See <Link href={`/skills/${skillSlug(f.skill)}`}>what {f.skill} is, how to learn it and common interview questions</Link>.
        </p>
      )}
      <h2 className="browse-h">Questions</h2>
      <div className="faq">
        {faq.map((x) => (
          <div key={x.q}>
            <h3>{x.q}</h3>
            <p>{x.a}</p>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <Listing
      title={heading}
      intro={intro}
      crumbs={crumbsOf(f, ix)}
      jobs={jobs}
      total={total}
      filterHref={boardHref(f)}
      feed={{ role: f.role, skill: f.skill, country: f.country, place: f.city?.name ?? f.region?.name }}
      related={related}
      extra={extra}
      ld={ld}
    />
  );
}
