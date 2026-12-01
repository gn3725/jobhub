import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import Listing from "@/components/Listing";
import { searchJobs } from "@/lib/store";
import { roleCounts, roleLinks } from "@/lib/browse";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const { total } = await searchJobs({ mode: "Remote", limit: 1 });
  const description = `${total.toLocaleString("en")} remote jobs worldwide, work from home roles in engineering, data, design, marketing, sales and more. Updated daily from career sites and job boards.`;
  return pageMeta({ title: "Remote jobs", description, path: "/remote-jobs", keywords: ["work from home jobs", "remote work", "work from anywhere", "remote jobs worldwide"] });
}

export default async function RemotePage() {
  const [{ total, jobs }, roles] = await Promise.all([searchJobs({ mode: "Remote", limit: 60 }), roleCounts()]);
  return (
    <Listing
      title="Remote jobs"
      intro="Work-from-anywhere and work-from-home openings, gathered daily from company career pages and remote job boards. Check each posting for the countries or time zones it accepts."
      crumbs={[{ name: "Jobs", path: "/jobs" }, { name: "Remote", path: "/remote-jobs" }]}
      jobs={jobs}
      total={total}
      filterHref="/?mode=Remote"
      related={[{ title: "All jobs by field", links: roleLinks(roles) }]}
    />
  );
}
