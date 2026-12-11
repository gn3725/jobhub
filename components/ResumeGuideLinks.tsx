import Link from "next/link";
import { guidePath, type ResumeGuide } from "@/lib/resumeGuides";

/** Cards linking to free resume guides, so every guide is one click from /resume and from each other. */
export default function ResumeGuideLinks({ guides }: { guides: ResumeGuide[] }) {
  return (
    <ul className="iq-roles">
      {guides.map((g) => (
        <li key={g.slug}>
          <Link href={guidePath(g)}>
            <b>{g.name}</b>
            <span>{g.h1}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
