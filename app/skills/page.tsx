import type { Metadata } from "next";
import Link from "next/link";
import { getJobData } from "@/lib/jobs";
import { SKILLS } from "@/lib/skills";

export const metadata: Metadata = { title: "Trending skills", description: "In-demand skills and free or low-cost places to learn them." };

export default function SkillsPage() {
  const { jobs } = getJobData();
  const counts = SKILLS.map((s) => jobs.filter((j) => j.skills.some((x) => s.match.includes(x))).length);
  const max = Math.max(1, ...counts);
  return (
    <>
      <section className="wrap">
        <div className="in">
          <div className="sec-h">
            <div>
              <h1>Skills employers want right now</h1>
              <p>Ranked by growth in job postings, with free or low-cost places to learn each one. The bar shows how many openings on Jobhub ask for it today.</p>
            </div>
          </div>
          <div className="skills">
            {SKILLS.map((s, i) => (
              <div className="sk" key={s.name}>
                <div className="sk-top"><h3>{s.name}</h3><span className="grow">{s.growth}</span></div>
                <div>{s.blurb}</div>
                <div className="bar"><i style={{ width: `${counts[i] ? Math.max(4, (100 * counts[i]) / max) : 0}%` }} /></div>
                <small>{counts[i]} of {jobs.length.toLocaleString("en")} openings here · growth is year on year in postings (estimate)</small>
                <div className="learn">
                  {s.learn.map((l) => (
                    <a key={l.url} href={l.url} target="_blank" rel="noopener">{l.name} <em>{l.cost}</em></a>
                  ))}
                </div>
                <Link href={`/?q=${encodeURIComponent(s.match[0])}`} style={{ fontSize: 14, fontWeight: 600, color: "var(--accink)" }}>
                  See jobs needing {s.name} →
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="src wrap">
        <div className="in">
          <h2>Where our jobs come from</h2>
          <p style={{ color: "var(--muted)", margin: 0, maxWidth: "70ch" }}>
            We only use official APIs and public job-board feeds, follow each source&apos;s terms, show the source on every listing, and always send you to the original posting.
          </p>
          <div className="srcg">
            <div><h3>Company career sites</h3><ul><li>Greenhouse and Lever job boards</li><li>Career pages such as Accenture, Wipro, IBM and Adobe, read from the job data they publish for search engines</li></ul></div>
            <div><h3>Job board APIs</h3><ul><li>Remotive, Remote OK, Jobicy, Himalayas and We Work Remotely (remote jobs)</li><li>Arbeitnow (Europe)</li></ul></div>
            <div><h3>What we don&apos;t do</h3><ul><li>Scrape sites whose terms forbid it</li><li>Copy full job descriptions; we summarise and link</li></ul></div>
          </div>
        </div>
      </section>
    </>
  );
}
