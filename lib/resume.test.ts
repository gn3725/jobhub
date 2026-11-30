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
  for (const t of ["mono", "swiss", "edit", "blue"] as const) {
    const html = renderCV(cv, t, "#ff4d2e");
    assert.ok(!html.includes("<img") && !html.includes("<script"), t);
  }
});
