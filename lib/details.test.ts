import { test } from "node:test";
import assert from "node:assert/strict";
import { extractDetails, findPay } from "./details";
import { mapGreenhouse } from "./sources/greenhouse";
import { mapLever } from "./sources/lever";
import { parsePersonio } from "./sources/ats";

const GH = `&lt;p&gt;We build payments.&lt;/p&gt;&lt;h3&gt;What you'll do&lt;/h3&gt;&lt;ul&gt;&lt;li&gt;Own the checkout API&lt;/li&gt;&lt;li&gt;Mentor engineers&lt;/li&gt;&lt;/ul&gt;
&lt;p&gt;&lt;strong&gt;Who you are&lt;/strong&gt;&lt;/p&gt;&lt;ul&gt;&lt;li&gt;5+ years with Go or Java&lt;/li&gt;&lt;/ul&gt;
&lt;h3&gt;Nice to have&lt;/h3&gt;&lt;ul&gt;&lt;li&gt;Kafka&lt;/li&gt;&lt;/ul&gt;&lt;h3&gt;Benefits&lt;/h3&gt;&lt;ul&gt;&lt;li&gt;Health insurance&lt;/li&gt;&lt;/ul&gt;
&lt;p&gt;The annual base salary range is $150,000 - $190,000 USD.&lt;/p&gt;`;

test("extractDetails reads headed lists from Greenhouse HTML", () => {
  assert.deepEqual(extractDetails(GH), [
    { kind: "Responsibilities", items: ["Own the checkout API", "Mentor engineers"] },
    { kind: "Requirements", items: ["5+ years with Go or Java"] },
    { kind: "Nice to have", items: ["Kafka"] },
    { kind: "Benefits", items: ["Health insurance"] },
  ]);
  const j = mapGreenhouse({ id: 1, title: "Backend Engineer", absolute_url: "https://x.com/1", updated_at: "2026-11-01", location: { name: "Remote" }, content: GH }, "Acme");
  assert.equal(j.details?.length, 4);
  assert.equal(j.pay, "$150,000 - $190,000 USD");
});

test("extractDetails reads plain text with colon headings and dash bullets", () => {
  const d = extractDetails("About us\nWe are small.\nResponsibilities:\n- Run campaigns\n- Report on SEO\nRequirements:\n- 3 years in marketing\nApply now!");
  assert.deepEqual(d.map((s) => [s.kind, s.items.length]), [["Responsibilities", 2], ["Requirements", 1]]);
});

test("a section written as paragraphs keeps a few sentences; nothing without headings", () => {
  const d = extractDetails("<h2>The role</h2><p>You will lead our data team and set its direction across the company.</p>");
  assert.equal(d[0].kind, "Responsibilities");
  assert.equal(extractDetails("<p>Just one paragraph about the company and nothing else.</p>").length, 0);
});

test("Lever lists and Personio sections become key points", () => {
  const l = mapLever({ id: "a", text: "Designer", hostedUrl: "https://jobs.lever.co/x/a", createdAt: 0, descriptionPlain: "Join us.", categories: {}, lists: [{ text: "What You'll Do", content: "<li>Design flows</li>" }, { text: "Requirements", content: "<li>Figma</li>" }] }, "X");
  assert.deepEqual(l.details?.map((s) => s.kind), ["Responsibilities", "Requirements"]);
  const xml = `<workzag-jobs><position><id>7</id><name>Sales Manager</name><office>Berlin</office><jobDescriptions><jobDescription><name>Deine Aufgaben</name><value><![CDATA[<ul><li>Kunden betreuen</li></ul>]]></value></jobDescription><jobDescription><name>Was wir bieten</name><value><![CDATA[<ul><li>30 Urlaubstage</li></ul>]]></value></jobDescription></jobDescriptions></position></workzag-jobs>`;
  assert.deepEqual(parsePersonio(xml, "acme")[0].details, [{ kind: "Responsibilities", items: ["Kunden betreuen"] }, { kind: "Benefits", items: ["30 Urlaubstage"] }]);
});

test("findPay spots salary ranges, not years or counts", () => {
  assert.equal(findPay("Pay: €55.000 – €70.000 per year"), "€55.000 – €70.000 per year");
  assert.equal(findPay("CTC ₹12 - 18 LPA"), "₹12 - 18 LPA");
  assert.equal(findPay("Founded 2010 - 2015, 50 to 100 people"), null);
});
