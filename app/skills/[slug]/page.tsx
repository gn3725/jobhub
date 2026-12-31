import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import AdSlot from "@/components/AdSlot";
import { AD_SLOTS, abs } from "@/lib/site";
import { breadcrumbLd, ldJson } from "@/lib/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import stats from "@/data/skill-stats.json";
import { skillReport, skillSlug, trends, type SkillStats } from "@/lib/skills";
import { hardQuestions, skillGuide, skillTools } from "@/lib/skillguides";
import { SkillIntro, SkillPath, SkillQuestions, SkillRoleGuides, SkillTools } from "@/components/SkillGuide";
import { growthLabel, monthName, pct, usd } from "@/lib/skillfmt";

type Props = { params: Promise<{ slug: string }> };
const st = stats as unknown as SkillStats;
export const revalidate = 3600;

const nameFor = (slug: string) => trends(st).rows.find((r) => skillSlug(r.name) === slug)?.name;

export function generateStaticParams() {
  return trends(st).rows.map((r) => ({ slug: skillSlug(r.name) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const name = nameFor((await params).slug);
  const r = name ? skillReport(st, name) : null;
  if (!r) return { title: "Skill not found" };
  const g = skillGuide(r.name);
  return pageMeta({
    title: g ? `${r.name}: tools, how to learn it, interview questions` : `${r.name} jobs and demand, ${monthName(r.month)}`,
    description: g
      ? `What ${r.name} is, tools like ${skillTools(r.name).slice(0, 2).map((t) => t[0]).join(" and ")}, a learning path, ${g.qa.length + hardQuestions(r.name).length} interview questions with answers, and who is hiring in ${r.jobs.toLocaleString("en")} open jobs.`
      : `${r.name} is asked for in ${r.jobs.toLocaleString("en")} open jobs (${pct(r.share)}). See who is hiring, where, typical pay and free places to learn ${r.name}.`,
    path: `/skills/${skillSlug(r.name)}`,
    keywords: [r.name, `${r.name} jobs`, `learn ${r.name}`, `${r.name} salary`, `${r.name} course free`, ...(g ? [`what is ${r.name}`, `${r.name} tools`, `${r.name} interview questions`, `${r.name} for beginners`] : [])],
  });
}

const faqLd = (name: string, path: string, qa: [string, string][]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  name,
  url: abs(path),
  mainEntity: qa.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
});

export default async function SkillPage({ params }: Props) {
  const name = nameFor((await params).slug);
  const r = name ? skillReport(st, name) : null;
  if (!r) notFound();
  const d = r.detail;
  const g = skillGuide(r.name);
  const tools = skillTools(r.name);
  const hard = hardQuestions(r.name);
  // Skills without their own tagline get a generic one in lib/skills.ts; say what the page holds instead.
  const tagline = g && r.blurb.startsWith("Asked for in") ? `What ${r.name} is, how to learn it, what interviewers ask and who is hiring for it.` : r.blurb;
  const path = `/skills/${skillSlug(r.name)}`;
  const remote = d ? Math.round((100 * d.remote) / Math.max(1, d.n ?? r.jobs)) : null;
  const hmax = Math.max(0.0001, ...r.history.map((h) => h.share));
  const listMax = (xs: [string, number][]) => Math.max(1, ...xs.map((x) => x[1]));
  const Bars = ({ items, href }: { items: [string, number][]; href: (k: string) => string }) => (
    <ul className="hbars">
      {items.map(([k, n]) => (
        <li key={k}>
          <Link href={href(k)}>{k}</Link>
          <span className="bar"><i style={{ width: `${Math.max(4, (100 * n) / listMax(items))}%` }} /></span>
          <em>{n.toLocaleString("en")}</em>
        </li>
      ))}
    </ul>
  );
  return (
    <>
    <section className="ohero wrap">
      <div className="in">
        <nav className="crumbs" aria-label="Breadcrumb"><Link href="/skills">Trending skills</Link><span aria-hidden="true">/</span><span>{r.field}</span></nav>
        <h1>{r.name}</h1>
        <p>{tagline}</p>
      </div>
    </section>
    <section className="wrap">
      <div className="in skd">
        <div className="tiles">
          <div className="tile"><b>{r.jobs.toLocaleString("en")}</b><span>open jobs ask for it</span></div>
          <div className="tile"><b>{pct(r.share)}</b><span>of all {r.total.toLocaleString("en")} open jobs</span></div>
          <div className="tile"><b>#{r.rank}</b><span>of {r.of} skills this month</span></div>
          {r.previous && (
            <div className="tile">
              <b className={r.growth === null ? "" : r.growth > 0 ? "up" : r.growth < 0 ? "down" : ""}>{r.growth === null ? "New" : growthLabel(r.growth)}</b>
              <span>{r.growth === null ? "too few jobs last month to compare" : `share vs ${monthName(r.previous)}`}</span>
            </div>
          )}
          {remote !== null && <div className="tile"><b>{remote}%</b><span>of these jobs are remote</span></div>}
          {d?.payUsd && <div className="tile"><b>{usd(d.payUsd.median)}</b><span>median yearly pay listed, from {d.payUsd.jobs} US-dollar jobs</span></div>}
        </div>

        {g && (
          <nav className="chips" aria-label="Jump to a section">
            <a className="chip" href="#what-is-it">What is it?</a>
            {tools.length > 0 && <a className="chip" href="#tools">Tools · {tools.length}</a>}
            <a className="chip" href="#hiring">Who&apos;s hiring</a>
            <a className="chip" href="#how-to-learn">How to learn it</a>
            <a className="chip" href="#interview-questions">Interview questions · {g.qa.length + hard.length}</a>
          </nav>
        )}

        <div className="skd-grid">
          <div className="skd-main">
            {g && <SkillIntro name={r.name} guide={g} />}
            {tools.length > 0 && <SkillTools name={r.name} tools={tools} />}
            <span id="hiring" className="sg-anchor" />
            {r.history.length > 1 && (
              <div className="panel">
                <h2>Demand by month</h2>
                <div className="hist">
                  {r.history.map((h) => (
                    <div key={h.month} title={`${h.jobs} jobs`}>
                      <span className="hist-bar"><i style={{ height: `${Math.max(3, (100 * h.share) / hmax)}%` }} /></span>
                      <small>{pct(h.share)}</small>
                      <small className="muted">{monthName(h.month).replace(/ \d{4}$/, "").slice(0, 3)}</small>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {d ? (
              <>
                <div className="panel">
                  <h2>Who&apos;s hiring</h2>
                  {d.n && d.n < r.jobs * 0.9 && <p className="muted" style={{ margin: "-6px 0 10px", fontSize: 13 }}>Based on a sample of {d.n.toLocaleString("en")} of these jobs; full counts arrive with the next weekly update.</p>}
                  <Bars items={d.companies} href={(k) => `/?q=${encodeURIComponent(k)}`} />
                </div>
                <div className="two">
                  <div className="panel">
                    <h2>Where</h2>
                    <Bars items={d.countries} href={(k) => (k === "Remote (anywhere)" ? "/?mode=Remote" : `/?country=${encodeURIComponent(k)}`)} />
                  </div>
                  <div className="panel">
                    <h2>In which roles</h2>
                    <Bars items={d.roles} href={(k) => `/?role=${encodeURIComponent(k)}&q=${encodeURIComponent(r.name)}`} />
                  </div>
                </div>
                {d.paired.length > 0 && (
                  <div className="panel">
                    <h2>Often asked for together</h2>
                    <p className="muted" style={{ margin: "0 0 10px" }}>Jobs that want {r.name} often also want these. Learning one of them next makes you a fit for more openings.</p>
                    <div className="learn">
                      {d.paired.map(([k, n]) => <Link key={k} href={`/skills/${skillSlug(k)}`}>{k} <em>{Math.round((100 * n) / Math.max(1, d.n ?? r.jobs))}%</em></Link>)}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <p className="note">Hiring details for this skill appear after the next weekly update.</p>
            )}
            {g && (
              <>
                <SkillPath name={r.name} guide={g}>
                  <h3>Courses and guides to start with</h3>
                  <div className="learn">
                    {r.learn.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener">{l.name} <em>{l.cost}</em></a>)}
                  </div>
                </SkillPath>
                <div id="interview-questions" className="sg-qa">
                  <h2 className="browse-h">{r.name} interview questions and answers</h2>
                  <SkillQuestions qa={g.qa} />
                  {hard.length > 0 && (
                    <>
                      <h3 className="sg-more">Harder {r.name} questions</h3>
                      <p className="iq-src">Interviewers ask these to see if you have really done the work. The answers are examples of how a strong candidate might talk. Keep the shape, but tell your own real story.</p>
                      <SkillQuestions qa={hard} from={g.qa.length} label="How you could answer" />
                    </>
                  )}
                  <SkillRoleGuides name={r.name} />
                </div>
              </>
            )}
          </div>
          <aside className="side">
            <h3 style={{ fontSize: 20 }}>Learn {r.name}</h3>
            <ul className="learnlist">
              {r.learn.map((l, i) => (
                <li key={l.url}>
                  <a href={l.url} target="_blank" rel="noopener">{l.name} ↗</a>
                  <span>{l.cost}{i === 0 ? " · start here" : ""}</span>
                </li>
              ))}
            </ul>
            <Link className="btn" href={`/?q=${encodeURIComponent(r.name)}`}>See {r.jobs.toLocaleString("en")} {r.name} jobs →</Link>
            <p className="note">Links go to other sites. Free means free to learn; some offer a paid certificate.</p>
          </aside>
        </div>
      </div>
    </section>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(breadcrumbLd([{ name: "Trending skills", path: "/skills" }, { name: r.name, path }])) }} />
    {g && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(faqLd(`${r.name} interview questions and answers`, path, [[`What is ${r.name}?`, g.what], ...(tools.length ? [[`Which ${r.name} tools are popular?`, `${tools.map(([t, u]) => `${t}: ${u}`).join("; ")}.`] as [string, string]] : []), ...g.qa, ...hard])) }} />}
    <div className="wrap"><AdSlot slot={AD_SLOTS.article} /></div>
    </>
  );
}
