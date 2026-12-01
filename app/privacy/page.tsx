import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { BRAND } from "@/lib/brand";
import { LEGAL_UPDATED } from "@/lib/legal";

const description = `How ${BRAND.name} handles your information.`;

export const metadata: Metadata = {
  title: "Privacy Policy",
  description,
  alternates: { canonical: "/privacy" },
  openGraph: { title: "Privacy Policy", description, url: "/privacy" },
};

export default function PrivacyPage() {
  const name = BRAND.name;
  return (
    <LegalPage title="Privacy Policy" intro={`How ${name} handles your information.`} path="/privacy" updated={`Last updated ${LEGAL_UPDATED}`}>
      <h2>Information we collect</h2>
      <p>
        You can use {name} without an account. We don&apos;t ask for your personal details to search jobs or build a resume. If you contact us, we receive
        the name, email and message you send, and use them only to reply.
      </p>

      <h2>Resume builder</h2>
      <p>The resume builder works in your browser. Your resume files are not uploaded to or stored on our servers.</p>

      <h2>Cookies and ads</h2>
      <p>
        We show ads to keep {name} free. Third-party vendors, including Google, use cookies to serve ads based on your prior visits to this and other
        websites. You can opt out of personalised ads at{" "}
        <a href="https://adssettings.google.com" rel="noopener noreferrer" target="_blank">Google Ads Settings</a> or{" "}
        <a href="https://www.aboutads.info/choices/" rel="noopener noreferrer" target="_blank">aboutads.info</a>, and you can block cookies in your browser.
      </p>

      <h2>Job listings and other websites</h2>
      <p>
        Job listings link to the employer&apos;s or job board&apos;s own website. When you leave {name}, that website&apos;s privacy policy applies.
      </p>

      <h2>Your choices</h2>
      <p>
        We don&apos;t sell your personal information. To ask about, correct or delete anything you sent us, <Link href="/contact?topic=Privacy%20request">contact us</Link>.
      </p>

      <h2>Changes</h2>
      <p>We may update this policy. The date above shows the latest version.</p>
    </LegalPage>
  );
}
