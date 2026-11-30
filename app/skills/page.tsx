import type { Metadata } from "next";
import Link from "next/link";
import stats from "@/data/skill-stats.json";
import { trends, type Field, type SkillStats, type TrendRow } from "@/lib/skills";

export const metadata: Metadata = { title: "Trending skills", description: "The skills employers ask for most this month, from real job postings, with free places to learn them." };

export const revalidate = 3600;

const FIELDS: Field[] = ["Software", "Data & AI", "Cloud & DevOps", "Security", "Design", "Marketing", "Sales", "Business"];
const monthName = (m: string | null) => (m ? new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en", { month: "long", year: "numeric", timeZone: "UTC" }) : "");
const pct = (n: number) => (n > 0 && n < 0.1 ? "<0.1%" : (n >= 10 ? Math.round(n) : Math.round(n * 10) / 10) + "%");
const growthLabel = (g: number | null) => (g === null ? "" : g > 0 ? `+${g}%` : `${g}%`);

function SkillCard({ r, max, total }: { r: TrendRow; max: number; total: number }) {
  return (
    <div className="sk">
      <div className="sk-top">
        <h3>{r.name}</h3>
        <span className={`grow${r.growth !== null && r.growth < 0 ? " down" : ""}`}>{r.growth === null ? pct(r.share) : growthLabel(r.growth)}</span>
      </div>
      <div>{r.blurb}</div>
      <div className="bar"><i style={{ width: `${Math.max(4, (100 * r.jobs) / max)}%` }} /></div>
      <small>
        Asked for in {r.jobs.toLocaleString("en")} of {total.toLocaleString("en")} open jobs ({pct(r.share)}){r.growth !== null ? ` · ${growthLabel(r.growth)} vs last month` : ""}
      </small>
      <div className="learn">
        {r.learn.map((l) => (
          <a key={l.url} href={l.url} target="_blank" rel="noopener">{l.name} <em>{l.cost}</em></a>
        ))}
      </div>
      <Link href={`/?q=${encodeURIComponent(r.name)}`} style={{ fontSize: 14, fontWeight: 600, color: "var(--accink)" }}>
        See jobs needing {r.name} →
      </Link>
    </div>
  );
}

export default function SkillsPage() {
  const t = trends(stats as SkillStats);
  const max = Math.max(1, ...t.rows.map((r) => r.jobs));
  // Ignore tiny counts when ranking growth, so one or two postings can't top the list.
  const rising = t.previous ? t.rows.filter((r) => r.growth !== null && r.growth > 0 && r.jobs >= Math.max(10, t.total / 500)).sort((a, b) => b.growth! - a.growth!).slice(0, 6) : [];
  return (
    <>
      <section className="wrap">
        <div className="in">
          <div className="sec-h">
            <div>
              <h1>Skills employers want right now</h1>
              <p>
                Counted from {t.total.toLocaleString("en")} open jobs on Jobhub in {monthName(t.month)}, across tech, data, design, marketing, sales and business roles.
                {t.previous ? ` Growth compares each skill's share of openings with ${monthName(t.previous)}.` : " Month-on-month growth appears once next month's numbers are in."}
                {" "}Every skill links to free or low-cost courses on other sites.
              </p>
            </div>
          </div>
          <h2 className="sk-h">Most in demand</h2>
          <div className="skills">
            {t.rows.slice(0, 12).map((r) => <SkillCard key={r.name} r={r} max={max} total={t.total} />)}
          </div>
          {rising.length > 0 && (
            <>
              <h2 className="sk-h">Rising fastest since {monthName(t.previous)}</h2>
              <div className="skills">
                {rising.map((r) => <SkillCard key={r.name} r={r} max={max} total={t.total} />)}
              </div>
            </>
          )}
          <h2 className="sk-h">By field</h2>
          <div className="fields">
            {FIELDS.map((f) => {
              const rows = t.rows.filter((r) => r.field === f).slice(0, 8);
              if (!rows.length) return null;
              return (
                <div className="fld" key={f}>
                  <h3>{f}</h3>
                  <ol>
                    {rows.map((r) => (
                      <li key={r.name}>
                        <Link href={`/?q=${encodeURIComponent(r.name)}`}>{r.name}</Link>
                        <span>{pct(r.share)}{r.growth !== null ? ` · ${growthLabel(r.growth)}` : ""}</span>
                        <a href={r.learn[0].url} target="_blank" rel="noopener">Learn</a>
                      </li>
                    ))}
                  </ol>
                </div>
              );
            })}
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
