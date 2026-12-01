import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import JobCard from "@/components/JobCard";
import { getJob, prerenderIds, similarJobs } from "@/lib/store";
import { ago, brandColor, where } from "@/lib/format";
import type { SectionKind } from "@/lib/types";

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

  return (
    <section className="wrap">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="in jd">
        <div>
          <Link className="back" href="/">← All openings</Link>
          <div className="co" style={{ marginBottom: 12 }}>
            <span className="mark" style={{ background: brandColor(job.company) }}>{job.company[0]}</span>
            <span>
              <b style={{ color: "var(--ink)" }}>{job.company}</b>
              <br />
              {where(job)}
            </span>
          </div>
          {job.expiredAt && (
            <p className="closed-note">
              This opening was removed from {sourceName} {ago(job.expiredAt).toLowerCase()}, so it has probably been filled. <Link href={`/?q=${encodeURIComponent(job.company)}`}>See open roles at {job.company}</Link>.
            </p>
          )}
          <h1>{job.title}</h1>
          <div className="tags" style={{ marginTop: 14 }}>
            <span className={`tag m-${job.mode}`}>{job.mode}</span>
            <span className="tag">{job.role}</span>
            <span className="tag">{job.type}</span>
            <span className="tag">{ago(job.postedAt)}</span>
          </div>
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
              <h2>Skills mentioned</h2>
              <div className="tags">{job.skills.map((s) => <span key={s} className="tag">{s}</span>)}</div>
            </>
          )}
          <p className="note">
            Missing a skill? <Link href="/skills">See where to learn it</Link>, or <Link href="/resume">refresh your resume</Link> first.
          </p>
          {similar.length > 0 && (
            <>
              <h2>Similar openings</h2>
              <div className="list" style={{ paddingBottom: 0 }}>{similar.map((j) => <JobCard key={j.id} job={j} />)}</div>
            </>
          )}
        </div>
        <aside className="side">
          <h3 style={{ fontSize: 20 }}>{job.expiredAt ? "This opening has closed" : "Apply on the original site"}</h3>
          <dl className="kv">
            <dt>Pay</dt><dd>{job.pay || "Not listed"}</dd>
            <dt>Workplace</dt><dd>{job.mode}</dd>
            <dt>Type</dt><dd>{job.type}</dd>
            <dt>Posted</dt><dd>{ago(job.postedAt)}</dd>
            <dt>Source</dt><dd>{job.source}</dd>
            {job.lastSeen && <><dt>{job.expiredAt ? "Closed" : "Checked"}</dt><dd>{ago(job.expiredAt ?? job.lastSeen)}</dd></>}
          </dl>
          {job.expiredAt ? (
            <>
              <span className="btn disabled" aria-disabled="true">Applications closed</span>
              <p className="note">This posting is no longer listed. <a href={job.url} target="_blank" rel="noopener nofollow">View the old link ↗</a></p>
            </>
          ) : (
            <>
          <a className="btn" href={job.url} target="_blank" rel="noopener nofollow">Apply on {sourceName === "Remotive" || sourceName === "Arbeitnow" || sourceName === "Adzuna" ? sourceName : job.company} ↗</a>
          <p className="note">You&apos;ll leave Jobhub and apply directly on the original posting.</p>
            </>
          )}
        </aside>
      </div>
    </section>
  );
}
