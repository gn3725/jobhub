import Link from "next/link";
import type { LiteJob } from "@/lib/lite";
import { ago, brandColor, where } from "@/lib/format";
import { shareText } from "@/lib/share";
import ShareButtons from "./ShareButtons";

// The title link stretches over the whole card (see .card-link in ocean.css), so the card stays one big click target
// while the share buttons sit above it as their own links (links can't be nested inside a link).
export default function JobCard({ job }: { job: LiteJob }) {
  const path = `/jobs/${job.id}`;
  return (
    <div className={`card${job.expiredAt ? " closed" : ""}`}>
      <div className="co">
        <span className="mark" style={{ background: brandColor(job.company) }}>{job.company[0]}</span>
        <span>
          {job.company}
          <br />
          {where(job)}
        </span>
      </div>
      <h3>
        <Link className="card-link" href={path}>{job.title}</Link>
      </h3>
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
      {!job.expiredAt && (
        <ShareButtons compact className="card-share" path={path} text={shareText({ title: job.title, company: job.company, mode: job.mode, place: where(job) })} />
      )}
    </div>
  );
}
