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
import type { SectionKind } from "@/lib/types";
import { BRAND } from "@/lib/brand";

const HEADINGS: Record<SectionKind, string> = {
  Responsibilities: "What you'll do",
  Requirements: "What they're looking for",
  "Nice to have": "Nice to have",
  Benefits: "Benefits and perks",
};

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
  return { title: `${job.title} at ${job.company}`, description: job.summary.slice(0, 160) };
}

export default async function JobPage({ params }: Props) {
  const job = await getJob((await params).id);
  if (!job) notFound();
  const similar = await similarJobs(job);
  const sourceName = job.source.replace(/\s*\((sample|Greenhouse|Lever)\)$/, "");

  // Structured data so search engines can show the opening; it points at our page, and Apply goes to the original.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: [job.summary, ...(job.details ?? []).map((d) => `${HEADINGS[d.kind]}: ${d.items.join("; ")}`)].filter(Boolean).join("\n\n"),
    datePosted: job.postedAt,
    ...(job.expiredAt ? { validThrough: job.expiredAt } : {}),
    hiringOrganization: { "@type": "Organization", name: job.company },
    employmentType: job.type.toUpperCase().replace(/[\s-]+/g, "_"),
    ...(job.mode === "Remote"
      ? { jobLocationType: "TELECOMMUTE", applicantLocationRequirements: { "@type": "Country", name: job.country } }
      : { jobLocation: { "@type": "Place", address: { "@type": "PostalAddress", addressLocality: job.city, addressCountry: job.country } } }),
  };

  const applyTo = sourceName === "Remotive" || sourceName === "Arbeitnow" || sourceName === "Adzuna" ? sourceName : job.company;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section className="ohero ohero-job wrap">
        <div className="in">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/">Jobs</Link>
            <span aria-hidden="true">/</span>
            <Link href={`/?role=${encodeURIComponent(job.role)}`}>{job.role}</Link>
            {job.country && job.country !== "—" && (
              <>
                <span aria-hidden="true">/</span>
                <Link href={`/?country=${encodeURIComponent(job.country)}`}>{job.country}</Link>
              </>
            )}
          </nav>
          <h1>{job.title}</h1>
          <p className="ohero-sub">
            <b>{job.company}</b> · {where(job)} · {job.expiredAt ? `Closed ${ago(job.expiredAt).toLowerCase()}` : `Posted ${ago(job.postedAt).toLowerCase()}`}
          </p>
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
            {similar.length > 0 && (
              <>
                <h2 className="sec-title">Similar openings</h2>
                <div className="list" style={{ paddingBottom: 0 }}>{similar.map((j) => <JobCard key={j.id} job={j} />)}</div>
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
              <span>Upload it and get a clean new design in a minute. Free, no sign-up.</span>
              <Link href="/resume">Open resume builder →</Link>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
