/**
 * What the footer shows, in one place: the link columns, the picture links and the social icons.
 * Donation links and the QR code come from lib/donate.ts.
 */
import type { Network } from "./social";

export interface FooterColumn {
  title: string;
  links: { label: string; href: string }[];
}

export const ABOUT: FooterColumn = {
  title: "About us",
  links: [
    { label: "About UrJobHub", href: "/about" },
    { label: "Contact us", href: "/contact" },
    { label: "Privacy Policy", href: "/privacy" },
    { label: "Terms and Conditions", href: "/terms" },
  ],
};

export const JOB_SEEKERS: FooterColumn = {
  title: "Job seekers",
  links: [
    { label: "Find jobs", href: "/" },
    { label: "Remote jobs", href: "/remote-jobs" },
    { label: "Internships", href: "/internships" },
    { label: "Fresher jobs", href: "/entry-level-jobs" },
    { label: "Resume builder", href: "/resume" },
    { label: "Trending skills", href: "/skills" },
    { label: "Job market report", href: "/job-market" },
    { label: "Interview questions", href: "/interview-questions" },
  ],
};

export const POPULAR: FooterColumn = {
  title: "Popular jobs",
  links: [
    { label: "Browse by country", href: "/jobs" },
    { label: "Jobs in India", href: "/jobs/in/india" },
    { label: "Work from home in India", href: "/remote-jobs/in-india" },
    { label: "Data and AI jobs", href: "/jobs/role/data-ai" },
    { label: "Engineering jobs", href: "/jobs/role/engineering" },
    { label: "Marketing jobs", href: "/jobs/role/marketing" },
  ],
};

export const GUIDES = [
  { kind: "Interview guide", title: "Software engineer interview questions", href: "/interview-questions/software-engineer", art: "chat" },
  { kind: "Skill guide", title: "Python: what it is and how to learn it", href: "/skills/python", art: "steps" },
  { kind: "By country", title: "How interviews work in each country", href: "/interview-questions/by-country", art: "globe" },
] as const;

/** The site's own social pages. Paste a page's full https:// link to show its icon; "" hides it. */
export const SOCIAL: Record<Network, string> = {
  linkedin: "https://www.linkedin.com/company/urjobhub",
};
