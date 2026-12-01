import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import ContactForm from "@/components/ContactForm";
import { BRAND } from "@/lib/brand";

const description = `Get in touch with ${BRAND.name}: questions, feedback, reporting a job, removal requests, advertising and privacy requests.`;

export const metadata: Metadata = {
  title: "Contact us",
  description,
  alternates: { canonical: "/contact" },
  openGraph: { title: "Contact us", description, url: "/contact" },
};

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const { topic } = await searchParams;
  return (
    <LegalPage title="Contact us" intro="Questions, feedback, a job to report, or a removal request? Send us a message and we'll reply by email." path="/contact">
      <div className="contact-grid">
        <div>
          <h2>Send a message</h2>
          <ContactForm initialTopic={topic} />
        </div>
        <aside className="contact-side">
          <div className="callout">
            <h3>Applying for a job?</h3>
            <p style={{ margin: 0 }}>
              {BRAND.name} doesn&apos;t take applications or hire for the roles listed. Use the <b>Apply</b> button on the job page to apply on the
              employer&apos;s own site, and contact them about your application.
            </p>
          </div>
          <div className="callout">
            <h3>Employers</h3>
            <p style={{ margin: 0 }}>To fix or remove a listing, choose &quot;Report a job or ask for removal&quot; and include the job&apos;s link.</p>
          </div>
          <div className="callout">
            <h3>Privacy</h3>
            <p style={{ margin: 0 }}>
              To access or delete data, choose &quot;Privacy request&quot;. Read our <Link href="/privacy">Privacy Policy</Link> and{" "}
              <Link href="/terms">Terms</Link>.
            </p>
          </div>
        </aside>
      </div>
    </LegalPage>
  );
}
