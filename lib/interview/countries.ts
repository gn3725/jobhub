// How job interviews usually run in different countries, with the local questions people are often asked.
// General guidance written by hand; every employer differs, so the page says so.

export interface CountryGuide {
  /** Anchor on /interview-questions/by-country */
  slug: string;
  name: string;
  /** How the process usually runs, in two or three sentences. */
  process: string;
  tips: string[];
  /** Questions common in that market, with how to answer. */
  questions: { q: string; a: string }[];
}

export const COUNTRY_GUIDES: CountryGuide[] = [
  {
    slug: "india",
    name: "India",
    process:
      "Many companies, especially IT services firms and banks, start with an online aptitude or coding test, then one or two technical rounds and a final HR round about salary, notice period and joining date. Campus hiring for freshers follows the same pattern in a single day. Startups and product companies often add a take-home task or system design round.",
    tips: [
      "Know your current CTC, expected CTC and notice period exactly; you will be asked in almost every HR round.",
      "Practise aptitude topics (quantitative, logical reasoning, verbal) if the company uses an online test.",
      "Keep printed copies of your resume, ID and certificates for walk-in and campus interviews.",
    ],
    questions: [
      { q: "What is your current CTC and expected CTC?", a: "State your current cost to company honestly with its parts (fixed, variable, benefits), because companies often check payslips. For expected CTC, give a researched range for the role and city, usually a reasonable hike on your current pay, and say you are open to discussing the full package." },
      { q: "What is your notice period, and can you join earlier?", a: "Give your exact contractual notice period, such as 30, 60 or 90 days. If you can negotiate an early release or buy out part of it, say so, but do not promise a date you cannot keep. Employers value honesty here because late drop-outs are common." },
      { q: "Are you willing to relocate or work in shifts?", a: "Answer truthfully. If yes, say so clearly and mention any time you need to move. If there are limits, such as family reasons, explain briefly and positively, and mention what you can do, such as hybrid work or relocating after a few months." },
      { q: "Why is there a gap in your education or career?", a: "Explain briefly and without apology: preparing for competitive exams, higher studies, family responsibilities, health or a layoff. Then show what you did in that time, such as courses, certifications, freelance work or projects, and that you are ready to work now." },
    ],
  },
  {
    slug: "united-states",
    name: "United States",
    process:
      "Usually a recruiter phone screen, then a hiring manager interview, then a loop of three to five interviews in one day (often on video). Behavioural questions are scored carefully, and tech companies add coding and system design rounds. References are often checked at the end.",
    tips: [
      "Prepare six to eight STAR stories covering leadership, conflict, failure, impact and teamwork.",
      "Do not share age, marital status or religion; US interviewers are not allowed to ask about them.",
      "Send a short thank-you email within a day; it is expected at many companies.",
    ],
    questions: [
      { q: "Tell me about a time you failed.", a: "Pick a real failure with stakes, own your part without blaming others, explain what you did to recover and, most importantly, what you changed afterwards. US interviewers score self-awareness and growth, so the lesson matters more than the failure." },
      { q: "What are your salary expectations?", a: "Research the range on salary sites and in posted pay ranges, which many US states now require in job ads. You can ask for the role's range first, then give a range based on research and say you are flexible on the total package, including equity, bonus and benefits." },
      { q: "Are you authorized to work in the United States?", a: "Answer clearly: yes, or explain your status, such as needing H-1B sponsorship or being on OPT. Employers may legally ask this but not about your nationality. Knowing your exact status and dates shows you are prepared." },
      { q: "Why should we hire you?", a: "Summarise in under a minute how your skills and results match the two or three most important needs of the role, with one proof point each, and add what you would bring beyond the job description, such as industry knowledge or a skill they lack." },
    ],
  },
  {
    slug: "united-kingdom",
    name: "United Kingdom",
    process:
      "Many employers, including the public sector and large firms, use competency-based interviews where every candidate is asked the same questions and scored against set criteria. Graduate schemes add online tests, video interviews and assessment centres with group exercises. Interviews tend to be polite and fairly formal.",
    tips: [
      "Map each competency in the job description, such as teamwork or communication, to a STAR example.",
      "Public sector roles may use 'success profiles' or a points-based scoring system; read the guidance in the job pack.",
      "Be on time, slightly understated in tone and avoid exaggeration; modest confidence goes down well.",
    ],
    questions: [
      { q: "Give an example of when you worked effectively in a team.", a: "Use STAR and make your own actions clear: say 'I' for what you did, not only 'we'. Describe the goal, your role, how you supported others or handled a disagreement, and a measurable result. Competency interviews score each part, so include all four." },
      { q: "Do you have the right to work in the UK?", a: "Answer clearly: British or Irish citizenship, settled or pre-settled status, a graduate visa, or that you need sponsorship under the Skilled Worker route. Employers must check this by law, so have your share code or documents ready." },
      { q: "What do you know about our organisation?", a: "Show research beyond the website's home page: recent news, their values, services and customers, and for public bodies their purpose and current priorities. Link one or two points to why you want to work there." },
      { q: "How would you handle a heavy workload with competing deadlines?", a: "Describe a real example: how you listed and prioritised tasks by urgency and impact, communicated early with stakeholders about realistic timings, used tools to stay organised and delivered the most important work on time." },
    ],
  },
  {
    slug: "germany",
    name: "Germany",
    process:
      "The process is structured and punctual: an application with a detailed CV, often a cover letter and certificates, then one or two interviews with HR and the department head, sometimes a case study or test task. Interviewers often go through your CV step by step and expect precise answers on qualifications and experience.",
    tips: [
      "Bring or send copies of degree and employment certificates (Arbeitszeugnisse); they carry real weight.",
      "Be exactly on time, prepared and factual; modesty is fine, vague claims are not.",
      "Know your salary expectation as a yearly gross figure (Bruttojahresgehalt) and your earliest start date.",
    ],
    questions: [
      { q: "Walk me through your CV.", a: "Go through it in order, briefly, explaining each step and why you moved on. Highlight the experience most relevant to this job with facts and results. Be ready to explain any gaps precisely, since German interviewers often check details." },
      { q: "What is your salary expectation?", a: "Give a specific gross annual figure or a narrow range, based on research for the role, city and experience. German employers expect a number in the application or interview and appreciate a realistic, well-reasoned answer." },
      { q: "How good is your German?", a: "Be honest about your level using the European framework, such as B1 or C1, and what you are doing to improve. Many tech and international roles work in English, but showing commitment to learning German is a plus for daily life and teamwork." },
      { q: "When could you start?", a: "Give a clear date based on your notice period, which in Germany is often one to three months, and any visa or relocation steps. If you need a Blue Card or work visa, say so and mention its status." },
    ],
  },
  {
    slug: "canada",
    name: "Canada",
    process:
      "Similar to the US: a phone screen, then one or more behavioural and technical interviews, often by video. Employers value Canadian work experience, clear communication and cultural fit, and many check references. Bilingual roles may test French.",
    tips: [
      "Use a Canadian-style resume: no photo, age or marital status, and focus on achievements.",
      "Prepare STAR stories, including teamwork and adapting to new environments if you are new to Canada.",
      "Be ready to explain foreign credentials and how they compare with Canadian standards.",
    ],
    questions: [
      { q: "Do you have Canadian work experience?", a: "If yes, highlight it. If not, show transferable experience with results, any volunteering, internships, bridging programmes or courses in Canada, and how quickly you adapt. Emphasise communication skills and knowledge of local practices and standards." },
      { q: "Are you legally entitled to work in Canada?", a: "Answer clearly: citizen, permanent resident, or the type of work permit you hold, such as an open work permit or post-graduation work permit, with expiry date. If you need an LMIA, say so honestly." },
      { q: "Describe a time you worked with people from different backgrounds.", a: "Canada's workplaces are very diverse. Give an example of working across cultures or languages, how you adapted your communication, showed respect for different views and achieved a shared result." },
      { q: "What are your salary expectations?", a: "Research ranges for the province and city, since pay varies widely, and some provinces require ranges in job ads. Give a range and mention flexibility depending on benefits such as health coverage and RRSP matching." },
    ],
  },
  {
    slug: "australia",
    name: "Australia",
    process:
      "Interviews are usually friendly and informal in tone but structured underneath, with behavioural questions and sometimes a skills test or case study. Many employers ask for selection criteria responses in the application, especially in government roles, and reference checks are standard.",
    tips: [
      "Answer selection criteria with STAR examples in writing before the interview; they guide the questions.",
      "A relaxed, genuine manner works well, but back it up with clear examples and results.",
      "Know your visa conditions and work rights in detail.",
    ],
    questions: [
      { q: "How do you meet the key selection criteria?", a: "Address each criterion in turn with a short, specific example using STAR. Use the same wording as the criteria so the panel can tick each one, and keep each answer to two or three minutes." },
      { q: "What are your work rights in Australia?", a: "State your status clearly: citizen, permanent resident or visa type, such as a temporary graduate or skills visa, with any work hour limits or sponsorship needs. Employers must check this, so clear answers help." },
      { q: "How do you handle a difficult colleague?", a: "Show a direct but respectful approach, which suits Australian workplaces: talk privately and early, focus on the work rather than personality, listen to their side, agree on a way forward and escalate only if needed." },
      { q: "What do you do outside work?", a: "Australian interviewers often ask to see if you are a good fit for the team. Share a genuine interest briefly, such as sport, volunteering or a hobby, and if possible link it to a strength like teamwork or discipline." },
    ],
  },
  {
    slug: "uae-gulf",
    name: "UAE and the Gulf",
    process:
      "Hiring in the UAE, Saudi Arabia, Qatar and nearby countries often moves fast through recruitment agencies, with one to three interviews, sometimes by video from abroad. Employers ask about visa status, availability and salary in detail, and healthcare, engineering and teaching roles check licences and attested certificates.",
    tips: [
      "Know the package structure: basic salary plus housing, transport and other allowances, and whether the offer includes flights, medical insurance and end-of-service benefits.",
      "Have your degree attested, and for licensed jobs know the local exam, such as DHA, DOH or Prometric.",
      "Dress formally and be respectful of local culture; punctuality and politeness matter.",
    ],
    questions: [
      { q: "What is your current visa status, and when can you join?", a: "Explain whether you are on a residence visa with your current employer, a visit visa, or abroad, and your notice period. Mention whether you need a new work permit and how quickly you can travel. Clear answers make you easier to hire." },
      { q: "What salary are you expecting?", a: "Quote a total monthly package in local currency and clarify what it includes, such as basic, housing and transport allowances. Research typical packages for the role and city, and remember there is usually no personal income tax." },
      { q: "Do you have Gulf or regional experience?", a: "If yes, highlight how you know local practices, regulations and multicultural teams. If not, show experience working with diverse teams and adapting quickly, and any knowledge of the local market or standards you have studied." },
      { q: "Are your certificates attested and licences in place?", a: "Say clearly which documents are attested and which licence exams you have passed or booked. For roles such as nursing, teaching and engineering, this decides how fast you can start." },
    ],
  },
  {
    slug: "singapore",
    name: "Singapore",
    process:
      "Expect a recruiter or HR screen, then one or two interviews with the hiring manager and team, plus technical tests for specialist roles. Employers value results, qualifications and a clear understanding of the regional market. Work pass eligibility is checked early for foreign candidates.",
    tips: [
      "Know your work pass situation and whether the role's salary meets Employment Pass or S Pass thresholds.",
      "Quantify achievements; Singapore employers like clear, measurable results.",
      "Show knowledge of the wider Southeast Asian market if the role covers the region.",
    ],
    questions: [
      { q: "What is your last drawn salary and expected salary?", a: "Give your last monthly salary and bonus honestly, since it is commonly asked, and an expected range based on market research. Mention you value the full package, including bonus and allowances." },
      { q: "Will you need a work pass?", a: "State your status: citizen, permanent resident, dependant's pass or that you need an Employment Pass or S Pass. Showing you understand the process makes it easier for the employer to plan." },
      { q: "Why do you want to work in Singapore?", a: "Give professional reasons: its role as a regional hub, the industry and companies there, and career growth. Show you plan to stay and contribute, not just pass through." },
      { q: "How do you work with regional teams across Asia?", a: "Share examples of working across countries and time zones, adapting to different communication styles, and keeping clear written updates. Regional roles depend on this skill." },
    ],
  },
  {
    slug: "japan",
    name: "Japan",
    process:
      "Japanese companies often hold several interview rounds, ending with senior management, and value politeness, long-term commitment and fit with the team. Graduate hiring follows a fixed yearly cycle. International and tech companies in Japan may interview in English with a more Western style.",
    tips: [
      "Formal manners matter: arrive early, bow when greeting, wait to be invited to sit and address interviewers respectfully.",
      "Show interest in a long-term career with the company; frequent job changes may need explaining.",
      "Know your Japanese level (for example JLPT N2) and be honest about it.",
    ],
    questions: [
      { q: "Why do you want to work for our company specifically?", a: "Show detailed research on the company's history, products and values, and explain how your goals match them over the long term. Generic answers are noticed, and loyalty is valued." },
      { q: "What is your Japanese level?", a: "State your JLPT level or practical ability honestly, give an example of using Japanese at work or study, and explain how you are improving. For English-language roles, show willingness to learn for daily life and teamwork." },
      { q: "Why did you leave your previous jobs?", a: "Give positive, forward-looking reasons for each move, such as learning or growth, and avoid criticising past employers. Show that you are looking for a long-term place to build your career." },
      { q: "What would you contribute to our team?", a: "Focus on how your skills support the team's goals rather than only personal achievement, with an example of cooperative work, reliability and attention to detail." },
    ],
  },
  {
    slug: "europe-netherlands",
    name: "Netherlands and Northern Europe",
    process:
      "In the Netherlands, Nordics and nearby countries, interviews are usually direct, informal in tone and focused on how you think and work in a team. Expect two or three rounds, sometimes with a case or assessment, and open discussion of salary and working hours.",
    tips: [
      "Be direct and honest; clear opinions with reasons are respected more than polished answers.",
      "Work-life balance is valued; it is fine to ask about hours, flexibility and holidays.",
      "Check whether you qualify for highly skilled migrant visas or similar schemes if you need sponsorship.",
    ],
    questions: [
      { q: "What would you change about how your last team worked?", a: "Give an honest, constructive answer: a real issue, why it mattered and a practical improvement you suggested or would suggest. These interviewers value critical thinking and openness." },
      { q: "How do you prefer to be managed?", a: "Describe a balance of autonomy and support: clear goals, freedom to decide how to reach them, regular feedback and an open door. Flat structures are common, so show you take ownership without needing close supervision." },
      { q: "What is your salary expectation?", a: "Give a gross yearly range based on research for the country and role, and ask about benefits such as holiday allowance, pension and the thirteenth month where common. Open discussion is normal." },
      { q: "How do you handle disagreement with a manager?", a: "Show you would voice your view directly and respectfully with facts, listen to theirs, and support the final decision. Consensus and honest debate are part of the culture." },
    ],
  },
];
