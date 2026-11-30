import JobsBoard from "@/components/JobsBoard";
import { getOverview, searchJobs } from "@/lib/store";

// With a database the page refreshes hourly; with data/jobs.json it updates on each deploy.
export const revalidate = 3600;

export default async function Home() {
  const [overview, first] = await Promise.all([getOverview(), searchJobs({ limit: 60 })]);
  return <JobsBoard initial={first} overview={overview} />;
}
