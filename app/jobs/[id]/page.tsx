import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import JobCard from "@/components/JobCard";
import { getJob, prerenderIds, similarJobs } from "@/lib/store";
import stats from "@/data/skill-stats.json";
import { skillSlug, trends, type SkillStats } from "@/lib/skills";

// Skills that have their own page this month; others link to the skills overview.
const TRACKED = new Set(trends(stats as unknown as SkillStats).rows.map((r) => r.name));
import { ago, brandColor, where } from "@/lib/format";
import { BRAND } from "@/lib/brand";
import { breadcrumbLd, countryPath, HEADINGS, jobPostingLd, ldJson, rolePath } from "@/lib/seo";
import { AD_SLOTS } from "@/lib/site";
import { pageMeta } from "@/lib/meta";
import AdSlot from "@/components/AdSlot";
import ShareButtons from "@/components/ShareButtons";
import { shareText } from "@/lib/share";
import { jobLinks, landingIndex } from "@/lib/landing";

type Props = { params: Promise<{ id: string }> };

// The newest openings are built ahead of time; any other job page renders on its first visit and is cached for an hour.
export const revalidate = 3600;
export const dynamicParams = true;

export async function generateStaticParams() {
  return (await prerenderIds()).map((id) => ({ id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const job = await getJob((await params).id);
  if (!job) return { title: "Opening not found" };
  const path = `/jobs/${encodeURIComponent(job.id)}`;
  // "Data Engineer at Acme, Berlin" or "... (Remote)": the place is what people add to job searches.
  const place = job.mode === "Remote" ? "Remote" : where(job);
  const title = `${job.title} at ${job.company}${place && place !== "—" ? (job.mode === "Remote" ? " (Remote)" : `, ${place}`) : ""}${job.expiredAt ? " (closed)" : ""}`;
  const description = job.summary || `${job.company} is hiring a ${job.title} (${job.mode}, ${where(job)}).${job.pay ? ` Pay: ${job.pay}.` : ""} See the details and apply on the original posting.`;
  return pageMeta({
    title,
    description,
    path,
    type: "article",
    ownImage: true,
    keywords: [job.title, `${job.title} jobs`, job.company, `${job.company} careers`, `${job.role} jobs`, ...(job.country && job.country !== "—" ? [`jobs in ${job.country}`] : []), ...(job.mode === "Remote" ? ["remote"] : []), ...job.skills.slice(0, 6)],
    // Closed jobs stay readable but drop out of search results.
    noindex: !!job.expiredAt,
  });
}

export default async function JobPage({ params }: Props) {
  const job = await getJob((await params).id);
  if (!job) notFound();
  const [similar, more] = await Promise.all([
    similarJobs(job),
    // Links to this job's city, field and skill pages; a page without them is still fine if the counts can't load.
    landingIndex().then((ix) => jobLinks(ix, job)).catch(() => []),
  ]);
  const sourceName = job.source.replace(/\s*\((sample|Greenhouse|Lever)\)$/, "");

  // Google for Jobs markup (closed jobs carry a past validThrough so they drop out), plus breadcrumbs.
  const jsonLd = [
    ...[jobPostingLd(job)].filter(Boolean),
    breadcrumbLd([
      { name: "Jobs", path: "/jobs" },
      { name: job.role, path: rolePath(job.role) },
      ...(job.country && job.country !== "—" ? [{ name: job.country, path: countryPath(job.country) }] : []),
      { name: job.title, path: `/jobs/${encodeURIComponent(job.id)}` },
    ]),
  ];

  const path = `/jobs/${encodeURIComponent(job.id)}`;
  const share = shareText({ title: job.title, company: job.company, mode: job.mode, place: where(job) });
  const applyTo = sourceName === "Remotive" || sourceName === "Arbeitnow" || sourceName === "Adzuna" ? sourceName : job.company;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(jsonLd) }} />
      <section className="ohero ohero-job wrap">
        <div className="in">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/jobs">Jobs</Link>
            <span aria-hidden="true">/</span>
            <Link href={rolePath(job.role)}>{job.role}</Link>
            {job.country && job.country !== "—" && (
              <>
                <span aria-hidden="true">/</span>
                <Link href={countryPath(job.country)}>{job.country}</Link>
              </>
            )}
          </nav>
          <h1>{job.title}</h1>
          <p className="ohero-sub">
            <b>{job.company}</b> · {where(job)} · {job.expiredAt ? `Closed ${ago(job.expiredAt).toLowerCase()}` : `Posted ${ago(job.postedAt).toLowerCase()}`}
          </p>
          {!job.expiredAt && <ShareButtons path={path} text={share} className="share-hero" />}
        </div>
      </section>
      <section className="wrap">
        <div className="in jd">
          <div className="jd-main">
            <dl className="facts">
              <div><dt>Pay</dt><dd>{job.pay || "Not listed"}</dd></div>
              <div><dt>Workplace</dt><dd>{job.mode}</dd></div>
              <div><dt>Job type</dt><dd>{job.type}</dd></div>
              <div><dt>Category</dt><dd>{job.role}</dd></div>
            </dl>
            <article className="jd-body">
              {job.expiredAt && (
                <p className="closed-note">
                  This opening was removed from {sourceName} {ago(job.expiredAt).toLowerCase()}, so it has probably been filled. <Link href={`/?q=${encodeURIComponent(job.company)}`}>See open roles at {job.company}</Link>.
                </p>
              )}
              <h2>About the role</h2>
              <p>{job.summary || `${job.company} is hiring for this role. The full description is on ${sourceName}.`}</p>
              {(job.details ?? []).map((sec) => (
                <div key={sec.kind} className="jd-sec">
                  <h2>{HEADINGS[sec.kind]}</h2>
                  <ul>{sec.items.map((it, i) => <li key={i}>{it}</li>)}</ul>
                </div>
              ))}
              <p className="note">
                {job.details?.length ? "These are the key points from the posting." : "This is a short summary."} Read the full description on{" "}
                <a href={job.url} target="_blank" rel="noopener nofollow">{sourceName} ↗</a> before you apply.
              </p>
              {job.skills.length > 0 && (
                <>
                  <h2>Skills, and where to learn them</h2>
                  <div className="skill-links">
                    {job.skills.map((s) => (
                      <Link key={s} href={TRACKED.has(s) ? `/skills/${skillSlug(s)}` : "/skills"}>{s}<span>Learn free</span></Link>
                    ))}
                  </div>
                </>
              )}
            </article>
            {!job.expiredAt && <AdSlot slot={AD_SLOTS.article} />}
            {similar.length > 0 && (
              <>
                <h2 className="sec-title">Similar openings</h2>
                <div className="list" style={{ paddingBottom: 0 }}>{similar.map((j) => <JobCard key={j.id} job={j} />)}</div>
              </>
            )}
            {more.length > 0 && (
              <>
                <h2 className="sec-title">More jobs like this</h2>
                <ul className="browse-grid">
                  {more.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href}>{l.name}<em>{l.count.toLocaleString("en")}</em></Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
          <aside className="jd-aside">
            <div className="side">
              <span className="mark mark-lg" style={{ background: brandColor(job.company) }}>{job.company[0]}</span>
              <b className="side-co">{job.company}</b>
              <span className="muted side-where">{where(job)}</span>
              {job.expiredAt ? (
                <>
                  <span className="btn disabled" aria-disabled="true">Applications closed</span>
                  <p className="note">This posting is no longer listed. <a href={job.url} target="_blank" rel="noopener nofollow">View the old link ↗</a></p>
                </>
              ) : (
                <>
                  <a className="btn" href={job.url} target="_blank" rel="noopener nofollow">Apply on {applyTo} ↗</a>
                  <p className="note">You&apos;ll leave {BRAND.name} and apply directly on the original posting.</p>
                </>
              )}
              <dl className="kv">
                <dt>Posted</dt><dd>{ago(job.postedAt)}</dd>
                <dt>Source</dt><dd>{job.source}</dd>
                {job.lastSeen && <><dt>{job.expiredAt ? "Closed" : "Checked"}</dt><dd>{ago(job.expiredAt ?? job.lastSeen)}</dd></>}
              </dl>
            </div>
            <div className="promo-card">
              <b>Refresh your resume first</b>
              <span>Upload it and get a clean new design in a minute, or an <Link href="/resume/ats-resume-builder">ATS-friendly resume</Link> for job portals. Free, no sign-up.</span>
              <Link href="/resume">Open the free resume builder →</Link>
            </div>
            {!job.expiredAt && <AdSlot slot={AD_SLOTS.side} format="rectangle" className="ad-side" />}
          </aside>
        </div>
      </section>
    </>
  );
}
