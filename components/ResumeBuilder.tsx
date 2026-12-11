"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ACCENTS, SAMPLE, TEMPLATES, parse, renderCV, tips, toText, type CV, type TemplateId } from "@/lib/resume";
import { codeSeed, describe, look, randomSeed, renderRemix, seedCode } from "@/lib/remix";
import ResumeFields from "@/components/ResumeFields";
import { THEMES, isTheme, renderTheme } from "@/lib/themes";

const CLASSICS = TEMPLATES.filter(([id]) => id !== "remix");
const ALL_IDS: string[] = [...TEMPLATES.map(([id]) => id), ...THEMES.map((t) => t.id)];

const KEY = "jh-cv";
const W = 794, H = 1123;
// Shrink steps tried to fit a resume on one page before spilling onto a second.
const FIT = [1, 0.96, 0.92, 0.88, 0.84, 0.8];

const BLOCKS = "h4, .ent, .row, li, p, .eh, .pill, .rxk span";
/**
 * For resumes longer than one page: push any heading, job or line that would be cut by a page
 * edge down to the top of the next page. Works on the live off-screen copy, at 794px wide.
 */
function paginate(el: HTMLElement) {
  for (let n = 1; n < 4; n++) {
    const b = H * n;
    if (el.offsetHeight <= b) break;
    const top0 = el.getBoundingClientRect().top;
    const box = (x: Element) => { const r = x.getBoundingClientRect(); return { t: r.top - top0, b: r.bottom - top0, h: r.height }; };
    const all = Array.from(el.querySelectorAll<HTMLElement>(BLOCKS));
    // a heading sitting just above the edge goes over with its content
    let target = all.find((x) => { const r = box(x); return x.tagName === "H4" && r.h < 80 && r.t < b && r.b > b - 70; });
    if (!target) {
      let best: { x: HTMLElement; t: number } | null = null;
      for (const x of all) {
        const r = box(x);
        if (r.t < b - 1 && r.b > b + 1 && r.h < H / 3 && (!best || r.t < best.t)) best = { x, t: r.t };
      }
      target = best?.x;
    }
    if (!target) continue;
    const push = b - box(target).t + 40;
    target.style.marginTop = `${parseFloat(getComputedStyle(target).marginTop) + push}px`;
  }
}

/** `start`: design to open with (e.g. "ats" on the ATS guide page); otherwise the last one used, or one of a kind. */
export default function ResumeBuilder({ start }: { start?: string } = {}) {
  const [text, setText] = useState(SAMPLE);
  // While someone types in the fields view we keep their raw values here, so a cleared
  // box stays empty instead of snapping back. The preview always reads the text.
  const [draft, setDraft] = useState<CV | null>(null);
  const [view, setView] = useState<"fields" | "text">("fields");
  const [tpl, setTpl] = useState<TemplateId>("remix");
  const [acc, setAcc] = useState<string | null>(null);
  const [seed, setSeed] = useState(4242);
  const [code, setCode] = useState("");
  const [dropMsg, setDropMsg] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dlMsg, setDlMsg] = useState("");
  const [scale, setScale] = useState(0.6);
  const [fit, setFit] = useState({ k: 1, pages: 1, html: "" });
  const [mounted, setMounted] = useState(false);
  const paper = useRef<HTMLDivElement>(null);
  const measure = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);

  // Keep the draft in this browser only.
  useEffect(() => {
    setMounted(true);
    let s: { text?: string; tpl?: TemplateId; acc?: string | null; seed?: number } | null = null;
    try {
      s = JSON.parse(localStorage.getItem(KEY) || "null");
    } catch {}
    if (s?.text) setText(s.text);
    if (start && ALL_IDS.includes(start)) setTpl(start as TemplateId);
    else if (s?.tpl && ALL_IDS.includes(s.tpl)) setTpl(s.tpl);
    if (s && "acc" in s) setAcc(s.acc ?? null);
    setSeed(typeof s?.seed === "number" ? s.seed : randomSeed());
  }, []);
  useEffect(() => {
    if (!mounted) return;
    try {
      localStorage.setItem(KEY, JSON.stringify({ text, tpl, acc, seed }));
    } catch {}
  }, [text, tpl, acc, seed, mounted]);

  useEffect(() => {
    const el = paper.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / W));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const cv = useMemo(() => parse(text), [text]);
  const html = useMemo(
    () => (tpl === "remix" ? renderRemix(cv, seed, acc) : isTheme(tpl) ? renderTheme(cv, tpl, acc) : renderCV(cv, tpl, acc || ACCENTS[0])),
    [cv, tpl, acc, seed],
  );
  const advice = useMemo(() => tips(cv), [cv]);
  const L = useMemo(() => look(seed), [seed]);

  // Measure the design off-screen: shrink a little to fit one page, else use more pages.
  useLayoutEffect(() => {
    const host = measure.current;
    if (!host) return;
    let cancelled = false;
    const run = () => {
      if (cancelled) return;
      host.innerHTML = html;
      const el = host.firstElementChild as HTMLElement | null;
      if (!el) return;
      host.style.setProperty("--cvh", "auto");
      let best = { k: 1, pages: 1 }, found = false;
      let firstH = 0;
      for (const k of FIT) {
        host.style.setProperty("--cvw", `${W / k}px`);
        const h = el.offsetHeight;
        if (k === 1) firstH = h;
        if (h <= H / k + 1) { best = { k, pages: 1 }; found = true; break; }
      }
      let out = html;
      if (!found) {
        host.style.setProperty("--cvw", `${W}px`);
        paginate(el);
        out = host.innerHTML;
        best = { k: 1, pages: Math.min(4, Math.ceil((el.offsetHeight - 1) / H)) };
      }
      setFit((f) => (f.k === best.k && f.pages === best.pages && f.html === out ? f : { ...best, html: out }));
    };
    run();
    document.fonts?.ready.then(run).catch(() => {});
    document.fonts?.addEventListener?.("loadingdone", run);
    return () => {
      cancelled = true;
      document.fonts?.removeEventListener?.("loadingdone", run);
    };
  }, [html]);

  const page = fit.html || html;
  const sizeVars = { "--cvw": `${W / fit.k}px`, "--cvh": `${(H * fit.pages) / fit.k}px` } as React.CSSProperties;

  function editFields(next: CV) {
    setDraft(next);
    setText(toText(next));
  }
  function editText(t: string) {
    setText(t);
    setDraft(null);
  }

  function applyText(t: string) {
    t = t.replace(/\n{3,}/g, "\n\n").trim();
    if (!t) return setDropMsg("We could not find any text in that file. If it is a scanned image, paste the text instead.");
    editText(t);
    setView("fields");
    setDropMsg("Imported. Check the fields below and fix anything we misread, then pick a design.");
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
      setDropMsg("Sorry, we could not read that file. Try another format, or paste the text instead.");
    }
  }

  const fileName = () => (cv.name || "resume").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-") + "-resume.pdf";

  async function download() {
    setBusy(true);
    setDlMsg("Building your PDF…");
    try {
      const name = fileName();
      await (await import("@/lib/resumeIO")).downloadPDF(page, name, fit.k, fit.pages);
      setDlMsg(`Saved ${name}`);
    } catch {
      setDlMsg("Could not create the PDF. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function printText() {
    const old = document.title;
    document.title = fileName().replace(/\.pdf$/, "");
    window.print();
    document.title = old;
  }

  function shuffle() {
    setSeed(randomSeed());
    setAcc(null);
  }
  function applyCode() {
    const s = codeSeed(code);
    if (s === null) return setDlMsg("That design code is not valid. Codes are 5 letters or numbers.");
    setSeed(s);
    setAcc(null);
    setTpl("remix");
    setCode("");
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

        <div className="rb-tabs" role="tablist">
          <button role="tab" aria-selected={view === "fields"} className={view === "fields" ? "on" : ""} onClick={() => setView("fields")}>Edit fields</button>
          <button role="tab" aria-selected={view === "text"} className={view === "text" ? "on" : ""} onClick={() => setView("text")}>Plain text</button>
        </div>
        {view === "fields" ? (
          <ResumeFields cv={draft ?? cv} onChange={editFields} />
        ) : (
          <>
            <textarea id="cvtext" aria-label="Your resume as text" spellCheck={false} value={text} onChange={(e) => editText(e.target.value)} />
            <p className="note" style={{ margin: 0 }}>
              Format: name, headline, contact line, then sections such as EXPERIENCE. Use &quot;Role | Company | Dates&quot; for jobs and &quot;- &quot; for bullets.
            </p>
          </>
        )}

        <label>Design</label>
        <div className="tpls">
          <div className="tpl-group">Made for you</div>
          <button className={`tpl${tpl === "remix" ? " on" : ""}`} data-t="remix" onClick={() => setTpl("remix")}>
            <b>{TEMPLATES[0][1]}</b>
            <span>{TEMPLATES[0][2]}</span>
          </button>
          <div className="tpl-group">Trending now ({THEMES.length})</div>
          {THEMES.map((t) => (
            <button key={t.id} className={`tpl${tpl === t.id ? " on" : ""}`} data-t={t.id} onClick={() => setTpl(t.id)}>
              <b><i className="dot" style={{ background: t.acc }} />{t.name}</b>
              <span>{t.desc}</span>
            </button>
          ))}
          <div className="tpl-group">Classics</div>
          {CLASSICS.map(([id, name, desc]) => (
            <button key={id} className={`tpl${tpl === id ? " on" : ""}`} data-t={id} onClick={() => setTpl(id)}>
              <b>{name}</b>
              <span>{desc}</span>
            </button>
          ))}
        </div>
        {tpl === "remix" && (
          <div style={{ display: "grid", gap: 8 }}>
            <div className="remix-bar">
              <button className="btn" onClick={shuffle}>Shuffle design</button>
              <code title="Design code: type it in later to get this exact design back">#{seedCode(seed)}</code>
            </div>
            <span className="hint" style={{ margin: 0 }}>{describe(L)}. Note the code to come back to this design.</span>
            <div className="remix-bar">
              <input aria-label="Design code" placeholder="Code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === "Enter" && applyCode()} />
              <button className="btn ghost" onClick={applyCode} disabled={!code.trim()}>Use code</button>
            </div>
          </div>
        )}
        <label>Accent colour</label>
        <div className="sw">
          <button aria-label="Design's own colour" title="Design's own colour" className={`auto${acc === null ? " on" : ""}`} onClick={() => setAcc(null)} />
          {ACCENTS.map((c) => (
            <button key={c} aria-label={`Accent ${c}`} className={acc === c ? "on" : ""} style={{ background: c }} onClick={() => setAcc(c)} />
          ))}
        </div>
        <button className="btn ghost" onClick={() => { editText(SAMPLE); setDropMsg(null); }}>Reset to example</button>
      </div>

      <div className="stage">
        <div className="paper" ref={paper} style={{ height: H * fit.pages * scale }}>
          {/* renderCV and renderRemix escape every value from the user's text */}
          <div style={{ ...sizeVars, transform: `scale(${scale * fit.k})`, transformOrigin: "0 0", position: "absolute", top: 0, left: 0 }} dangerouslySetInnerHTML={{ __html: page }} />
          {Array.from({ length: fit.pages - 1 }, (_, i) => (
            <div key={i} className="pbreak" style={{ top: H * (i + 1) * scale }}><span>Page {i + 2}</span></div>
          ))}
        </div>
        <div className="dl-row">
          <button className="btn" onClick={download} disabled={busy}>Download PDF</button>
          <button className="btn ghost" onClick={printText} title="Opens your browser's print window. Choose Save as PDF.">Save as text PDF</button>
        </div>
        <p className="hint">
          {dlMsg ||
            `${fit.pages > 1 ? `${fit.pages} pages. ` : fit.k < 1 ? "Text scaled slightly to fit one page. " : "Fits one A4 page. "}Download PDF keeps the exact look. Save as text PDF opens print (choose Save as PDF) and keeps the words selectable, which job portals read better.`}
        </p>
        {advice.length > 0 && (
          <div className="tips">
            <h3>Quick tips</h3>
            <ul>{advice.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
        )}
      </div>

      <div className="measure" ref={measure} aria-hidden="true" />
      {mounted && createPortal(<div id="print-root" style={{ ...sizeVars, zoom: fit.k }} dangerouslySetInnerHTML={{ __html: page }} />, document.body)}
    </div>
  );
}
