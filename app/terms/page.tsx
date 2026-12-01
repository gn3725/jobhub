import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { BRAND } from "@/lib/brand";
import { LEGAL_COUNTRY, LEGAL_UPDATED } from "@/lib/legal";

const description = `The rules for using ${BRAND.name}: job listings from other websites, applying on the original posting, the free resume builder, ads, and liability.`;

export const metadata: Metadata = {
  title: "Terms and Conditions",
  description,
  alternates: { canonical: "/terms" },
  openGraph: { title: "Terms and Conditions", description, url: "/terms" },
};

const TOC: [string, string][] = [
  ["agree", "Using the site"],
  ["service", "What we provide"],
  ["listings", "Job listings"],
  ["apply", "Applying and third-party sites"],
  ["scams", "Staying safe"],
  ["resume", "The resume builder"],
  ["use", "Acceptable use"],
  ["ip", "Content and trademarks"],
  ["ads", "Advertising"],
  ["employers", "Employers and removals"],
  ["warranty", "No warranty"],
  ["liability", "Limitation of liability"],
  ["law", "Governing law"],
  ["changes", "Changes"],
  ["reach", "Contact"],
];

export default function TermsPage() {
  const name = BRAND.name;
  return (
    <LegalPage
      title="Terms and Conditions"
      intro={`The ground rules for using ${name}. Please read them; by using the site you agree to them.`}
      path="/terms"
      updated={`Last updated ${LEGAL_UPDATED}`}
      toc={TOC}
    >
      <h2 id="agree">Using the site</h2>
      <p>
        These terms apply to everyone who visits or uses {name} (&quot;we&quot;, &quot;us&quot;, &quot;the site&quot;). If you don&apos;t agree with them, please don&apos;t use the
        site. Our <Link href="/privacy">Privacy Policy</Link> explains how we handle information and forms part of these terms.
      </p>

      <h2 id="service">What we provide</h2>
      <p>
        {name} is a free job search website. We gather job openings from company career pages and job boards worldwide, show a summary of each one, and link
        to the original posting so you can apply there. We also publish trending skills with places to learn them, and a free resume builder. We may change,
        pause or stop any part of the site at any time.
      </p>

      <h2 id="listings">Job listings</h2>
      <ul>
        <li>Listings are collected automatically from public sources that allow it. They are written and owned by the employers and websites that published them, not by us.</li>
        <li>
          We don&apos;t verify every listing and can&apos;t guarantee that a job is accurate, complete, still open, or genuine. Details such as pay, location,
          remote status and requirements may be summarised or simplified. The original posting is the one that counts.
        </li>
        <li>Jobs removed at the source stay on {name} for a while marked &quot;Closed&quot;, so links keep working.</li>
        <li>Listing a job doesn&apos;t mean we endorse the employer, and we are not the employer or a recruiter for any role.</li>
      </ul>

      <h2 id="apply">Applying and third-party sites</h2>
      <p>
        We don&apos;t accept applications. The Apply button takes you to the employer&apos;s or job board&apos;s own website. Anything you share there, and any
        hiring decision, is between you and them under their terms and privacy policy. We aren&apos;t responsible for third-party websites, their content,
        or their practices.
      </p>

      <h2 id="scams">Staying safe</h2>
      <div className="callout">
        A genuine employer will never ask you to pay a fee to apply, buy equipment through them, or share bank or card details before a written offer.
        If a listing looks like a scam, don&apos;t send money or documents, and please <Link href="/contact">report it to us</Link> so we can remove it.
      </div>

      <h2 id="resume">The resume builder</h2>
      <p>
        The resume builder is free and runs in your browser; your files aren&apos;t uploaded to us (see the <Link href="/privacy#resume">Privacy Policy</Link>).
        You are responsible for what you put in your resume and for checking the result before you send it. You own your resume and may use the designs it
        produces for your own job search, including commercially. Please don&apos;t resell the designs or templates themselves.
      </p>

      <h2 id="use">Acceptable use</h2>
      <p>You agree not to:</p>
      <ul>
        <li>use the site for anything unlawful, misleading or harmful;</li>
        <li>overload, attack or try to break into the site, or interfere with its security;</li>
        <li>scrape or copy the site in bulk in a way that strains it or republishes our pages as your own (reading pages, linking, and well-behaved search and AI crawlers that respect our robots.txt are welcome);</li>
        <li>click on ads you aren&apos;t genuinely interested in, or encourage others to, or use bots to generate ad views or clicks;</li>
        <li>send spam, abuse or malware through the contact form.</li>
      </ul>
      <p>We may block access for anyone who breaks these rules.</p>

      <h2 id="ip">Content and trademarks</h2>
      <p>
        The site&apos;s design, text, code and brand belong to {name}. Job listings, company names and logos belong to their owners and are shown only to
        identify the job and link to its source. If you think something on the site infringes your rights, <Link href="/contact">contact us</Link> and we&apos;ll
        look into it promptly.
      </p>

      <h2 id="ads">Advertising</h2>
      <p>
        The site is funded by ads, including ads served by Google AdSense. Ads are clearly labelled and are provided by third parties; we don&apos;t
        endorse the products or services advertised. See the <Link href="/privacy#cookies">Privacy Policy</Link> for how ad cookies work and how to opt out.
      </p>

      <h2 id="employers">Employers and removals</h2>
      <p>
        If you are an employer or site owner and want a listing corrected, removed, or your site excluded from our crawler, <Link href="/contact">contact us</Link>{" "}
        and choose &quot;Report a job or ask for removal&quot;. Our crawler also obeys robots.txt rules.
      </p>

      <h2 id="warranty">No warranty</h2>
      <p>
        The site is provided free &quot;as is&quot; and &quot;as available&quot;. To the extent the law allows, we make no promises that it will be accurate, complete,
        uninterrupted, or error-free, or that any job will lead to an interview or offer.
      </p>

      <h2 id="liability">Limitation of liability</h2>
      <p>
        To the extent the law allows, {name} and the people behind it are not liable for any indirect or consequential loss, or for loss arising from job
        listings, third-party websites, employers, advertisers, or your reliance on information on the site. Nothing in these terms limits liability that
        cannot be limited by law.
      </p>

      <h2 id="law">Governing law</h2>
      <p>
        These terms are governed by the laws of {LEGAL_COUNTRY}, and disputes will be handled by the courts of {LEGAL_COUNTRY}, unless the law of the country
        you live in gives you the right to bring a claim there.
      </p>

      <h2 id="changes">Changes</h2>
      <p>We may update these terms. The date at the top shows the latest version, and continuing to use the site means you accept it.</p>

      <h2 id="reach">Contact</h2>
      <p>Questions about these terms? <Link href="/contact">Get in touch</Link>.</p>
    </LegalPage>
  );
}
