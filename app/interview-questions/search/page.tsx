import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/meta";
import GuideSearch from "@/components/GuideSearch";
import { guideIndex, POPULAR_GUIDES } from "@/lib/guideIndex";
import { INTERVIEW_BASE } from "@/lib/interview";
import { goodHits, searchGuides } from "@/lib/interview/search";

type Props = { searchParams: Promise<{ q?: string | string[] }> };

// Search result pages are for visitors, not for Google: noindex, but links are followed.
export const metadata: Metadata = pageMeta({
  title: "Search interview questions and skills",
  description: "Find interview questions and answers for your role, and the skills employers ask for.",
  path: `${INTERVIEW_BASE}/search`,
  noindex: true,
});

export default async function GuideSearchPage({ searchParams }: Props) {
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw ?? "").trim().slice(0, 100);
  const index = guideIndex();
  const popular = POPULAR_GUIDES.map((s) => index.find((d) => d.href === `${INTERVIEW_BASE}/${s}`)).filter((d): d is NonNullable<typeof d> => !!d);
  const hits = q ? searchGuides(index, q, 12) : [];
  const good = goodHits(hits);
  // Searches with no guide are written to the server log (pm2 logs jobhub | grep guide-search), so the most wanted roles get pages next.
  if (q && !good.length) console.log(`[guide-search] no guide for ${JSON.stringify(q.toLowerCase())}`);
  const list = (good.length ? good : hits.slice(0, 6)).map((h) => h.doc);

  return (
    <>
      <section className="ohero wrap ohero-job">
        <div className="in">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href={INTERVIEW_BASE}>Interview questions</Link>
            <span aria-hidden="true">/</span>
            <span>Search</span>
          </nav>
          <h1>{q ? <>Results for “{q}”</> : "Search interview questions and skills"}</h1>
        </div>
      </section>
      <section className="wrap">
        <div className="in">
          <GuideSearch index={index} popular={popular} initial={q} />
          {q && (
            <div className="gs-page">
              {good.length ? (
                <h2 className="browse-h">{good.length === 1 ? "1 match" : `${good.length} matches`}</h2>
              ) : (
                <>
                  <h2 className="browse-h">We don&apos;t have a guide for “{q}” yet</h2>
                  <p className="iq-process">
                    We add new roles based on what people search for, so this one is noted. Meanwhile, {list.length ? "the closest guides below cover similar questions, and " : ""}the questions every interview asks apply to this role too.
                  </p>
                </>
              )}
              <ul className="iq-roles">
                {(list.length ? list : popular).map((d) => (
                  <li key={d.href}>
                    <Link href={d.href}>
                      <b>{d.title}</b>
                      <span>{d.sub}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="browse-more">
                <a className="btn" href={`/?q=${encodeURIComponent(q)}`}>See open jobs for “{q}” →</a>
                <Link href={`${INTERVIEW_BASE}#common`}>Questions every interview asks</Link>
                <Link href="/skills">Trending skills</Link>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
