import Link from "next/link";
import type { LiteJob } from "@/lib/lite";
import { ago, brandColor, where } from "@/lib/format";

export default function JobCard({ job }: { job: LiteJob }) {
  return (
    <Link className={`card${job.expiredAt ? " closed" : ""}`} href={`/jobs/${job.id}`}>
      <div className="co">
        <span className="mark" style={{ background: brandColor(job.company) }}>{job.company[0]}</span>
        <span>
          {job.company}
          <br />
          {where(job)}
        </span>
      </div>
      <h3>{job.title}</h3>
      <div className="tags">
        {job.expiredAt && <span className="tag expired">Closed {ago(job.expiredAt).toLowerCase()}</span>}
        <span className={`tag m-${job.mode}`}>{job.mode}</span>
        <span className="tag">{job.role}</span>
        <span className="tag">{job.type}</span>
      </div>
      <div className="meta">
        <span>{job.pay || "Pay not listed"}</span>
        <span>
          {ago(job.postedAt)} · via {job.source}
        </span>
      </div>
    </Link>
  );
}
