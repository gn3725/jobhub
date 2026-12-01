import { test } from "node:test";
import assert from "node:assert/strict";
import { parse, renderCV, SAMPLE } from "./resume";

test("parses the sample resume into sections and entries", () => {
  const cv = parse(SAMPLE);
  assert.equal(cv.name, "Ananya Rao");
  assert.equal(cv.head, "Product Designer");
  assert.ok(cv.contact.includes("Bengaluru"));
  const exp = cv.secs.find((s) => s.title === "EXPERIENCE")!;
  assert.equal(exp.items.length, 3);
  assert.deepEqual([exp.items[0].t, exp.items[0].o, exp.items[0].d], ["Senior Product Designer", "Finch Pay", "2022 – Present"]);
  assert.equal(exp.items[0].b.length, 3);
  assert.ok(cv.secs.find((s) => s.title === "SKILLS")!.list.includes("Figma"));
});

test("reads resumes exported from PDF or Word (title-case headings, dates without pipes)", () => {
  const cv = parse("Rahul Mehta\nData Analyst\nrahul@example.com | Pune\n\nExperience\nData Analyst at Mosaic Logistics Jan 2021 – Present\n● Built dashboards\nSkills\nSQL, Python");
  const exp = cv.secs.find((s) => s.title === "Experience")!;
  assert.deepEqual([exp.items[0].t, exp.items[0].o, exp.items[0].d], ["Data Analyst", "Mosaic Logistics", "Jan 2021 – Present"]);
  assert.deepEqual(exp.items[0].b, ["Built dashboards"]);
  assert.deepEqual(cv.secs.find((s) => s.title === "Skills")!.list, ["SQL", "Python"]);
});

test("escapes user text in every design", () => {
  const cv = parse('<img src=x onerror=alert(1)>\nHacker\nSKILLS\n<script>, b');
  for (const t of ["mono", "swiss", "edit", "blue", "ats"] as const) {
    const html = renderCV(cv, t, "#ff4d2e");
    assert.ok(!html.includes("<img") && !html.includes("<script"), t);
  }
});

test("fields view round-trips through text without losing anything", async () => {
  const { toText } = await import("./resume");
  const a = parse(SAMPLE);
  const b = parse(toText(a));
  assert.equal(b.name, a.name);
  assert.equal(b.head, a.head);
  assert.deepEqual(b.contact, a.contact);
  assert.deepEqual(b.secs.map((s) => s.title), a.secs.map((s) => s.title));
  assert.deepEqual(b.secs.map((s) => [s.items, s.text, s.list]), a.secs.map((s) => [s.items, s.text, s.list]));
  assert.equal(toText(b), toText(a));
});

test("round-trip keeps entries with missing parts and strips stray pipes", async () => {
  const { toText } = await import("./resume");
  const cv = { name: "A B", head: "", contact: ["a@b.co"], secs: [{ title: "Experience", text: [], list: [], items: [{ t: "Lead | Ops", o: "", d: "2020 – 2022", b: ["Did x", ""] }, { t: "Volunteer", o: "", d: "", b: [] }] }] };
  const back = parse(toText(cv));
  assert.equal(back.head, "", "contact line is not mistaken for a headline");
  assert.deepEqual(back.contact, ["a@b.co"]);
  assert.deepEqual(back.secs[0].items, [{ t: "Lead / Ops", o: "", d: "2020 – 2022", b: ["Did x"] }, { t: "Volunteer", o: "", d: "", b: [] }]);
});

test("tips flag weak bullets and missing pieces", async () => {
  const { tips } = await import("./resume");
  const t = tips(parse("Sam\nEXPERIENCE\nClerk | Shop | 2020 – 2021\n- Responsible for the till\n- Worked on stock\n- Helped customers"));
  assert.ok(t.some((x) => x.includes("email")));
  assert.ok(t.some((x) => x.includes("action verb")));
  assert.ok(tips(parse(SAMPLE)).length <= 1);
});

test("one-of-a-kind designs are stable per seed, varied across seeds, and escape text", async () => {
  const { renderRemix, look, seedCode, codeSeed, MAX_SEED } = await import("./remix");
  const cv = parse(SAMPLE);
  assert.equal(renderRemix(cv, 123), renderRemix(cv, 123));
  const looks = new Set(Array.from({ length: 40 }, (_, i) => JSON.stringify(look(i * 7919))));
  assert.ok(looks.size >= 38);
  assert.equal(codeSeed(seedCode(98765)), 98765);
  assert.equal(codeSeed("#zzzzz"), MAX_SEED - 1);
  assert.equal(codeSeed("!!"), null);
  const bad = parse('<img src=x onerror=alert(1)>\n</style><script>x</script>\nSKILLS\n<b>, c');
  for (let s = 0; s < 60; s++) {
    const html = renderRemix(bad, s * 104729);
    assert.ok(!html.includes("<img") && !html.includes("<script") && html.includes("&lt;b&gt;"), String(s));
  }
  assert.ok(renderRemix(cv, 5, "#123456").includes("--a:#123456"));
});

test("all trending themes render the resume and escape user text", async () => {
  const { THEMES, renderTheme } = await import("./themes");
  assert.ok(THEMES.length >= 10);
  const cv = parse(SAMPLE);
  const bad = parse('<img src=x onerror=alert(1)>\n<script>x</script>\nSKILLS\n<b>, c\nEXPERIENCE\n<i>Role</i> | Co | 2020 – 2021\n- <svg onload=1>');
  for (const t of THEMES) {
    const html = renderTheme(cv, t.id);
    assert.ok(html.includes("Ananya Rao") && html.includes("Finch Pay") && html.includes("Figma"), t.id);
    assert.ok(html.includes(`--a:${t.acc}`), t.id);
    const h2 = renderTheme(bad, t.id, '"><script>');
    assert.ok(!/<(img|script|svg|i>Role)/.test(h2), t.id);
    assert.ok(h2.includes(`--a:${t.acc}`), "invalid accent falls back to the theme colour");
  }
});
