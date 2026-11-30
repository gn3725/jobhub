import JobsBoard from "@/components/JobsBoard";
import { getJobData } from "@/lib/jobs";

export default function Home() {
  // The list doesn't show summaries, so leave them out to keep the page light.
  const jobs = getJobData().jobs.map(({ summary: _summary, ...j }) => ({ ...j, summary: "" }));
  return <JobsBoard jobs={jobs} />;
}
