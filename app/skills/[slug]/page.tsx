import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import AdSlot from "@/components/AdSlot";
import { AD_SLOTS } from "@/lib/site";
import { breadcrumbLd, ldJson } from "@/lib/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import stats from "@/data/skill-stats.json";
import { skillReport, skillSlug, trends, type SkillStats } from "@/lib/skills";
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
  return pageMeta({
    title: `${r.name} jobs and demand, ${monthName(r.month)}`,
    description: `${r.name} is asked for in ${r.jobs.toLocaleString("en")} open jobs (${pct(r.share)}). See who is hiring, where, typical pay and free places to learn ${r.name}.`,
    path: `/skills/${skillSlug(r.name)}`,
    keywords: [r.name, `${r.name} jobs`, `learn ${r.name}`, `${r.name} salary`, `${r.name} course free`],
  });
}

export default async function SkillPage({ params }: Props) {
  const name = nameFor((await params).slug);
  const r = name ? skillReport(st, name) : null;
  if (!r) notFound();
  const d = r.detail;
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
        <p>{r.blurb}</p>
      </div>
    </section>
    <section className="wrap">
      <div className="in skd">
        <div className="tiles">
          <div className="tile"><b>{r.jobs.toLocaleString("en")}</b><span>open jobs ask for it</span></div>
          <div className="tile"><b>{pct(r.share)}</b><span>of all {r.total.toLocaleString("en")} open jobs</span></div>
          <div className="tile"><b>#{r.rank}</b><span>of {r.of} skills this month</span></div>
          <div className="tile">
            <b className={r.growth === null ? "" : r.growth > 0 ? "up" : r.growth < 0 ? "down" : ""}>{r.growth === null ? "New" : growthLabel(r.growth)}</b>
            <span>{r.growth === null ? "change shown from next month" : `share vs ${monthName(r.previous)}`}</span>
          </div>
          {remote !== null && <div className="tile"><b>{remote}%</b><span>of these jobs are remote</span></div>}
          {d?.payUsd && <div className="tile"><b>{usd(d.payUsd.median)}</b><span>median yearly pay listed, from {d.payUsd.jobs} US-dollar jobs</span></div>}
        </div>

        <div className="skd-grid">
          <div className="skd-main">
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
                  {d.n && d.n < r.jobs * 0.9 && <p className="muted" style={{ margin: "-6px 0 10px", fontSize: 13 }}>Based on a sample of {d.n.toLocaleString("en")} of these jobs; full counts arrive with the next daily update.</p>}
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
              <p className="note">Hiring details for this skill appear after the next daily update.</p>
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
            <div className="iq-cta">
              <b>Put {r.name} on your resume</b>
              <p>Add it to your skills and get a fresh, ATS-friendly resume as a PDF. Free, no sign-up.</p>
              <Link className="btn" href="/resume">Open the free resume builder</Link>
            </div>
          </aside>
        </div>
      </div>
    </section>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(breadcrumbLd([{ name: "Trending skills", path: "/skills" }, { name: r.name, path: `/skills/${skillSlug(r.name)}` }])) }} />
    <div className="wrap"><AdSlot slot={AD_SLOTS.article} /></div>
    </>
  );
}
