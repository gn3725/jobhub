import { test } from "node:test";
import assert from "node:assert/strict";
import { guideIndex } from "./guideIndex";
import { INTERVIEW_ROLES } from "./interview";
import { goodHits, ROLE_ALIASES, searchGuides, searchWords } from "./interview/search";

const top = (q: string) => goodHits(searchGuides(guideIndex(), q))[0]?.doc.href;

test("filler words are ignored", () => {
  assert.deepEqual(searchWords("Python developer interview questions and answers for freshers"), ["python", "developer"]);
});

test("common searches land on the right guide or skill", () => {
  const cases: [string, string][] = [
    ["google ads interview questions", "/interview-questions/google-ads"],
    ["ppc", "/interview-questions/google-ads"],
    ["customer support", "/interview-questions/customer-service-representative"],
    ["customer supportive questions", "/interview-questions/customer-service-representative"],
    ["python developer", "/interview-questions/python-developer"],
    ["pyton developer", "/interview-questions/python-developer"],
    ["telecaller", "/interview-questions/telesales-executive"],
    ["bde", "/interview-questions/business-development-executive"],
    ["help desk", "/interview-questions/it-support-engineer"],
    ["social media manager", "/interview-questions/social-media-manager"],
    ["staff nurse", "/interview-questions/nurse"],
    ["software tester", "/interview-questions/qa-engineer"],
    ["Data analyst", "/interview-questions/data-analyst"],
    ["react js interview questions", "/interview-questions/react-developer"],
    ["c# developer", "/interview-questions/dotnet-developer"],
    ["asp.net", "/interview-questions/dotnet-developer"],
    ["sap fico", "/interview-questions/sap-consultant"],
    ["medical coding", "/interview-questions/medical-coder"],
    ["pharmacy", "/interview-questions/pharmacist"],
    ["bank relationship manager", "/interview-questions/relationship-manager"],
    ["retail store manager", "/interview-questions/store-manager"],
    ["electrical engineer", "/interview-questions/electrical-engineer"],
  ];
  for (const [q, href] of cases) assert.equal(top(q), href, q);
});

test("a skill search shows the skill page and the guide that tests it", () => {
  const hrefs = goodHits(searchGuides(guideIndex(), "kubernetes")).map((h) => h.doc.href);
  assert.ok(hrefs.includes("/skills/kubernetes") && hrefs.includes("/interview-questions/devops-engineer"), hrefs.join());
  assert.equal(top("seo"), "/interview-questions/seo-specialist");
});

test("a role with no guide still gets close suggestions but no false match", () => {
  const hits = searchGuides(guideIndex(), "pilot");
  assert.equal(goodHits(hits).length, 0);
  const near = searchGuides(guideIndex(), "marketing manager");
  assert.ok(near.length > 0);
});

test("aliases only name guides that exist (or are on the way)", () => {
  const slugs = new Set(INTERVIEW_ROLES.map((r) => r.slug));
  for (const s of Object.keys(ROLE_ALIASES)) assert.ok(slugs.has(s) || s === "meta-ads", s);
  for (const r of INTERVIEW_ROLES) assert.ok(ROLE_ALIASES[r.slug], `add search aliases for ${r.slug}`);
});
