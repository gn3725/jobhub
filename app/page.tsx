import JobsBoard from "@/components/JobsBoard";
import { getJobData } from "@/lib/jobs";

export default function Home() {
  const { jobs } = getJobData();
  return <JobsBoard jobs={jobs} />;
}
