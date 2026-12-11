import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { pageMeta } from "@/lib/meta";
import AdSlot from "@/components/AdSlot";
import JobCard from "@/components/JobCard";
import { AD_SLOTS, abs } from "@/lib/site";
import { breadcrumbLd, ldJson, rolePath } from "@/lib/seo";
import { searchJobs } from "@/lib/store";
import {
  GENERAL_TIPS,
  INTERVIEW_BASE,
  INTERVIEW_COUNTRIES_PATH,
  INTERVIEW_ROLES,
  interviewPath,
  interviewRole,
  jobsHref,
  questionsByKind,
  relatedRoles,
  skillLinks,
} from "@/lib/interview";

type Props = { params: Promise<{ role: string }> };
// The questions are fixed; the open jobs beside them refresh hourly.
export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return INTERVIEW_ROLES.map((r) => ({ role: r.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = interviewRole((await params).role);
  if (!r) return { title: "Not found" };
  return pageMeta({
    title: `${r.title} interview questions and answers`,
    description: `${r.questions.length} common ${r.title} interview questions with short sample answers, prep tips and open ${r.title} jobs. Free, no sign-up.`,
    path: interviewPath(r),
    type: "article",
    keywords: [...(r.keywords ?? []), `${r.title} interview questions`, `${r.title} interview questions and answers`, `${r.title} interview preparation`, `${r.title} interview tips`, `${r.query} jobs`],
  });
}

async function openJobs(q: string) {
  // The page still works if the job store is slow or down; it just leaves the jobs out.
  try {
    return await searchJobs({ q, limit: 6 });
  } catch {
    return { total: 0, jobs: [] };
  }
}

export default async function InterviewRolePage({ params }: Props) {
  const r = interviewRole((await params).role);
  if (!r) notFound();
  const { total, jobs } = await openJobs(r.query);
  const groups = questionsByKind(r);
  const path = interviewPath(r);
  let n = 0;

  const ld = [
    breadcrumbLd([
      { name: "Interview questions", path: INTERVIEW_BASE },
      { name: r.title, path },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      name: `${r.title} interview questions and answers`,
      url: abs(path),
      mainEntity: r.questions.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
    },
  ];

  return (
    <>
      {ld.map((d, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(d) }} />)}
      <section className="ohero wrap">
        <div className="in">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href={INTERVIEW_BASE}>Interview questions</Link>
            <span aria-hidden="true">/</span>
            <span>{r.title}</span>
          </nav>
          <h1>{r.title} interview questions and answers</h1>
          <p>{r.intro}</p>
        </div>
      </section>

      <section className="wrap">
        <div className="in skd-grid iq-grid">
          <div className="iq-main">
            <nav className="chips" aria-label="Jump to a section">
              {groups.map((g) => (
                <a key={g.kind} className="chip" href={`#${g.kind.toLowerCase()}`}>{g.label} · {g.items.length}</a>
              ))}
            </nav>
            {groups.map((g) => (
              <div key={g.kind} id={g.kind.toLowerCase()} className="iq-group">
                <h2 className="browse-h">{g.label}</h2>
                <ol className="iq-list" start={n + 1}>
                  {g.items.map((x) => {
                    n += 1;
                    return (
                      <li key={x.q} className="iq-item">
                        <h3><span className="iq-n" aria-hidden="true">{n}</span>{x.q}</h3>
                        <p><b>Sample answer: </b>{x.a}</p>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}

            {r.practice?.length ? (
              <div id="practice" className="iq-group">
                <h2 className="browse-h">Practise before the interview</h2>
                <ul className="iq-list iq-plain">
                  {r.practice.map((x) => (
                    <li key={x.title} className="iq-item">
                      <h3>{x.title}</h3>
                      <p>{x.body}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {r.resources?.length ? (
              <>
                <h2 className="browse-h">Official resources to stay current</h2>
                <ul className="browse-grid">
                  {r.resources.map((x) => (
                    <li key={x.href}><a href={x.href} target="_blank" rel="noopener noreferrer">{x.name}</a></li>
                  ))}
                </ul>
              </>
            ) : null}
            {r.note && <p className="iq-note">{r.note}</p>}

            <AdSlot slot={AD_SLOTS.article} />

            {jobs.length > 0 && (
              <>
                <h2 className="browse-h">Open {r.title} jobs</h2>
                <div className="list">{jobs.map((j) => <JobCard key={j.id} job={j} />)}</div>
                <div className="browse-more">
                  <a className="btn" href={jobsHref(r)}>See all {total.toLocaleString("en")} {r.title} jobs →</a>
                  <Link href={rolePath(r.field)}>Browse {r.field === "Other" ? "more" : r.field} jobs</Link>
                </div>
              </>
            )}

            <h2 className="browse-h">More interview guides</h2>
            <ul className="browse-grid">
              {relatedRoles(r).map((x) => (
                <li key={x.slug}><Link href={interviewPath(x)}>{x.title}</Link></li>
              ))}
              <li><Link href={INTERVIEW_BASE}>All roles and common questions</Link></li>
              <li><Link href={INTERVIEW_COUNTRIES_PATH}>How interviews work by country</Link></li>
            </ul>
          </div>

          <aside className="side iq-side">
            <h3>Before the interview</h3>
            <ul className="iq-tips">
              {r.tips.map((t) => <li key={t}>{t}</li>)}
              {GENERAL_TIPS.map((t) => <li key={t}>{t}</li>)}
            </ul>
            <h3>Skills they will ask about</h3>
            <div className="learn">
              {skillLinks(r).map((s) => (s.href ? <Link key={s.name} href={s.href}>{s.name}</Link> : <span key={s.name} className="iq-skill">{s.name}</span>))}
            </div>
            <div className="iq-cta">
              <b>Make your resume match the job</b>
              <p>Upload your old resume and get a fresh, ATS-friendly design as a PDF. Free, no sign-up.</p>
              <Link className="btn" href="/resume">Open the resume builder</Link>
            </div>
            {total > 0 && <a className="btn ghost" href={jobsHref(r)}>{total.toLocaleString("en")} open {r.title} jobs →</a>}
          </aside>
        </div>
      </section>
    </>
  );
}
