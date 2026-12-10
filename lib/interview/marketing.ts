// Interview questions for specialist marketing roles: paid media on Meta (Facebook and Instagram ads).
import type { InterviewRole } from "./types";

export const MARKETING: InterviewRole[] = [
  {
    slug: "meta-ads",
    title: "Meta Ads Specialist",
    field: "Marketing",
    query: "performance marketing",
    keywords: ["Meta Ads interview questions", "Facebook Ads interview questions", "media buyer interview questions", "performance marketing interview questions"],
    intro:
      "Meta Ads (Facebook and Instagram ads) interviews for freshers, media buyers and performance marketers test campaign structure, audiences, budgets, tracking with the Pixel and Conversions API, the core ad maths, creative testing, Advantage+ automation and how you handle real problems such as cheap but poor-quality leads.",
    skills: ["Paid social", "Meta Ads Manager", "Meta Pixel and Conversions API", "Advantage+", "Creative testing", "Google Analytics", "Copywriting", "Growth marketing"],
    tips: [
      "Learn the formulas by heart (CPC, CPM, CPA, CTR, CPL, CVR, ROAS, frequency, break-even ROAS) and practise them with quick numbers.",
      "Judge every campaign against the business goal, such as qualified leads or profitable sales, not one isolated metric.",
      "Never claim real campaign results for a made-up example. Say clearly when a plan or number is hypothetical.",
      "Meta renames features often, for example CBO is now Advantage+ campaign budget. Know both the old and the new names.",
    ],
    questions: [
      // Campaign fundamentals
      { kind: "Technical", q: "What is the difference between boosting a post and using Ads Manager?", a: "Boosting promotes a post that already exists, with a simple setup. Ads Manager gives far more control over the objective, conversion events, placements, budgets, testing and reporting. Use Ads Manager for any campaign that needs measurable leads or sales rather than just more visibility." },
      { kind: "Technical", q: "What are the six campaign objectives in Meta Ads?", a: "Awareness, Traffic, Engagement, Leads, App Promotion and Sales. Choose the objective from the real business outcome. An online store should normally use Sales and optimise for purchases, not Traffic just to get cheap clicks." },
      { kind: "Technical", q: "How is a Meta Ads campaign structured?", a: "Three levels. The campaign holds the objective. The ad set usually sets the conversion location, performance goal, audience, schedule and placements; the budget sits either here or at campaign level. The ad holds the creative, copy, destination and call to action. Some Advantage+ setups automate parts of this structure." },
      // Audience and delivery
      { kind: "Technical", q: "How would you find the right target audience?", a: "Start from the customer profile, geography, offer and any existing customer data. If the budget allows, test broad or Advantage+ audience delivery against a more defined audience. Do not assume that stacking more interests automatically improves results." },
      { kind: "Technical", q: "What are custom and lookalike audiences?", a: "Custom audiences come from eligible first-party sources such as website events, customer lists or engagement with your accounts. Lookalike audiences help reach new people similar to a source audience. Build sources from meaningful actions, such as paying customers, and follow consent and data-use rules." },
      { kind: "Technical", q: "What are cold, warm and hot audiences?", a: "Cold audiences have little or no relationship with the brand. Warm audiences have engaged with it or visited the site. Hot audiences have shown stronger intent, such as adding a product to the cart. Match the message to each stage and retarget where it makes sense, but do not split a small budget into too many campaigns." },
      // Budget and placements
      { kind: "Technical", q: "How do ABO and CBO differ?", a: "ABO (ad set budget optimisation) is the industry shorthand for setting the budget on each ad set. CBO, now called Advantage+ campaign budget, spreads one campaign budget across the eligible ad sets. ABO helps control spend in tests; a campaign budget can move money more dynamically. Neither is automatically better for every account." },
      { kind: "Technical", q: "How do you choose ad placements?", a: "Usually start with Advantage+ placements, which let Meta deliver across all eligible inventory. Prepare assets for Feed, Stories and Reels, then look at real business results by placement. Restrict placements only when evidence, creative fit or brand rules justify it." },
      { kind: "Scenario", q: "What would you do with a limited budget?", a: "Pick one clear objective, keep the structure simple and test a few genuinely different creatives. Avoid spreading spend across many ad sets or making frequent edits. The budget must be realistic for the expected cost per result and the amount of data needed to learn anything." },
      // Measurement and tracking
      { kind: "Technical", q: "Which metrics would you track in a campaign?", a: "It depends on the goal. Awareness: reach, frequency and CPM. Traffic: link CTR, link CPC and landing page views. Leads: CPL, qualified lead rate and cost per qualified lead. Sales: CPA, purchase value and ROAS. Judge performance against the business goal, not one metric on its own." },
      { kind: "Technical", q: "What is the Meta Pixel and why does it matter?", a: "The Pixel is browser-side code that sends eligible website events to Meta. It helps measure conversions, optimise delivery and build audiences. Set up the events that matter, such as ViewContent, Lead or Purchase, check them in Events Manager and make sure the setup respects the consent rules that apply." },
      { kind: "Technical", q: "What is the Conversions API (CAPI)?", a: "CAPI sends eligible events to Meta from a server or an integration, including website or CRM events. It works alongside the Pixel and does not remove any privacy obligations. When both send the same event, matching event names and event IDs let Meta remove duplicates so conversions are not counted twice. Always check event quality and deduplication." },
      // Metrics and business economics
      { kind: "Technical", q: "What is the difference between CPC, CPM and CPA?", a: "CPC = spend ÷ clicks. CPM = spend ÷ impressions × 1,000. CPA = spend ÷ completed actions. These are reporting metrics, not a promise that Meta charges only for those actions: the bid strategy and the billing event are separate settings." },
      { kind: "Technical", q: "How do you calculate CTR, CPL, CVR and ROAS?", a: "Link CTR = link clicks ÷ impressions × 100. CPL = spend ÷ leads. Conversion rate (CVR) = conversions ÷ relevant visits or clicks × 100, and say which denominator you use. ROAS = attributed revenue ÷ ad spend. Frequency = impressions ÷ reach. A 4× ROAS measures revenue efficiency, not profit." },
      { kind: "Technical", q: "What is break-even ROAS?", a: "It is the revenue-to-ad-spend ratio at which the contribution left after advertising is zero, under your cost assumptions. If the contribution margin before ads is 40%, break-even ROAS is 1 ÷ 0.40 = 2.5×. Include product, payment, fulfilment and other variable costs when you estimate that margin." },
      // Creative and testing
      { kind: "Technical", q: "What makes a successful Meta ad?", a: "It communicates a relevant offer clearly, catches attention in the first moments, gives a reason to believe and makes the next step obvious. Build mobile-friendly assets that suit each placement, and make sure the landing page delivers what the ad promises." },
      { kind: "Technical", q: "How would you write effective ad copy?", a: "Open with a customer problem, desire or meaningful benefit. Explain the offer simply, add proof if you have it and end with a specific call to action. Avoid misleading claims, and test genuinely different message angles instead of only rewriting the headline." },
      { kind: "Technical", q: "What is A/B testing and how would you run one?", a: "An A/B test compares variants under controlled conditions. To learn whether the creative matters, keep the audience, offer and other settings comparable and change only the creative. Choose the success metric in advance, use a proper experiment setup and do not declare a winner on very little data." },
      // Optimisation and scaling
      { kind: "Technical", q: "What is the learning phase?", a: "After a new ad set is launched or significantly edited, Meta explores how best to deliver it, and results can swing during this period. Avoid unnecessary changes, and investigate if the ad set shows Learning limited: consolidating ad sets, choosing a more suitable event or setting a realistic budget may help. Do not keep a broken campaign running just to exit learning." },
      { kind: "Scenario", q: "What would you do if a campaign is not performing well?", a: "First check that tracking and delivery work, then find the bottleneck. Expensive impressions can point to auction or audience issues; a poor CTR to the creative or offer; clicks without conversions to the landing page, intent or tracking. Change the most likely cause and measure the result." },
      { kind: "Scenario", q: "How would you scale a winning campaign?", a: "Confirm the results are stable and commercially viable, then raise the budget in measured steps while watching marginal CPA or ROAS and lead quality. Also test new creative concepts and relevant new markets. There is no universal safe percentage increase, and big changes can affect learning." },
      // Practical scenarios
      { kind: "Scenario", q: "How would you generate leads for a local business?", a: "Agree with the client what a qualified lead is, review the offer and choose the Leads objective. Test relevant creative angles within the service area, using instant forms or a website as fits. Connect leads to a CRM, check how fast the business responds and optimise using qualified lead or sales outcomes." },
      { kind: "Scenario", q: "Your ads get clicks but no conversions. What do you check?", a: "Check the conversion event, mobile page speed, landing page views, whether the offer matches the ad, checkout or form errors and the intent of the traffic. If tracking works, follow the conversion path step by step to find where people leave, then test a fix rather than immediately spending more." },
      { kind: "Scenario", q: "CPL is low but lead quality is poor. What do you do?", a: "Work out the real cost. Say ₹10,000 brings 200 leads at ₹50 each, but only 10 qualify: the cost per qualified lead is ₹1,000. Review lead sources, qualifying questions, ad messages and sales follow-up, test higher-intent forms or a website, and send qualified-lead feedback to Meta where that is supported." },
      // Platform changes and policies
      { kind: "Technical", q: "What is Meta Advantage+?", a: "Advantage+ is a family of automation tools that can help with audience, placement, budget and creative decisions. Advantage+ setups exist for objectives such as Sales, Leads and App Promotion. Set clear goals, supply varied assets and reliable conversion signals, and keep reviewing results and controls." },
      { kind: "Technical", q: "What is Andromeda, and why does it matter?", a: "Andromeda is Meta's personalised ad retrieval engine, not a campaign setting: it picks the relevant ad candidates for each person before they are ranked. Meta's engineering team first described it in December 2024. The practical takeaway is to test distinct creative concepts and send reliable signals, rather than relying only on narrow targeting." },
      { kind: "Technical", q: "Which advertising policies should you know?", a: "Prohibited and restricted products, misleading claims, personal attributes, landing page rules and special ad categories where they apply. The old 20% text rule should not be treated as an automatic rejection rule. Review the current standards for your market and resolve rejections through the proper review process." },
      // Reporting and judgement
      { kind: "Technical", q: "What happened to the old relevance score?", a: "Meta replaced the single relevance score with three ad relevance diagnostics: quality ranking, engagement rate ranking and conversion rate ranking. Use them together as diagnostic clues, not as the main success metric. A low ranking may prompt a creative or landing page test, but a profitable ad does not need changing just for a ranking." },
      { kind: "Technical", q: "What are Advantage+ catalog ads?", a: "Previously called dynamic ads, catalog ads use product information to personalise what people see. They suit businesses with many products, for both prospecting and retargeting. Before launch, check the catalog, product IDs, event matching, stock availability and landing page quality." },
      { kind: "Background", q: "How do you report results and keep up to date with Meta Ads?", a: "Report spend, KPIs tied to the business goal, trends, what changed and the next test. Explain the attribution window and compare Meta's numbers with CRM or analytics data rather than expecting the totals to match. To stay current, follow the Meta Business Help Center, Meta Blueprint and official product announcements, then try changes in practice." },
    ],
    practice: [
      {
        title: "Practice exercise",
        body: "A local business gives you ₹50,000 for one month. Explain the objective, offer, tracking, creative tests, budget, lead qualification and how you will decide whether the campaign is working. State your assumptions before you present the plan.",
      },
      {
        title: "What to check before launch",
        body: "Ad account access, billing, destination URL, consent, event tracking, creative approvals, targeting controls and the reporting setup.",
      },
    ],
    resources: [
      { name: "Meta Business Help Center", href: "https://www.facebook.com/business/help" },
      { name: "Meta Blueprint (free courses)", href: "https://www.facebook.com/business/learn" },
      { name: "Conversions API documentation", href: "https://developers.facebook.com/docs/marketing-api/conversions-api" },
      { name: "Meta Advertising Standards", href: "https://transparency.meta.com/policies/ad-standards/" },
      { name: "Andromeda engineering post (Dec 2024)", href: "https://engineering.fb.com/2024/12/02/production-engineering/meta-andromeda-advantage-automation-next-gen-personalized-ads-retrieval-engine/" },
    ],
    note: "Reviewed December 2026. Features and settings can differ by account, objective and region. The numbers in the examples are illustrations, not benchmarks.",
  },
];
