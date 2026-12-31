import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_SKILLS } from "./skills";
import { GUIDED_SKILLS, HARD_SKILLS, TOOLED_SKILLS, hardQuestions, skillGuide, skillTools } from "./skillguides";

test("every tracked skill has a complete guide, and no guide is for an unknown skill", () => {
  assert.deepEqual(ALL_SKILLS.filter((s) => !skillGuide(s)), []);
  assert.deepEqual(GUIDED_SKILLS.filter((s) => !ALL_SKILLS.includes(s)), []);
  assert.equal(skillGuide("constructor"), undefined);
  for (const s of ALL_SKILLS) {
    const g = skillGuide(s)!;
    assert.ok(g.what.length > 120, `${s}: what`);
    assert.equal(g.uses.length, 4, `${s}: uses`);
    assert.equal(g.path.length, 5, `${s}: path`);
    assert.ok(g.project.length > 40, `${s}: project`);
    assert.ok(g.qa.length >= 5, `${s}: qa`);
    for (const [q, a] of g.qa) assert.ok(q.length > 10 && a.length > 50, `${s}: ${q}`);
  }
});

test("no question or answer is repeated across skill pages", () => {
  const qs = ALL_SKILLS.flatMap((s) => [...skillGuide(s)!.qa, ...hardQuestions(s)]);
  assert.equal(new Set(qs.map((x) => x[1])).size, qs.length);
  assert.equal(new Set(qs.map((x) => x[0])).size, qs.length);
});

test("every tracked skill lists its tools and has harder questions", () => {
  for (const known of [HARD_SKILLS, TOOLED_SKILLS]) assert.deepEqual(known.filter((s) => !ALL_SKILLS.includes(s)), []);
  for (const s of ALL_SKILLS) {
    const tools = skillTools(s);
    assert.equal(tools.length, 8, `${s}: tools`);
    assert.equal(new Set(tools.map((t) => t[0])).size, 8, `${s}: a tool is listed twice`);
    const hard = hardQuestions(s);
    assert.equal(hard.length, 5, `${s}: hard questions`);
    for (const [q, a] of hard) assert.ok(/[?.]$/.test(q) && a.length >= 150 && a.length <= 700, `${s}: ${q}`);
  }
  assert.deepEqual(skillTools("constructor"), []);
});
