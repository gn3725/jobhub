import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/meta";
import AdSlot from "@/components/AdSlot";
import { AD_SLOTS, abs } from "@/lib/site";
import { breadcrumbLd, ldJson } from "@/lib/seo";
import { COUNTRY_GUIDES, INTERVIEW_BASE, INTERVIEW_COUNTRIES_PATH } from "@/lib/interview";

export const metadata: Metadata = pageMeta({
  title: "Job interviews around the world: what to expect by country",
  description: `How job interviews usually work in ${COUNTRY_GUIDES.length} countries and regions, from India and the US to Germany, the UAE and Japan, with the local questions you are likely to be asked and how to answer them.`,
  path: INTERVIEW_COUNTRIES_PATH,
  type: "article",
  keywords: ["interview questions by country", "job interview India HR round", "competency based interview UK", "job interview Germany", "job interview UAE", "interview etiquette around the world"],
});

export default function InterviewCountriesPage() {
  const ld = [
    breadcrumbLd([
      { name: "Interview questions", path: INTERVIEW_BASE },
      { name: "By country", path: INTERVIEW_COUNTRIES_PATH },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      name: "Job interview questions by country",
      url: abs(INTERVIEW_COUNTRIES_PATH),
      mainEntity: COUNTRY_GUIDES.flatMap((c) => c.questions.map((x) => ({ "@type": "Question", name: `${x.q} (${c.name})`, acceptedAnswer: { "@type": "Answer", text: x.a } }))),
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
            <span>By country</span>
          </nav>
          <h1>Job interviews around the world</h1>
          <p>
            The same job can be interviewed very differently in Bengaluru, London, Berlin or Dubai. Here is how the process usually runs in {COUNTRY_GUIDES.length} countries and regions, the
            local questions people get asked and how to answer them. Every employer is different, so use this as a starting point.
          </p>
        </div>
      </section>
      <section className="wrap">
        <div className="in">
          <nav className="chips" aria-label="Jump to a country">
            {COUNTRY_GUIDES.map((c) => <a key={c.slug} className="chip" href={`#${c.slug}`}>{c.name}</a>)}
          </nav>
          {COUNTRY_GUIDES.map((c, i) => (
            <div key={c.slug} id={c.slug} className="iq-group iq-country">
              <h2 className="browse-h">{c.name}</h2>
              <p className="iq-process">{c.process}</p>
              <ul className="iq-tips iq-tips-wide">
                {c.tips.map((t) => <li key={t}>{t}</li>)}
              </ul>
              <ol className="iq-list">
                {c.questions.map((x, j) => (
                  <li key={x.q} className="iq-item">
                    <h3><span className="iq-n" aria-hidden="true">{j + 1}</span>{x.q}</h3>
                    <p><b>How to answer: </b>{x.a}</p>
                  </li>
                ))}
              </ol>
              {i === 2 && <AdSlot slot={AD_SLOTS.article} />}
            </div>
          ))}
          <div className="iq-cta iq-cta-wide">
            <b>Practise for your role</b>
            <p>See the questions asked for your job, with sample answers, then get your resume ready with the free builder.</p>
            <div className="browse-more" style={{ margin: 0 }}>
              <Link className="btn" href={INTERVIEW_BASE}>Questions by job role</Link>
              <Link href="/resume">Free resume builder</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
