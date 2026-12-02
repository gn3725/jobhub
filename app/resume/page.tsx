import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import ResumeBuilder from "@/components/ResumeBuilder";
import { ldJson } from "@/lib/seo";
import { abs } from "@/lib/site";
import DonateLink from "@/components/DonateLink";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = pageMeta({
  title: "Free resume builder",
  description: "Upload your resume and get it back in a striking new design, free. Edit every field, pick a theme and download a PDF. No sign-up.",
  path: "/resume",
  keywords: ["resume builder", "free resume builder", "CV maker", "resume templates", "resume design", "resume PDF", "no sign-up resume"],
});

export default function ResumePage() {
  return (
    <section className="wrap">
      {/* Tells search engines this page is a free web app (it can show as "Free" in results). */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: ldJson({
            "@context": "https://schema.org",
            "@type": "WebApplication",
            name: `${BRAND.name} resume builder`,
            url: abs("/resume"),
            applicationCategory: "BusinessApplication",
            operatingSystem: "Any (runs in the browser)",
            description: "Upload your resume and get it back in a new design. Edit every field, pick a theme and download a PDF. No sign-up.",
            offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          }),
        }}
      />
      {/* Extra typefaces used only by the one-of-a-kind designs */}
      <link rel="stylesheet" precedence="default" href="https://fonts.googleapis.com/css2?family=Fraunces:wght@400;700&family=IBM+Plex+Sans:wght@400;600;700&family=Space+Grotesk:wght@400;700&family=Syne:wght@400;800&family=Playfair+Display:wght@400;800&family=Source+Serif+4:wght@400;600;700&family=Bricolage+Grotesque:wght@400;800&display=swap" />
      <div className="in">
        <div className="sec-h">
          <div>
            <h1>Free resume, redesigned</h1>
            <p>Upload or paste your current resume. We read it into fields you can edit, then set it in a design made just for you. Shuffle until you love it, download a PDF, and pay nothing. Everything stays in your browser.</p>
            <DonateLink withQr />
          </div>
        </div>
        <ResumeBuilder />
      </div>
    </section>
  );
}
