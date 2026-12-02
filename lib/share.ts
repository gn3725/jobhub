// Plain share links for job pages: no SDKs or scripts, each one opens the network's own share screen.
import { abs } from "./site";

export type ShareNetwork = "whatsapp" | "linkedin" | "x";
export type ShareLink = { network: ShareNetwork; label: string; href: string };

/** Adds utm tags so shared visits show up by network in analytics. */
export function sharedUrl(path: string, network: ShareNetwork): string {
  const url = new URL(abs(path));
  url.searchParams.set("utm_source", network);
  url.searchParams.set("utm_medium", "share");
  return url.toString();
}

/** The message shown with a shared job: "Data Engineer at Acme (Remote)". */
export function shareText(job: { title: string; company: string; mode?: string; place?: string }): string {
  const where = job.mode === "Remote" ? " (Remote)" : job.place && job.place !== "—" ? `, ${job.place}` : "";
  return `${job.title} at ${job.company}${where}`;
}

/** WhatsApp, LinkedIn and X share links for a page on this site. */
export function shareLinks(path: string, text: string): ShareLink[] {
  const e = encodeURIComponent;
  const wa = sharedUrl(path, "whatsapp");
  const li = sharedUrl(path, "linkedin");
  const x = sharedUrl(path, "x");
  return [
    // WhatsApp takes one text field, so the link goes on its own line for a clean preview.
    { network: "whatsapp", label: "WhatsApp", href: `https://wa.me/?text=${e(`${text}\n${wa}`)}` },
    // LinkedIn only reads the url; the title and image come from the page's Open Graph tags.
    { network: "linkedin", label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${e(li)}` },
    { network: "x", label: "X", href: `https://x.com/intent/post?text=${e(text)}&url=${e(x)}` },
  ];
}
