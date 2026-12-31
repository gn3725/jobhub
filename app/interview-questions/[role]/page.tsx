import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { pageMeta } from "@/lib/meta";
import AdSlot from "@/components/AdSlot";
import JobCard from "@/components/JobCard";
import { AD_SLOTS, abs } from "@/lib/site";
import { breadcrumbLd, ldJson, rolePath } from "@/lib/seo";
import { searchJobs } from "@/lib/store";
import GuideSearch from "@/components/GuideSearch";
import { guideIndex, POPULAR_GUIDES } from "@/lib/guideIndex";
import stats from "@/data/skill-stats.json";
import { skillSlug, trends, type SkillStats } from "@/lib/skills";
import { growthLabel, monthName } from "@/lib/skillfmt";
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
// Must stay true: pages are kept in memory only (cache-handler.cjs), so with false every guide answers 404 after a
// restart. An unknown guide still gets a 404 from notFound() below.
export const dynamicParams = true;

export function generateStaticParams() {
  return INTERVIEW_ROLES.map((r) => ({ role: r.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = interviewRole((await params).role);
  if (!r) return { title: "Not found" };
  return pageMeta({
    title: `${r.title} interview questions and answers`,
    description: `${r.questions.length} ${r.title} interview questions, from common to hard, with sample answers, prep tips and open ${r.title} jobs. Free, no sign-up.`,
    path: interviewPath(r),
    type: "article",
    keywords: [`${r.title} interview questions`, `${r.title} interview questions and answers`, `${r.title} interview preparation`, `${r.title} interview tips`, `${r.query} jobs`],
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

/** This month's demand for the skills the role's interviews test, counted from open jobs on the site. */
function skillDemand(skills: string[]) {
  const t = trends(stats as unknown as SkillStats);
  const rows = skills.map((name) => t.rows.find((x) => x.name === name)).filter((x): x is NonNullable<typeof x> => !!x).sort((a, b) => b.jobs - a.jobs);
  return { month: t.month, rows, max: Math.max(1, ...rows.map((x) => x.jobs)) };
}

export default async function InterviewRolePage({ params }: Props) {
  const r = interviewRole((await params).role);
  if (!r) notFound();
  const { total, jobs } = await openJobs(r.query);
  const groups = questionsByKind(r);
  const path = interviewPath(r);
  const demand = skillDemand(r.skills);
  const index = guideIndex();
  const popular = POPULAR_GUIDES.map((s) => index.find((d) => d.href === `${INTERVIEW_BASE}/${s}`)).filter((d): d is NonNullable<typeof d> => !!d && d.href !== path);
  const hard = r.questions.filter((x) => x.hard).length;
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
            {hard > 0 && (
              <p className="iq-src">{r.questions.length} questions, {hard} of them marked “Harder question”. Those answers are examples of how a strong candidate might talk. Keep the shape, but tell your own real story.</p>
            )}
            {groups.map((g) => (
              <div key={g.kind} id={g.kind.toLowerCase()} className="iq-group">
                <h2 className="browse-h">{g.label}</h2>
                <ol className="iq-list" start={n + 1}>
                  {g.items.map((x) => {
                    n += 1;
                    return (
                      <li key={x.q} className="iq-item">
                        <h3><span className="iq-n" aria-hidden="true">{n}</span>{x.q}</h3>
                        {x.reported && <span className="iq-real">Asked in real interviews</span>}
                        {x.hard && <span className="iq-hard">Harder question</span>}
                        <p><b>{x.reported || x.hard ? "How you could answer: " : "Sample answer: "}</b>{x.a}</p>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}

            {r.questions.some((x) => x.reported) && (
              <p className="iq-src">Questions marked “Asked in real interviews” come from public reports by candidates, reworded. The answers are our own sample answers, written in the first person.</p>
            )}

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
            <GuideSearch index={index} popular={popular} variant="side" label="Find another role" placeholder="e.g. Google Ads, nurse, Java" />
            <h3>Before the interview</h3>
            <ul className="iq-tips">
              {r.tips.map((t) => <li key={t}>{t}</li>)}
              {GENERAL_TIPS.map((t) => <li key={t}>{t}</li>)}
            </ul>
            <h3>Skills they will ask about</h3>
            <div className="learn">
              {skillLinks(r).map((s) => (s.href ? <Link key={s.name} href={s.href}>{s.name}</Link> : <span key={s.name} className="iq-skill">{s.name}</span>))}
            </div>
            {demand.rows.length > 0 && (
              <>
                <h3>How much employers want these skills</h3>
                <ul className="iq-demand">
                  {demand.rows.slice(0, 6).map((x) => (
                    <li key={x.name}>
                      <div>
                        <Link href={`/skills/${skillSlug(x.name)}`}>{x.name}</Link>
                        <span className="muted">{x.jobs.toLocaleString("en")} jobs{x.growth !== null ? ` · ${growthLabel(x.growth)}` : ""}</span>
                      </div>
                      <span className="bar"><i style={{ width: `${Math.max(3, (100 * x.jobs) / demand.max)}%` }} /></span>
                    </li>
                  ))}
                </ul>
                <small className="muted">Open jobs on the site that mention each skill, {monthName(demand.month)}.</small>
              </>
            )}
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
