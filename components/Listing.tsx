import type { ReactNode } from "react";
import Link from "next/link";
import JobCard from "./JobCard";
import AdSlot from "./AdSlot";
import type { LiteJob } from "@/lib/lite";
import { AD_SLOTS } from "@/lib/site";
import { breadcrumbLd, ldJson } from "@/lib/seo";
import { feedPath, feedPhrase, feedTitle, type FeedFilters } from "@/lib/rss";
import { alertsOn } from "@/lib/alerts";
import AlertForm from "./AlertForm";

type Crumb = { name: string; path: string };
type Props = {
  title: string;
  intro: string;
  crumbs: Crumb[];
  jobs: LiteJob[];
  total: number;
  /** Link to the full, filterable jobs board for this list. */
  filterHref: string;
  related?: { title: string; links: { name: string; href: string; count?: number }[] }[];
  /** More content after the jobs (facts, questions and answers). */
  extra?: ReactNode;
  /** More structured data for the page. */
  ld?: unknown[];
  /** Filters for this list's RSS feed of new jobs. */
  feed?: FeedFilters;
};

/** A server-rendered page of openings (by role, by country, remote), built for search engines and quick reading. */
export default function Listing({ title, intro, crumbs, jobs, total, filterHref, related = [], extra, ld = [], feed }: Props) {
  return (
    <>
      {/* React puts this in the page head, so feed readers find the feed from the page's address. */}
      {feed && <link rel="alternate" type="application/rss+xml" title={feedTitle(feed)} href={feedPath(feed)} />}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(breadcrumbLd(crumbs)) }} />
      {ld.map((d, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(d) }} />)}
      <section className="ohero wrap">
        <div className="in">
          <nav className="crumbs" aria-label="Breadcrumb">
            {crumbs.slice(0, -1).map((c, i) => (
              <span key={c.path} style={{ display: "contents" }}>
                {i > 0 && <span aria-hidden="true">/</span>}
                <Link href={c.path}>{c.name}</Link>
              </span>
            ))}
          </nav>
          <h1>{title}</h1>
          <p>{intro}</p>
        </div>
      </section>
      <section className="wrap">
        <div className="in">
          <h2 className="browse-h">
            {total.toLocaleString("en")} open {total === 1 ? "job" : "jobs"}
            {total > jobs.length ? `, newest ${jobs.length} below` : ""}
          </h2>
          <div className="list">{jobs.map((j) => <JobCard key={j.id} job={j} />)}</div>
          <div className="browse-more">
            <a className="btn" href={filterHref}>Search and filter all {total.toLocaleString("en")} →</a>
            <Link href="/jobs">Browse by country or role</Link>
            {feed && (
              <a href={feedPath(feed)} className="feed-link" title="Add this address to a feed reader to see new jobs every week">
                Follow new jobs (RSS)
              </a>
            )}
          </div>
          {/* Shown once email sending is set up (ALERTS_FROM_EMAIL on a verified domain). */}
          {feed && alertsOn() && <AlertForm filters={feed} what={feedPhrase(feed)} />}
          <AdSlot slot={AD_SLOTS.feed} />
          {extra}
          {related.map((r) =>
            r.links.length ? (
              <div key={r.title}>
                <h2 className="browse-h">{r.title}</h2>
                <ul className="browse-grid">
                  {r.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href}>{l.name}{l.count != null && <em>{l.count.toLocaleString("en")}</em>}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null,
          )}
        </div>
      </section>
    </>
  );
}
