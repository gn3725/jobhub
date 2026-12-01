export type WorkMode = "Remote" | "Hybrid" | "Onsite";

export type Role =
  | "Engineering"
  | "Data & AI"
  | "Design"
  | "Product"
  | "Marketing"
  | "Sales"
  | "Security"
  | "Operations"
  | "Finance"
  | "Other";

export type SectionKind = "Responsibilities" | "Requirements" | "Nice to have" | "Benefits";
/** A short list of key points from the description, e.g. what you'll do or what they want. */
export interface JobSection {
  kind: SectionKind;
  items: string[];
}

/** One opening, normalised from any source. We store a short summary and key points, never the full description. */
export interface Job {
  /** Stable id: `<source>-<source id>` */
  id: string;
  title: string;
  company: string;
  /** City, or "Remote" */
  city: string;
  /** State, province or emirate when known, e.g. "Texas", "Ontario", "Karnataka" */
  region?: string;
  /** Country or region, e.g. "India", "Europe", "Worldwide" */
  country: string;
  mode: WorkMode;
  role: Role;
  type: string;
  pay: string | null;
  /** ISO date the job was posted (or last updated if that is all the source gives) */
  postedAt: string;
  /** Human name of the source, shown on every listing */
  source: string;
  /** The original posting. Apply always goes here. */
  url: string;
  skills: string[];
  /** Plain-text summary, at most ~400 characters */
  summary: string;
  /** Key points pulled from the description (at most 10 short items per section) */
  details?: JobSection[];
  /** Which fetch produced it (e.g. "greenhouse:stripe", "Site:Adobe"); used to tell when it was removed. */
  feed?: string;
  /** ISO time the site first and last saw it listed at the source. */
  firstSeen?: string;
  lastSeen?: string;
  /** ISO time it was found removed from the source. Expired jobs stay on the site for a while, marked as closed. */
  expiredAt?: string;
}

export interface SourceResult {
  source: string;
  jobs: Job[];
  error?: string;
}
