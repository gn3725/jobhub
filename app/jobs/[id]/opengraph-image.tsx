import { ogCard, OG_SIZE } from "@/lib/og";
import { getJob } from "@/lib/store";
import { where } from "@/lib/format";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Job opening";
export const revalidate = 86400;

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const job = await getJob((await params).id);
  if (!job) return ogCard({ eyebrow: "Job opening", title: "Opening not found" });
  return ogCard({
    eyebrow: job.expiredAt ? "Closed" : job.mode,
    title: job.title,
    sub: `${job.company} · ${where(job)}`,
    chips: [job.pay ?? "", job.type, ...job.skills.slice(0, 3)].filter(Boolean),
  });
}
