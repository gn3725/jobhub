import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { pageMeta } from "@/lib/meta";
import ResumeBuilder from "@/components/ResumeBuilder";
import ResumeGuideLinks from "@/components/ResumeGuideLinks";
import DonateLink from "@/components/DonateLink";
import { breadcrumbLd, ldJson } from "@/lib/seo";
import { abs } from "@/lib/site";
import { RESUME_BASE, RESUME_FONTS, RESUME_GUIDES, getGuide, guidePath, otherGuides } from "@/lib/resumeGuides";

type Props = { params: Promise<{ guide: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return RESUME_GUIDES.map((g) => ({ guide: g.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const g = getGuide((await params).guide);
  if (!g) return { title: "Not found" };
  return pageMeta({ title: g.title, description: g.description, path: guidePath(g), keywords: [...g.keywords, "free resume builder"] });
}

export default async function ResumeGuidePage({ params }: Props) {
  const g = getGuide((await params).guide);
  if (!g) notFound();
  const path = guidePath(g);
  const ld = [
    breadcrumbLd([
      { name: "Free resume builder", path: RESUME_BASE },
      { name: g.name, path },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      name: g.h1,
      url: abs(path),
      mainEntity: g.faq.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
    },
  ];

  return (
    <>
      {ld.map((d, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(d) }} />)}
      <link rel="stylesheet" precedence="default" href={RESUME_FONTS} />
      <section className="ohero wrap">
        <div className="in">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href={RESUME_BASE}>Free resume builder</Link>
            <span aria-hidden="true">/</span>
            <span>{g.name}</span>
          </nav>
          <h1>{g.h1}</h1>
          <p>{g.intro}</p>
        </div>
      </section>
      <section className="wrap">
      <div className="in">
        <ul className="skill-chips rg-chips" aria-label="Why use it">
          <li><span>100% free</span></li>
          <li><span>No sign-up or login</span></li>
          <li><span>No watermark</span></li>
          <li><span>PDF download</span></li>
        </ul>
        <ResumeBuilder start={g.start} />

        <article className="rg-body">
          {g.sections.map((s) => (
            <div key={s.h}>
              <h2 className="browse-h">{s.h}</h2>
              {s.p?.map((t) => <p key={t}>{t}</p>)}
              {s.list && <ul>{s.list.map((t) => <li key={t}>{t}</li>)}</ul>}
            </div>
          ))}
          {g.links && g.links.length > 0 && (
            <p className="landing-learn">
              Also useful:{" "}
              {g.links.map((l, i) => (
                <span key={l.href}>{i > 0 && " · "}<Link href={l.href}>{l.label}</Link></span>
              ))}
            </p>
          )}
        </article>

        <h2 className="browse-h">Questions</h2>
        <div className="faq">
          {g.faq.map((x) => (
            <div key={x.q}>
              <h3>{x.q}</h3>
              <p>{x.a}</p>
            </div>
          ))}
        </div>

        <h2 className="browse-h">More free resume guides</h2>
        <ResumeGuideLinks guides={otherGuides(g)} />
        <div className="browse-more">
          <Link className="btn" href={RESUME_BASE}>Open the free resume builder</Link>
          <Link href="/">Find jobs to apply for</Link>
        </div>
        <DonateLink />
      </div>
      </section>
    </>
  );
}
