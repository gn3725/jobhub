import JobsBoard from "@/components/JobsBoard";
import { getJobData } from "@/lib/jobs";
import { toLite } from "@/lib/lite";

export default function Home() {
  const all = getJobData().jobs;
  const jobs = all.filter((j) => !j.expiredAt);
  // Ship the newest openings with the page; the full list loads from /jobs-index.json after first paint.
  const stats = {
    total: jobs.length,
    countries: new Set(jobs.map((j) => j.country).filter((c) => !["Worldwide", "Europe", "Asia", "Americas", "EMEA", "APAC", "LATAM", "—"].includes(c))).size,
    expired: all.length - jobs.length,
    remotePct: jobs.length ? Math.round((100 * jobs.filter((j) => j.mode === "Remote").length) / jobs.length) : 0,
  };
  return <JobsBoard initialJobs={jobs.slice(0, 120).map(toLite)} stats={stats} />;
}
