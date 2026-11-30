"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ACCENTS, SAMPLE, TEMPLATES, parse, renderCV, type TemplateId } from "@/lib/resume";

const KEY = "jh-cv";

export default function ResumeBuilder() {
  const [text, setText] = useState(SAMPLE);
  const [tpl, setTpl] = useState<TemplateId>("mono");
  const [acc, setAcc] = useState(ACCENTS[0]);
  const [dropMsg, setDropMsg] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dlMsg, setDlMsg] = useState("A4, ready to attach to applications.");
  const [scale, setScale] = useState(0.6);
  const paper = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);

  // Keep the draft in this browser only.
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || "null");
      if (s?.text) setText(s.text);
      if (s?.tpl) setTpl(s.tpl);
      if (s?.acc) setAcc(s.acc);
    } catch {}
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ text, tpl, acc }));
    } catch {}
  }, [text, tpl, acc]);

  useEffect(() => {
    const el = paper.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / 794));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const cv = useMemo(() => parse(text), [text]);
  const html = useMemo(() => renderCV(cv, tpl, acc), [cv, tpl, acc]);

  function applyText(t: string) {
    t = t.replace(/\n{3,}/g, "\n\n").trim();
    if (!t) return setDropMsg("We could not find any text in that file. If it is a scanned image, paste the text below instead.");
    setText(t);
    setDropMsg("Imported. Check the text below and fix anything we misread, then pick a design.");
  }

  async function read(f?: File) {
    if (!f) return;
    const n = f.name.toLowerCase();
    setDropMsg(`Reading ${f.name}…`);
    try {
      if (n.endsWith(".pdf")) applyText(await (await import("@/lib/resumeIO")).pdfText(await f.arrayBuffer()));
      else if (n.endsWith(".docx")) applyText(await (await import("@/lib/resumeIO")).docxText(await f.arrayBuffer()));
      else if (n.endsWith(".doc")) setDropMsg("Old .doc files are not supported. Save it as .docx or PDF and try again.");
      else if (/\.(txt|md)$/.test(n) || f.type.startsWith("text/")) applyText(await f.text());
      else setDropMsg("Please use a PDF, .docx, .txt or .md file.");
    } catch {
      setDropMsg("Sorry, we could not read that file. Try another format, or paste the text below.");
    }
  }

  async function download() {
    setBusy(true);
    setDlMsg("Building your PDF…");
    try {
      const name = (cv.name || "resume").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-") + "-resume.pdf";
      await (await import("@/lib/resumeIO")).downloadPDF(html, name);
      setDlMsg(`Saved ${name}`);
    } catch {
      setDlMsg("Could not create the PDF. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rb">
      <div className="panel">
        <div
          className={`drop${over ? " over" : ""}`}
          tabIndex={0}
          role="button"
          onClick={() => file.current?.click()}
          onKeyDown={(e) => e.key === "Enter" && file.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); read(e.dataTransfer.files[0]); }}
        >
          {dropMsg ?? <>Drop your resume here (PDF, Word or text), or <u>choose a file</u></>}
        </div>
        <input ref={file} type="file" id="file" hidden accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" onChange={(e) => read(e.target.files?.[0])} />
        <label htmlFor="cvtext">Your content</label>
        <textarea id="cvtext" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} />
        <p className="note" style={{ margin: 0 }}>
          Format: name, headline, contact line, then sections such as EXPERIENCE. Use &quot;Role | Company | Dates&quot; for jobs and &quot;- &quot; for bullets.
        </p>
        <label>Design</label>
        <div className="tpls">
          {TEMPLATES.map(([id, name, desc]) => (
            <button key={id} className={`tpl${tpl === id ? " on" : ""}`} data-t={id} onClick={() => setTpl(id)}>
              <b>{name}</b>
              <span>{desc}</span>
            </button>
          ))}
        </div>
        <label>Accent colour</label>
        <div className="sw">
          {ACCENTS.map((c) => (
            <button key={c} aria-label={`Accent ${c}`} className={acc === c ? "on" : ""} style={{ background: c }} onClick={() => setAcc(c)} />
          ))}
        </div>
        <button className="btn ghost" onClick={() => { setText(SAMPLE); setDropMsg(null); }}>Reset to example</button>
      </div>
      <div className="stage">
        <div className="paper" ref={paper} style={{ height: 1123 * scale }}>
          {/* renderCV escapes every value from the user's text */}
          <div style={{ transform: `scale(${scale})`, transformOrigin: "0 0", position: "absolute", top: 0, left: 0 }} dangerouslySetInnerHTML={{ __html: html }} />
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginTop: 14 }}>
          <button className="btn" id="dl" onClick={download} disabled={busy}>Download PDF</button>
          <span className="hint" style={{ margin: 0 }}>{dlMsg}</span>
        </div>
      </div>
    </div>
  );
}
