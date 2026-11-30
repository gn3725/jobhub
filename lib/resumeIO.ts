// Browser-only helpers: read text out of uploaded resumes, and turn a rendered design into a PDF.
// Heavy libraries are imported on demand so the page stays light.

export async function pdfText(buf: ArrayBuffer): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js";
  const doc = await pdfjs.getDocument({ data: buf }).promise;
  const out: string[] = [];
  for (let p = 1; p <= Math.min(doc.numPages, 6); p++) {
    const tc = await (await doc.getPage(p)).getTextContent();
    const rows: { y: number; parts: { x: number; s: string }[] }[] = [];
    for (const it of tc.items) {
      if (!("str" in it) || !it.str.trim()) continue;
      const y = it.transform[5], x = it.transform[4];
      let r = rows.find((r) => Math.abs(r.y - y) < 3);
      if (!r) rows.push((r = { y, parts: [] }));
      r.parts.push({ x, s: it.str });
    }
    rows.sort((a, b) => b.y - a.y);
    let prev: number | null = null;
    for (const r of rows) {
      if (prev !== null && prev - r.y > 22) out.push("");
      out.push(r.parts.sort((a, b) => a.x - b.x).map((p) => p.s).join(" ").replace(/\s{2,}/g, " ").trim());
      prev = r.y;
    }
    out.push("");
  }
  return out.join("\n");
}

export async function docxText(buf: ArrayBuffer): Promise<string> {
  const mammoth = await import("mammoth/mammoth.browser");
  const r = await mammoth.extractRawText({ arrayBuffer: buf });
  return r.value;
}

/** Render the 794×1123 design off-screen and save it as an A4 PDF. */
export async function downloadPDF(html: string, filename: string): Promise<void> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);
  try {
    await document.fonts.ready;
  } catch {}
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-10000px;top:0;width:794px;height:1123px";
  host.innerHTML = html;
  document.body.appendChild(host);
  try {
    const canvas = await html2canvas(host.firstElementChild as HTMLElement, { scale: 2, backgroundColor: "#ffffff", useCORS: true, logging: false });
    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0, 210, 297);
    pdf.save(filename);
  } finally {
    host.remove();
  }
}
