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

/** One opening, normalised from any source. We store a short summary, never the full description. */
export interface Job {
  /** Stable id: `<source>-<source id>` */
  id: string;
  title: string;
  company: string;
  /** City, or "Remote" */
  city: string;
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
}

export interface SourceResult {
  source: string;
  jobs: Job[];
  error?: string;
}
