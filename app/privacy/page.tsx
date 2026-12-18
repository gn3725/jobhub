import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { BRAND } from "@/lib/brand";
import { LEGAL_UPDATED } from "@/lib/legal";

const description = `How ${BRAND.name} handles your data: no account, only your email if you ask for job alerts, and the resume builder runs in your browser so your files stay with you.`;

export const metadata: Metadata = pageMeta({ title: "Privacy Policy", description, path: "/privacy", keywords: ["privacy policy"] });

export default function PrivacyPage() {
  const name = BRAND.name;
  return (
    <LegalPage title="Privacy Policy" intro={`${name} is a job hub: we bring job openings together so you can find them easily and apply on the employer's own website.`} path="/privacy" updated={`Last updated ${LEGAL_UPDATED}`}>
      <h2>We don&apos;t collect your personal data</h2>
      <p>
        You can use {name} without an account. We don&apos;t ask for or store your personal details. The resume builder works in your browser, and your
        files are not uploaded to us. If you contact us, we use your message only to reply.
      </p>

      <h2>Job alert emails</h2>
      <p>
        If you sign up for a job alert, we keep only your email address and the search you picked, and use them only to send you that alert once a
        week. Every email has an unsubscribe link; unsubscribing deletes your address from that alert straight away.
      </p>

      <h2>Applying for jobs</h2>
      <p>
        When you apply, you go to the employer&apos;s or job board&apos;s own website, and their privacy policy applies there. We don&apos;t handle or track
        applications and aren&apos;t responsible for them.
      </p>

      <h2>Ads</h2>
      <p>
        Third-party vendors, including Google, may use cookies to show ads on this site. You can turn off personalised ads in{" "}
        <a href="https://adssettings.google.com" rel="noopener noreferrer" target="_blank">Google Ads Settings</a>.
      </p>

      <h2>Questions</h2>
      <p>
        <Link href="/contact">Contact us</Link> any time.
      </p>
    </LegalPage>
  );
}
