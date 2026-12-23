import type { Metadata } from "next";
import { monthYear, openings, pageMeta } from "@/lib/meta";
import Listing from "@/components/Listing";
import { searchJobs } from "@/lib/store";
import { roleCounts, roleLinks } from "@/lib/browse";
import { remoteIndex, remoteLinks } from "@/lib/remote";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const { total } = await searchJobs({ mode: "Remote", limit: 1 });
  const description = `Find ${total.toLocaleString("en")} remote and work-from-home jobs worldwide in IT, engineering, data, design, customer support, marketing, sales and more. Updated weekly. Apply directly with the employer.`;
  return pageMeta({ title: `Remote jobs: ${openings(total)} work from home (${monthYear()})`, description, path: "/remote-jobs", keywords: ["work from home jobs", "remote work", "work from anywhere", "remote jobs worldwide", "online jobs", "remote jobs hiring now"] });
}

export default async function RemotePage() {
  const [{ total, jobs }, roles, remote] = await Promise.all([searchJobs({ mode: "Remote", limit: 60 }), roleCounts(), remoteIndex()]);
  return (
    <Listing
      title="Remote jobs"
      intro="Work-from-anywhere and work-from-home openings, updated every week. Check each posting for the countries or time zones it accepts."
      crumbs={[{ name: "Jobs", path: "/jobs" }, { name: "Remote", path: "/remote-jobs" }]}
      jobs={jobs}
      total={total}
      filterHref="/?mode=Remote"
      feed={{ mode: "Remote" }}
      related={[
        { title: "Work from home jobs by country", links: remoteLinks(remote.filter((p) => p.kind === "country"), 40) },
        { title: "Remote jobs by field", links: remoteLinks(remote.filter((p) => p.kind === "role"), 40) },
        { title: "Remote jobs by skill", links: remoteLinks(remote.filter((p) => p.kind === "skill"), 60) },
        { title: "All jobs by field", links: roleLinks(roles) },
      ]}
    />
  );
}
