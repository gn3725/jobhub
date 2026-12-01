"use client";
import type { CV, Entry, Section } from "@/lib/resume";

const isListy = (s: Section) => s.list.length > 0 || /skill|tool|tech|language/i.test(s.title);
const blankEntry = (): Entry => ({ t: "", o: "", d: "", b: [""] });

/** Edit the parsed resume as fields. Every change hands back a whole new CV. */
export default function ResumeFields({ cv, onChange }: { cv: CV; onChange: (cv: CV) => void }) {
  const set = (patch: Partial<CV>) => onChange({ ...cv, ...patch });
  const setSec = (i: number, patch: Partial<Section>) => set({ secs: cv.secs.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const setEnt = (i: number, k: number, patch: Partial<Entry>) =>
    setSec(i, { items: cv.secs[i].items.map((e, j) => (j === k ? { ...e, ...patch } : e)) });
  const move = (i: number, d: number) => {
    const secs = [...cv.secs];
    const j = i + d;
    if (j < 0 || j >= secs.length) return;
    [secs[i], secs[j]] = [secs[j], secs[i]];
    set({ secs });
  };

  return (
    <div className="cvf">
      <label className="fl">Name<input value={cv.name} onChange={(e) => set({ name: e.target.value })} /></label>
      <label className="fl">Headline<input value={cv.head} placeholder="e.g. Senior Data Analyst" onChange={(e) => set({ head: e.target.value })} /></label>
      <label className="fl">
        Contact, separated by |
        <input
          value={cv.contact.join(" | ")}
          placeholder="email | phone | city | website"
          onChange={(e) => set({ contact: e.target.value.split(/\s*[|·]\s*/) })}
        />
      </label>

      {cv.secs.map((s, i) => (
        <div className="sec" key={i}>
          <div className="sec-top">
            <input aria-label="Section title" value={s.title} onChange={(e) => setSec(i, { title: e.target.value })} />
            <button className="mini" aria-label="Move section up" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
            <button className="mini" aria-label="Move section down" onClick={() => move(i, 1)} disabled={i === cv.secs.length - 1}>↓</button>
            <button className="mini" aria-label="Remove section" onClick={() => set({ secs: cv.secs.filter((_, j) => j !== i) })}>✕</button>
          </div>
          {s.text.length > 0 && (
            <label className="fl">
              Text
              <textarea value={s.text.join("\n")} onChange={(e) => setSec(i, { text: e.target.value.split("\n") })} />
            </label>
          )}
          {s.items.map((e, k) => (
            <div className="ent" key={k}>
              <div className="ent-row">
                <input aria-label="Role or title" placeholder="Role / degree" value={e.t} onChange={(ev) => setEnt(i, k, { t: ev.target.value })} />
                <input aria-label="Organisation" placeholder="Company / school" value={e.o} onChange={(ev) => setEnt(i, k, { o: ev.target.value })} />
              </div>
              <div className="ent-row">
                <input aria-label="Dates" placeholder="2021 – Present" value={e.d} onChange={(ev) => setEnt(i, k, { d: ev.target.value })} />
                <button className="mini" onClick={() => setSec(i, { items: s.items.filter((_, j) => j !== k) })}>Remove entry</button>
              </div>
              <textarea
                aria-label="Bullet points, one per line"
                placeholder="One achievement per line"
                value={e.b.join("\n")}
                onChange={(ev) => setEnt(i, k, { b: ev.target.value.split("\n") })}
              />
            </div>
          ))}
          {isListy(s) && (
            <label className="fl">
              Items, separated by commas
              <input value={s.list.join(", ")} onChange={(e) => setSec(i, { list: e.target.value.split(/,\s*/) })} />
            </label>
          )}
          <div className="adds">
            <button className="mini" onClick={() => setSec(i, { items: [...s.items, blankEntry()] })}>+ Entry</button>
            {s.text.length === 0 && <button className="mini" onClick={() => setSec(i, { text: [""] })}>+ Text</button>}
          </div>
        </div>
      ))}
      <div className="adds">
        <button className="mini" onClick={() => set({ secs: [...cv.secs, { title: "New section", items: [], text: [""], list: [] }] })}>+ Add section</button>
      </div>
    </div>
  );
}
