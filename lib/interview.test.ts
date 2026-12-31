import { test } from "node:test";
import assert from "node:assert/strict";
import { COMMON_QUESTIONS, COUNTRY_GUIDES, HARD_BY_ROLE, INTERVIEW_COUNTRIES_PATH, INTERVIEW_GROUPS, INTERVIEW_ROLES, interviewPath, interviewRole, questionsByKind, relatedRoles, skillLinks } from "./interview";
import { pagesSitemap } from "./sitemap";

test("every interview role has a unique, URL-safe slug and resolves by it", () => {
  const slugs = INTERVIEW_ROLES.map((r) => r.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const r of INTERVIEW_ROLES) {
    assert.match(r.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.equal(interviewRole(r.slug), r);
    assert.equal(interviewPath(r), `/interview-questions/${r.slug}`);
  }
  assert.equal(interviewRole("nope"), undefined);
});

test("each role has enough real content to be worth a page", () => {
  for (const r of INTERVIEW_ROLES) {
    assert.ok(r.questions.length >= 12, `${r.slug}: ${r.questions.length} questions`);
    assert.ok(r.tips.length >= 3 && r.skills.length >= 3 && r.intro.length > 80, r.slug);
    const qs = r.questions.map((x) => x.q);
    assert.equal(new Set(qs).size, qs.length, `${r.slug} repeats a question`);
    for (const x of r.questions) {
      assert.ok(x.q.endsWith("?") || x.q.endsWith("."), `${r.slug}: "${x.q}" should end with ? or .`);
      assert.ok(x.a.length >= 120 && x.a.length <= 700, `${r.slug}: answer to "${x.q}" is ${x.a.length} chars`);
    }
    assert.ok(questionsByKind(r).some((g) => g.kind === "Technical"), r.slug);
  }
  assert.ok(COMMON_QUESTIONS.length >= 12);
  assert.ok(INTERVIEW_ROLES.length >= 30);
});

test("every role has ten harder questions, and none is written for an unknown role", () => {
  assert.deepEqual(Object.keys(HARD_BY_ROLE).filter((s) => !interviewRole(s)), []);
  for (const r of INTERVIEW_ROLES) assert.equal(r.questions.filter((x) => x.hard).length, 10, r.slug);
});

test("groups cover every role once, and related guides never include the role itself", () => {
  const grouped = INTERVIEW_GROUPS.flatMap((g) => g.roles);
  assert.equal(grouped.length, INTERVIEW_ROLES.length);
  for (const r of INTERVIEW_ROLES) {
    const rel = relatedRoles(r);
    assert.equal(rel.length, 6);
    assert.ok(!rel.includes(r));
  }
});

test("skills tracked on /skills get a link, others are plain text", () => {
  const se = interviewRole("software-engineer")!;
  const py = skillLinks(se).find((s) => s.name === "Python");
  assert.equal(py?.href, "/skills/python");
});

test("sitemap lists the index and every role page", async () => {
  const xml = await pagesSitemap();
  assert.ok(xml.includes("/interview-questions</loc>"));
  for (const r of INTERVIEW_ROLES) assert.ok(xml.includes(`/interview-questions/${r.slug}</loc>`), r.slug);
});

test("country guides have unique anchors and real local questions", () => {
  const slugs = COUNTRY_GUIDES.map((c) => c.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const c of COUNTRY_GUIDES) {
    assert.ok(c.process.length > 150 && c.tips.length >= 3 && c.questions.length >= 4, c.slug);
    for (const x of c.questions) assert.ok(x.a.length >= 120 && x.a.length <= 700, `${c.slug}: ${x.q}`);
  }
});

test("sitemap lists the country guide", async () => {
  assert.ok((await pagesSitemap()).includes(`${INTERVIEW_COUNTRIES_PATH}</loc>`));
});
