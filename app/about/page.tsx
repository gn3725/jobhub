import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { BRAND } from "@/lib/brand";
import { pageMeta } from "@/lib/meta";
import { SOCIAL } from "@/lib/footer";

const description = `What ${BRAND.name} is, how job listings are found, checked and closed, how our guides and job market figures are made, and how the site pays for itself.`;

export const metadata: Metadata = pageMeta({ title: "About us", description, path: "/about", keywords: ["about", "how it works"] });

export default function AboutPage() {
  const name = BRAND.name;
  return (
    <LegalPage title={`About ${name}`} intro="A free place to find a job, learn what employers ask for and get your resume ready." path="/about">
      <h2>What we do</h2>
      <p>
        Job openings are spread over thousands of company websites. {name} brings them together so you can search them in one place, by field, skill, country or
        city, and then apply on the employer&apos;s own website. You don&apos;t need an account, and searching and applying are free.
      </p>

      <h2>How job listings work</h2>
      <ul>
        <li>We collect openings that employers and job sites publish openly, and follow the rules those sites set for automated visits.</li>
        <li>We don&apos;t copy the whole advert. Each page gives the main facts and, when the post has them, short key points, then links to the original.</li>
        <li>Openings are checked every week. When one is taken down, we mark it closed.</li>
        <li>If the same opening appears in several places, we aim to show it once.</li>
        <li>We are not the employer or a recruiter, and we never ask for money. If a listing looks wrong or suspicious, <Link href="/contact">report it</Link>.</li>
      </ul>

      <h2>Guides and figures</h2>
      <ul>
        <li>
          <Link href="/skills">Skill guides</Link> explain what a skill is, the tools to know, how to learn it for free and what interviewers ask. The demand
          figures come from our own count of open jobs.
        </li>
        <li>
          <Link href="/interview-questions">Interview guides</Link> give questions with sample answers for each job. Questions marked as asked in real interviews
          are based on public reports by candidates and put in our own words.
        </li>
        <li>
          The <Link href="/job-market">job market report</Link> shows where the jobs are, which are remote and what pay employers list, with notes on what the
          numbers can&apos;t tell you.
        </li>
      </ul>
      <p>Course links go to other websites. We choose them because they are free or low-cost, and nobody pays us to list them.</p>

      <h2>Your resume stays yours</h2>
      <p>
        The <Link href="/resume">resume builder</Link> works inside your browser. Your file isn&apos;t uploaded to us, and you can download the result as a PDF without
        signing up.
      </p>

      <h2>How the site is paid for</h2>
      <p>
        {name} is free to use. It is supported by advertising and by small donations from visitors. Advertisers don&apos;t choose which jobs we list or what our guides say.
      </p>

      <h2>Talk to us</h2>
      <p>
        Found a mistake, or want a listing changed or removed? <Link href="/contact">Send us a message</Link>
        {SOCIAL.linkedin && <> or find us on <a href={SOCIAL.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a></>}.
      </p>
    </LegalPage>
  );
}
