import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/meta";
import AdSlot from "@/components/AdSlot";
import { AD_SLOTS, abs } from "@/lib/site";
import { breadcrumbLd, ldJson } from "@/lib/seo";
import GuideSearch from "@/components/GuideSearch";
import { guideIndex, POPULAR_GUIDES } from "@/lib/guideIndex";
import { COMMON_QUESTIONS, COUNTRY_GUIDES, INTERVIEW_BASE, INTERVIEW_COUNTRIES_PATH, INTERVIEW_GROUPS, INTERVIEW_ROLES, interviewPath } from "@/lib/interview";

export const metadata: Metadata = pageMeta({
  title: "Interview questions and answers by job role",
  description: `Common interview questions with short sample answers for ${INTERVIEW_ROLES.length} popular roles, from software engineer to accountant, plus the questions every interview asks. Free, no sign-up.`,
  path: INTERVIEW_BASE,
  keywords: ["interview questions", "interview questions and answers", "job interview preparation", "common interview questions", "interview tips"],
});

const total = INTERVIEW_ROLES.reduce((a, r) => a + r.questions.length, 0);

export default function InterviewIndexPage() {
  const index = guideIndex();
  const popular = POPULAR_GUIDES.map((s) => index.find((d) => d.href === `${INTERVIEW_BASE}/${s}`)).filter((d): d is NonNullable<typeof d> => !!d);
  const ld = [
    breadcrumbLd([{ name: "Interview questions", path: INTERVIEW_BASE }]),
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "Interview questions and answers by job role",
      url: abs(INTERVIEW_BASE),
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: INTERVIEW_ROLES.length,
        itemListElement: INTERVIEW_ROLES.map((r, i) => ({ "@type": "ListItem", position: i + 1, url: abs(interviewPath(r)), name: `${r.title} interview questions` })),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: COMMON_QUESTIONS.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
    },
  ];
  return (
    <>
      {ld.map((d, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(d) }} />)}
      <section className="ohero wrap ohero-job">
        <div className="in">
          <h1>Interview questions and answers</h1>
          <p>
            Search or pick your role to see the questions interviewers ask most, with a short sample answer for each and tips to prepare. {total} questions across {INTERVIEW_ROLES.length} roles,
            next to the open jobs for that role. Free to read, no sign-up.
          </p>
        </div>
      </section>
      <section className="wrap">
        <div className="in">
          <GuideSearch index={index} popular={popular} />
          <div className="iq-world">
            <div>
              <b>Interviewing in another country?</b>
              <p>How interviews work in {COUNTRY_GUIDES.map((c) => c.name).slice(0, 6).join(", ")} and more, with local questions like notice period, visa and salary.</p>
            </div>
            <Link className="btn" href={INTERVIEW_COUNTRIES_PATH}>Interviews by country →</Link>
          </div>
          {INTERVIEW_GROUPS.map((g) => (
            <div key={g.name}>
              <h2 className="browse-h">{g.name}</h2>
              <ul className="iq-roles">
                {g.roles.map((r) => (
                  <li key={r.slug}>
                    <Link href={interviewPath(r)}>
                      <b>{r.title}</b>
                      <span>{r.questions.length} questions with answers</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <AdSlot slot={AD_SLOTS.feed} />

          <h2 className="browse-h" id="common">Questions almost every interview asks</h2>
          <ol className="iq-list">
            {COMMON_QUESTIONS.map((x, i) => (
              <li key={x.q} className="iq-item">
                <h3><span className="iq-n" aria-hidden="true">{i + 1}</span>{x.q}</h3>
                <p><b>How to answer: </b>{x.a}</p>
              </li>
            ))}
          </ol>

          <div className="iq-cta iq-cta-wide">
            <b>Got the interview? Make sure your resume is ready too.</b>
            <p>Upload your old resume and get a fresh, ATS-friendly design as a PDF in minutes. Free, no sign-up.</p>
            <div className="browse-more" style={{ margin: 0 }}>
              <Link className="btn" href="/resume">Open the resume builder</Link>
              <Link href="/skills">See trending skills</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
