import Link from "next/link";
import JobsBoard from "@/components/JobsBoard";
import { getOverview, searchJobs } from "@/lib/store";
import stats from "@/data/skill-stats.json";
import { skillSlug, trends, type SkillStats } from "@/lib/skills";
import { pct } from "@/lib/skillfmt";
import type { Metadata } from "next";
import AdSlot from "@/components/AdSlot";
import { AD_SLOTS } from "@/lib/site";
import { ldJson, websiteLd } from "@/lib/seo";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// With a database the page refreshes hourly; with data/jobs.json it updates on each deploy.
export const revalidate = 3600;

export default async function Home() {
  const [overview, first] = await Promise.all([getOverview(), searchJobs({ limit: 60 })]);
  const top = trends(stats as unknown as SkillStats).rows.slice(0, 6);
  const max = Math.max(0.0001, ...top.map((r) => r.share));
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(websiteLd()) }} />
      <JobsBoard initial={first} overview={overview} />
      <div className="wrap"><AdSlot slot={AD_SLOTS.feed} /></div>
      <section className="wrap">
        <div className="in promos">
          {top.length > 0 && (
            <div className="promo-skills">
              <div className="promo-h">
                <h2>Trending skills</h2>
                <Link href="/skills">All skills →</Link>
              </div>
              <ul>
                {top.map((r) => (
                  <li key={r.name}>
                    <Link href={`/skills/${skillSlug(r.name)}`}>{r.name}</Link>
                    <span className="gbar"><i style={{ width: `${(100 * r.share) / max}%` }} /></span>
                    <em>{pct(r.share)}</em>
                  </li>
                ))}
              </ul>
              <p className="note">Share of this month&apos;s openings that ask for each skill, with free places to learn it.</p>
            </div>
          )}
          <div className="promo-resume">
            <span className="eyebrow">Free resume builder</span>
            <h2>A fresh resume, ready in a minute</h2>
            <p>Upload or paste your resume, pick a design, change the colours and download a PDF. No sign-up, and it stays in your browser.</p>
            <Link className="btn-light" href="/resume">Build my resume</Link>
          </div>
        </div>
      </section>
    </>
  );
}
