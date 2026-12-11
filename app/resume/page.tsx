import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import ResumeBuilder from "@/components/ResumeBuilder";
import { ldJson } from "@/lib/seo";
import { abs } from "@/lib/site";
import DonateLink from "@/components/DonateLink";
import { BRAND } from "@/lib/brand";
import { RESUME_FAQ } from "@/lib/resumeFaq";
import { RESUME_FONTS, RESUME_GUIDES } from "@/lib/resumeGuides";
import ResumeGuideLinks from "@/components/ResumeGuideLinks";

export const metadata: Metadata = pageMeta({
  title: "Free Resume Builder & CV Maker, No Sign-Up",
  description: "100% free resume builder and CV maker. No sign-up, no login, no watermark. Upload or paste your resume, pick a design and download a PDF in minutes.",
  path: "/resume",
  keywords: ["free resume builder", "resume builder", "resume maker", "free resume maker", "CV maker", "CV creator", "free CV builder", "resume builder no sign up", "resume templates", "ATS resume", "resume PDF"],
});

export default function ResumePage() {
  return (
    <section className="wrap">
      {/* Tells search engines this page is a free web app (it can show as "Free" in results), plus the FAQ shown below. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: ldJson([
            {
              "@context": "https://schema.org",
              "@type": "WebApplication",
              name: `${BRAND.name} Free Resume Builder`,
              alternateName: "Free CV maker",
              url: abs("/resume"),
              applicationCategory: "BusinessApplication",
              operatingSystem: "Any (runs in the browser)",
              browserRequirements: "Requires JavaScript",
              isAccessibleForFree: true,
              description: "100% free resume builder and CV maker. No sign-up or login. Upload or paste your resume, edit every field, pick a design and download a PDF.",
              featureList: [
                "100% free, no watermark",
                "No sign-up or login",
                "Upload PDF, Word (.docx) or text",
                "Edit every field",
                "Many designs, including a Classic ATS design",
                "Download as PDF",
                "Runs in your browser",
              ],
              offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
              publisher: { "@type": "Organization", name: BRAND.name, url: abs("/") },
            },
            {
              "@context": "https://schema.org",
              "@type": "FAQPage",
              mainEntity: RESUME_FAQ.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
            },
          ]),
        }}
      />
      {/* Extra typefaces used only by the one-of-a-kind designs */}
      <link rel="stylesheet" precedence="default" href={RESUME_FONTS} />
      <div className="in">
        <div className="sec-h">
          <div>
            <h1>Free resume builder: no sign-up, no login</h1>
            <p>Make a resume or CV that stands out, 100% free. Upload or paste your current resume, and we read it into fields you can edit, then set it in a design made just for you. Shuffle until you love it and download a PDF. No account, no watermark, and everything stays in your browser.</p>
            <ul className="skill-chips" aria-label="Why use it">
              <li><span>100% free</span></li>
              <li><span>No sign-up or login</span></li>
              <li><span>No watermark</span></li>
              <li><span>PDF download</span></li>
              <li><span>Private: stays in your browser</span></li>
            </ul>
            <DonateLink withQr />
          </div>
        </div>
        <ResumeBuilder />
        <h2 className="browse-h">Free resume guides</h2>
        <p className="landing-learn">Advice for your situation, each with the same free builder: ATS resumes, first resumes for freshers, CVs, templates, formats and more.</p>
        <ResumeGuideLinks guides={RESUME_GUIDES} />
        <h2 className="browse-h">Free resume builder: questions</h2>
        <div className="faq">
          {RESUME_FAQ.map((x) => (
            <div key={x.q}>
              <h3>{x.q}</h3>
              <p>{x.a}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
