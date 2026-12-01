import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { BRAND } from "@/lib/brand";
import { LEGAL_COUNTRY, LEGAL_UPDATED } from "@/lib/legal";

const description = `The terms for using ${BRAND.name}, the free job hub: how job listings, Apply links to employer sites, trending skills and the free resume builder work.`;

export const metadata: Metadata = pageMeta({ title: "Terms and Conditions", description, path: "/terms", keywords: ["terms and conditions", "terms of use"] });

export default function TermsPage() {
  const name = BRAND.name;
  return (
    <LegalPage title="Terms and Conditions" intro={`By using ${name}, you agree to these terms.`} path="/terms" updated={`Last updated ${LEGAL_UPDATED}`}>
      <h2>Our service</h2>
      <p>
        {name} is a free website to find jobs, explore trending skills and build a resume. We may change or stop any part of the site at any time.
      </p>

      <h2>Job listings</h2>
      <p>
        Jobs are posted by employers and other websites. We don&apos;t guarantee that a listing is accurate or still open, and we are not the employer.
        You apply on the employer&apos;s own website. Never pay anyone to apply for a job, and <Link href="/contact">report</Link> anything suspicious.
      </p>

      <h2>Using the site</h2>
      <p>Please don&apos;t misuse the site, overload it, copy it in bulk, or click ads you aren&apos;t interested in.</p>

      <h2>Your resume</h2>
      <p>You own your resume and are responsible for what you put in it.</p>

      <h2>Liability</h2>
      <p>
        The site is provided &quot;as is&quot;. To the extent the law allows, {name} isn&apos;t liable for any loss from using the site, its listings or other
        websites it links to.
      </p>

      <h2>Governing law</h2>
      <p>These terms are governed by the laws of {LEGAL_COUNTRY}.</p>

      <h2>Changes and contact</h2>
      <p>
        We may update these terms; the date above shows the latest version. Questions? <Link href="/contact">Contact us</Link>.
      </p>
    </LegalPage>
  );
}
