import Link from "next/link";
import type { ReactNode } from "react";
import type { SkillGuide } from "@/lib/skillguides";
import { interviewPath, rolesForSkill } from "@/lib/interview";
import { ALL_SKILLS, skillSlug } from "@/lib/skills";

/** What the skill is and what people do with it. */
export function SkillIntro({ name, guide }: { name: string; guide: SkillGuide }) {
  return (
    <div className="panel sg" id="what-is-it">
      <h2>What is {name}?</h2>
      <p>{guide.what}</p>
      <h3>What it is used for</h3>
      <ul className="sg-uses">{guide.uses.map((u) => <li key={u}>{u}</li>)}</ul>
    </div>
  );
}

/** The products and tools people use for the skill; tools with a page of their own link to it. */
export function SkillTools({ name, tools }: { name: string; tools: [string, string][] }) {
  return (
    <div className="panel sg" id="tools">
      <h2>Popular {name} tools</h2>
      <p>The names you will see in job ads and hear in interviews. You don&apos;t need all of them; know one or two well and what the others are for.</p>
      <ul className="sg-tools">
        {tools.map(([tool, use]) => (
          <li key={tool}>
            {tool !== name && ALL_SKILLS.includes(tool) ? <Link href={`/skills/${skillSlug(tool)}`}>{tool}</Link> : <b>{tool}</b>}
            <span>{use}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A short course outline with a project to finish on. */
export function SkillPath({ name, guide, children }: { name: string; guide: SkillGuide; children?: ReactNode }) {
  return (
    <div className="panel sg" id="how-to-learn">
      <h2>How to learn {name}, step by step</h2>
      <ol className="sg-path">
        {guide.path.map(([t, d], i) => (
          <li key={t}>
            <span className="iq-n" aria-hidden="true">{i + 1}</span>
            <div><h3>{t}</h3><p>{d}</p></div>
          </li>
        ))}
      </ol>
      <p className="sg-project"><b>Practice project:</b> {guide.project}</p>
      {children}
    </div>
  );
}

export function SkillQuestions({ qa, from = 0, label = "Sample answer" }: { qa: SkillGuide["qa"]; from?: number; label?: string }) {
  return (
    <ol className="iq-list" start={from + 1}>
      {qa.map(([q, a], i) => (
        <li key={q} className="iq-item">
          <h3><span className="iq-n" aria-hidden="true">{from + i + 1}</span>{q}</h3>
          <p><b>{label}: </b>{a}</p>
        </li>
      ))}
    </ol>
  );
}

/** Links to the full interview guides for jobs that use this skill. */
export function SkillRoleGuides({ name }: { name: string }) {
  const roles = rolesForSkill(name);
  if (!roles.length) return null;
  return (
    <>
      <h3 className="sg-more">Interview guides for jobs that use {name}</h3>
      <ul className="browse-grid">
        {roles.map((r) => <li key={r.slug}><Link href={interviewPath(r)}>{r.title}<em>{r.questions.length} questions</em></Link></li>)}
      </ul>
    </>
  );
}

/** The shorter version below the openings on "<skill> jobs" pages; the skill page has the rest. */
export function SkillBrief({ name, guide }: { name: string; guide: SkillGuide }) {
  const href = `/skills/${skillSlug(name)}`;
  return (
    <div className="sg-brief">
      <SkillIntro name={name} guide={guide} />
      <h2 className="browse-h">{name} interview questions</h2>
      <SkillQuestions qa={guide.qa.slice(0, 3)} />
      <div className="browse-more">
        <Link className="btn" href={`${href}#interview-questions`}>All {name} questions and answers →</Link>
        <Link href={`${href}#how-to-learn`}>How to learn {name}, step by step</Link>
      </div>
    </div>
  );
}
