import test from "node:test";
import assert from "node:assert/strict";
import { RESUME_GUIDES, RESUME_UPDATED, getGuide, guidePath } from "./resumeGuides";
import { TEMPLATES } from "./resume";
import { THEMES } from "./themes";

test("resume guides have unique slugs, titles and descriptions", () => {
  for (const key of ["slug", "title", "h1", "description"] as const) {
    const all = RESUME_GUIDES.map((g) => g[key]);
    assert.equal(new Set(all).size, all.length, `duplicate ${key}`);
  }
  for (const g of RESUME_GUIDES) {
    assert.match(g.slug, /^[a-z0-9-]+$/);
    assert.equal(getGuide(g.slug), g);
    assert.equal(guidePath(g), `/resume/${g.slug}`);
    assert.ok(g.description.length <= 170, `${g.slug} description too long`);
    assert.ok(g.title.length <= 70, `${g.slug} title too long`);
    assert.ok(g.sections.length >= 2 && g.faq.length >= 2, `${g.slug} needs real content`);
  }
});

test("a guide's starting design exists in the builder", () => {
  const ids: string[] = [...TEMPLATES.map(([id]) => id), ...THEMES.map((t) => t.id)];
  for (const g of RESUME_GUIDES) if (g.start) assert.ok(ids.includes(g.start), `${g.slug}: unknown design ${g.start}`);
});

test("RESUME_UPDATED is a plain date", () => {
  assert.match(RESUME_UPDATED, /^\d{4}-\d{2}-\d{2}$/);
});
