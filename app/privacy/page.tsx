import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { BRAND } from "@/lib/brand";
import { ADSENSE_CLIENT, GTM_ID, SITE_URL } from "@/lib/site";
import { LEGAL_UPDATED } from "@/lib/legal";

const description = `How ${BRAND.name} handles your information: Google AdSense and cookies, Google Tag Manager, job listings from other websites, the in-browser resume builder, and the contact form.`;

export const metadata: Metadata = {
  title: "Privacy Policy",
  description,
  alternates: { canonical: "/privacy" },
  openGraph: { title: "Privacy Policy", description, url: "/privacy" },
};

const TOC: [string, string][] = [
  ["summary", "The short version"],
  ["collect", "What we collect"],
  ["cookies", "Cookies and advertising"],
  ["gtm", "Google Tag Manager and analytics"],
  ["jobs", "Job listings from other websites"],
  ["resume", "The resume builder"],
  ["contact", "When you contact us"],
  ["sharing", "Who we share data with"],
  ["retention", "How long we keep data"],
  ["rights", "Your choices and rights"],
  ["children", "Children"],
  ["changes", "Changes to this policy"],
  ["reach", "Contact us"],
];

export default function PrivacyPage() {
  const name = BRAND.name;
  const host = SITE_URL.replace(/^https?:\/\//, "");
  return (
    <LegalPage
      title="Privacy Policy"
      intro={`What ${name} collects, why, and the choices you have. No account is needed to use the site.`}
      path="/privacy"
      updated={`Last updated ${LEGAL_UPDATED}`}
      toc={TOC}
    >
      <h2 id="summary">The short version</h2>
      <ul>
        <li>You can search jobs, read skill pages and build a resume without signing up. We don&apos;t ask for your name or email to use the site.</li>
        <li>The site shows ads from <b>Google AdSense</b>. Google and its partners use cookies to show and measure ads, which can include ads based on your visits to this and other websites.</li>
        <li>We use <b>Google Tag Manager</b> to load Google&apos;s site tags, which may measure how the site is used.</li>
        <li>The <b>resume builder runs in your browser</b>. Your resume file and text are not uploaded to our servers.</li>
        <li>If you use the <b>contact form</b>, we receive what you type in it so we can reply.</li>
        <li>We don&apos;t sell your personal information.</li>
      </ul>

      <h2 id="collect">What we collect</h2>
      <h3>Information sent automatically</h3>
      <p>
        Like most websites, our hosting provider (Vercel) receives standard request details when you open a page: your IP address, browser type, the page
        requested, the referring page and the time. These are used to deliver pages, keep the site secure and fix errors, and are kept in short-lived server logs.
      </p>
      <h3>Information you choose to give us</h3>
      <p>Only what you send through the <Link href="/contact">contact form</Link>: your name, email address, topic and message.</p>
      <h3>Information we don&apos;t collect</h3>
      <p>
        We don&apos;t run user accounts, take job applications, or collect payment details. When you press <b>Apply</b>, you leave {name} for the
        employer&apos;s or job board&apos;s own website, and their privacy policy applies there.
      </p>

      <h2 id="cookies">Cookies and advertising (Google AdSense)</h2>
      <p>
        {name} is free because it shows ads served by Google AdSense{ADSENSE_CLIENT ? ` (publisher ${ADSENSE_CLIENT.replace(/^ca-/, "")})` : ""}. Cookies are small files a
        website stores in your browser. Here is how they are used on this site:
      </p>
      <ul>
        <li>Third-party vendors, including Google, use cookies to serve ads based on your prior visits to this website or other websites.</li>
        <li>
          Google&apos;s use of advertising cookies enables it and its partners to serve ads to you based on your visits to this site and/or other sites on the
          Internet.
        </li>
        <li>
          You may opt out of personalised advertising by visiting{" "}
          <a href="https://adssettings.google.com" rel="noopener noreferrer" target="_blank">Google Ads Settings</a>. You can also opt out of some third-party
          vendors&apos; use of cookies for personalised advertising at{" "}
          <a href="https://www.aboutads.info/choices/" rel="noopener noreferrer" target="_blank">aboutads.info</a> (US) or{" "}
          <a href="https://www.youronlinechoices.eu/" rel="noopener noreferrer" target="_blank">youronlinechoices.eu</a> (Europe).
        </li>
        <li>
          Other ad vendors and networks may also serve ads through AdSense. Learn more in{" "}
          <a href="https://policies.google.com/technologies/partner-sites" rel="noopener noreferrer" target="_blank">How Google uses information from sites that use its services</a>{" "}
          and <a href="https://policies.google.com/technologies/ads" rel="noopener noreferrer" target="_blank">how Google uses cookies in advertising</a>.
        </li>
        <li>
          If you are in the European Economic Area, the UK or Switzerland, we ask for your consent before personalised ads are shown, and you can change your
          choice at any time. Without consent, Google may still show non-personalised ads, which use cookies only for things like frequency capping and fraud
          prevention.
        </li>
      </ul>
      <p>
        You can also block or delete cookies in your browser settings. The site keeps working without them, though ads may be less relevant. We don&apos;t
        show ads inside the resume builder, on closed jobs or next to the Apply button.
      </p>
      <h3>Storage our own pages use</h3>
      <p>
        The resume builder saves your draft in your browser&apos;s local storage, so it&apos;s still there when you come back. It never leaves your device, and you
        can remove it by clearing site data in your browser.
      </p>

      <h2 id="gtm">Google Tag Manager and analytics</h2>
      <p>
        {GTM_ID ? <>We use Google Tag Manager ({GTM_ID}) </> : <>We may use Google Tag Manager </>}
        to manage the small pieces of code (tags) Google provides for ads and site measurement. Tag Manager itself doesn&apos;t set cookies for profiling, but
        the tags it loads, such as Google Analytics, may set cookies and collect information like the pages you view, how long you stay, your approximate
        location (from your IP address), and your device and browser type. We use this in aggregate to understand which pages are useful and to improve the
        site. You can opt out of Google Analytics with Google&apos;s{" "}
        <a href="https://tools.google.com/dlpage/gaoptout" rel="noopener noreferrer" target="_blank">browser add-on</a>. See{" "}
        <a href="https://policies.google.com/privacy" rel="noopener noreferrer" target="_blank">Google&apos;s Privacy Policy</a> for how Google handles this data.
      </p>

      <h2 id="jobs">Job listings from other websites</h2>
      <p>
        Job openings on {name} are gathered automatically every day from public company career pages and job boards that allow it. We store the details
        employers publish about the job, such as title, company, location, pay, a short summary and the link to the original posting. Job listings are not
        about you, and we don&apos;t collect information about job seekers from those sources.
      </p>
      <p>
        We show a summary and send you to the original posting to apply. We don&apos;t check or guarantee every listing; see our <Link href="/terms">Terms</Link>.
        If you are an employer and want a listing corrected or removed, <Link href="/contact">contact us</Link>.
      </p>

      <h2 id="resume">The resume builder</h2>
      <p>
        The <Link href="/resume">resume builder</Link> works entirely in your web browser. When you upload a PDF, Word file or text, it is read on your own
        device; the file, the text and the PDF you download are <b>not sent to or stored on our servers</b>, and we can&apos;t see them. Your current draft is kept
        in your browser&apos;s local storage until you clear it. No ads run on the resume builder.
      </p>

      <h2 id="contact">When you contact us</h2>
      <p>
        Messages sent through the contact form are delivered to our inbox by an email delivery service (Resend), along with your name, email address,
        topic, and your IP address and browser details to help stop spam. We use them only to reply and to handle your request. We don&apos;t add you to a
        mailing list.
      </p>

      <h2 id="sharing">Who we share data with</h2>
      <ul>
        <li><b>Google</b> (AdSense, Tag Manager, Analytics), as described above.</li>
        <li><b>Vercel</b>, which hosts the site, and our database provider, which stores job listings only.</li>
        <li><b>Resend</b>, which delivers contact form messages to our inbox.</li>
        <li>Authorities, if the law requires it, or to protect the site and its users from fraud or abuse.</li>
      </ul>
      <p>These providers may process data in countries other than yours, under their own safeguards.</p>

      <h2 id="retention">How long we keep data</h2>
      <p>
        Server logs are kept for a short period by our host. Contact messages stay in our inbox for as long as needed to deal with your request, and you can
        ask us to delete them. Cookie lifetimes are set by Google; you can clear them at any time.
      </p>

      <h2 id="rights">Your choices and rights</h2>
      <p>
        Depending on where you live (for example under the GDPR in Europe, the UK GDPR, India&apos;s Digital Personal Data Protection Act, or California&apos;s CCPA),
        you may have the right to access, correct or delete personal data we hold about you, to object to or limit how it is used, and to withdraw consent.
        Since we hold very little about you, the main thing we may have is a message you sent us. <Link href="/contact">Contact us</Link> with the topic
        &quot;Privacy request&quot; and we&apos;ll reply within 30 days. You can also complain to your local data protection authority.
      </p>

      <h2 id="children">Children</h2>
      <p>{name} is meant for job seekers and is not directed at children under 16. We don&apos;t knowingly collect information from children.</p>

      <h2 id="changes">Changes to this policy</h2>
      <p>If we change this policy, we&apos;ll update it on this page and change the date at the top.</p>

      <h2 id="reach">Contact us</h2>
      <p>
        Questions about privacy? Use the <Link href="/contact">contact form</Link> and choose &quot;Privacy request&quot;. This policy applies to {host}.
      </p>
    </LegalPage>
  );
}
