// Free resume builder guide pages at /resume/<slug>. Each one targets a search people make
// ("ATS resume builder", "CV maker", "resume for freshers"...), opens the same free builder,
// and adds its own hand-written advice and questions. All text is original to this site.

/** Date the builder or these guides last changed. Sent as the sitemap lastmod, so bump it when you edit them. */
export const RESUME_UPDATED = "2026-12-11";

export const RESUME_BASE = "/resume";

/** Extra typefaces used only by the resume designs; loaded on the builder pages only. */
export const RESUME_FONTS = "https://fonts.googleapis.com/css2?family=Fraunces:wght@400;700&family=IBM+Plex+Sans:wght@400;600;700&family=Space+Grotesk:wght@400;700&family=Syne:wght@400;800&family=Playfair+Display:wght@400;800&family=Source+Serif+4:wght@400;600;700&family=Bricolage+Grotesque:wght@400;800&family=DM+Serif+Display&family=JetBrains+Mono:wght@400;600&display=swap";

export type GuideSection = { h: string; p?: string[]; list?: string[] };

export type ResumeGuide = {
  slug: string;
  /** Short name for links and cards. */
  name: string;
  /** Page heading. */
  h1: string;
  /** Browser tab and search result title (the layout adds the brand). */
  title: string;
  description: string;
  keywords: string[];
  intro: string;
  /** Design the builder opens with on this page, e.g. "ats". */
  start?: string;
  sections: GuideSection[];
  faq: { q: string; a: string }[];
  /** Other site pages worth a link from this guide. */
  links?: { href: string; label: string }[];
};

export const RESUME_GUIDES: ResumeGuide[] = [
  {
    slug: "ats-resume-builder",
    name: "ATS resume builder",
    h1: "Free ATS resume builder",
    title: "Free ATS Resume Builder: ATS-Friendly Resume, No Sign-Up",
    description: "Make an ATS-friendly resume free. A plain one-column design that applicant tracking systems read cleanly, a text PDF download, no sign-up and no watermark.",
    keywords: ["ATS resume builder", "free ATS resume builder", "ATS friendly resume", "ATS resume template", "ATS resume checker", "applicant tracking system resume"],
    intro: "Most large employers run every application through an applicant tracking system (ATS) before a person sees it. This page opens the builder in the Classic ATS design: one column, standard headings and real text, so the software reads your resume the way you wrote it. It is free, with no sign-up.",
    start: "ats",
    sections: [
      {
        h: "What an ATS does with your resume",
        p: [
          "An ATS turns your file into plain text, splits it into fields such as name, job titles, dates, employers and skills, and stores it in a database. A recruiter then searches that database, often by job title and skills. If the software misreads your resume, you can drop out of a search you should have matched.",
          "Most problems come from layout, not content: text inside pictures, two or three columns that get read across instead of down, headings with unusual names, and contact details placed in the page header.",
        ],
      },
      {
        h: "How to make a resume pass the ATS",
        list: [
          "Use one column and the usual headings: Summary, Experience, Education, Skills.",
          "Put your name, phone, email and city in the body of the page, not in a header or footer.",
          "Write each job as title, employer, place and dates on one line, then short bullet points.",
          "Copy the exact names of tools and skills from the job ad when you truly have them, e.g. \"Microsoft Excel\" rather than \"spreadsheets\".",
          "Spell out an abbreviation once: \"Search engine optimisation (SEO)\".",
          "Save as a text PDF (use \"Save as text PDF\" in the builder) so the words can be selected and read.",
          "Skip photos, icons for phone or email, and skill bars. The software cannot read a bar that shows 80%.",
        ],
      },
      {
        h: "Is a designed resume a mistake?",
        p: [
          "No. A designed resume works well when you send it to a person: by email, at a job fair or through a referral. Keep two versions: the Classic ATS one for online portals and a design from the builder for people. Both are made from the same text, so you only write it once.",
        ],
      },
    ],
    faq: [
      { q: "Is this ATS resume builder free?", a: "Yes. The Classic ATS design, the text PDF and every other design are free, with no sign-up and no watermark." },
      { q: "Does the builder check my ATS score?", a: "There is no score, because every company's system and search is different and any number would be a guess. The builder gives writing tips instead, and the Classic ATS design follows the layout rules that the common systems read without trouble." },
      { q: "PDF or Word for an ATS?", a: "A text PDF is read well by almost every modern system. If a job posting asks for Word, follow the posting. Never send a PDF made of a picture of your resume." },
    ],
    links: [{ href: "/skills", label: "Skills employers ask for most this month" }],
  },
  {
    slug: "resume-for-freshers",
    name: "Resume for freshers",
    h1: "Free resume builder for freshers",
    title: "Free Resume Builder for Freshers: First Job Resume, No Sign-Up",
    description: "Make your first resume free. Tips for freshers and graduates with no work experience: what to put in, a sample layout, and a PDF download with no sign-up.",
    keywords: ["resume for freshers", "fresher resume", "resume builder for freshers", "first job resume", "resume with no experience", "graduate resume", "fresher resume format"],
    intro: "No work experience yet? You still have plenty to show. This page explains what a fresher resume should hold, in what order, and then you can build yours in the free builder below and download a PDF. No sign-up, no login.",
    sections: [
      {
        h: "The order that works for a first resume",
        list: [
          "Name and contact details: phone, email, city, and a LinkedIn or portfolio link if you have one.",
          "Objective or summary: two lines on the role you want and what you bring.",
          "Education: degree, college, year and your score if it is good.",
          "Projects: two or three, each with what you built, the tools you used and the result.",
          "Internships, training or part-time work, even if short.",
          "Skills: tools and languages you can actually use, grouped (for example Programming, Tools, Languages).",
          "Certifications, achievements and activities.",
        ],
      },
      {
        h: "Turn college work into experience",
        p: [
          "A recruiter reading a fresher resume looks for proof that you can learn and finish things. A final-year project, a hackathon, a club you ran or a paper you presented all count. Write them like jobs: what was the problem, what did you do, and what came of it.",
          "Example: \"Built a web app for our hostel mess to take meal orders, used by 300 students a day. React, Node.js, PostgreSQL. Cut food waste by about a fifth.\" One line like that says more than a list of courses.",
        ],
      },
      {
        h: "Common fresher mistakes",
        list: [
          "An objective about yourself (\"to work in a reputed company\") instead of the job (\"junior data analyst role using SQL and Power BI\").",
          "Listing every subject you studied. Pick the few that match the job.",
          "Personal details such as father's name, religion or full address. They are not needed unless the employer asks.",
          "Three pages. One page is enough for a fresher.",
        ],
      },
    ],
    faq: [
      { q: "What should a fresher write in a resume with no experience?", a: "Lead with education and projects, then internships, training, skills and achievements. Describe projects like jobs, with what you did and the result." },
      { q: "Should a fresher resume be one page?", a: "Yes. One page is right for almost every fresher. The builder shrinks the text a little to fit one page before it moves anything to a second page." },
      { q: "Is the resume builder free for students?", a: "Yes, it is free for everyone, with no sign-up, no login and no watermark on the PDF." },
    ],
    links: [
      { href: "/interview-questions", label: "Common interview questions with sample answers" },
      { href: "/skills", label: "Trending skills and free places to learn them" },
    ],
  },
  {
    slug: "cv-maker",
    name: "CV maker",
    h1: "Free CV maker online",
    title: "Free CV Maker Online: Create a CV in Minutes, No Sign-Up",
    description: "Create a professional CV free. Upload or paste your old CV, pick a design and download a PDF. No sign-up, no watermark, works for UK, Europe, Africa, Asia and the Gulf.",
    keywords: ["CV maker", "free CV maker", "CV creator", "online CV maker", "CV builder", "CV template", "make a CV"],
    intro: "In the UK, Ireland, Europe, Africa, the Gulf and much of Asia, a resume is called a CV. Whatever you call it, you can make it here free: upload or paste your old CV, edit each part, pick a design and download a PDF. Nothing to sign up for.",
    sections: [
      {
        h: "CV or resume: what is the difference?",
        p: [
          "In most countries, a CV is simply the local word for a resume: a one or two page summary of your work, education and skills. In the United States and Canada, a CV means a longer academic record, with every publication, talk and grant, used for research and university jobs.",
          "So if you are applying for an ordinary job outside North America, a CV and a resume are the same thing, and this builder makes both.",
        ],
      },
      {
        h: "What employers expect in different places",
        list: [
          "UK and Ireland: two pages is normal, no photo, no date of birth. A short personal statement at the top.",
          "Germany, Austria, Switzerland: a photo and date of birth are still common, and a neat, factual tone is valued.",
          "France, Spain, Italy: a photo is common; keep it to one or two pages.",
          "Gulf countries: nationality, visa status and notice period are often listed, and a photo is common.",
          "India: a declaration line at the end is optional and fading; skip it if you need the space.",
          "Anywhere: put your strongest, most relevant experience near the top.",
        ],
      },
      {
        h: "Make your CV in three steps",
        list: [
          "Upload your old CV (PDF, Word or text) or paste it. The builder reads it into fields.",
          "Check every field, add numbers to your achievements, and remove what no longer matters.",
          "Pick a design, shuffle the one-of-a-kind design until you like it, and download your PDF.",
        ],
      },
    ],
    faq: [
      { q: "Is the CV maker really free?", a: "Yes. Making, editing and downloading your CV is free, with no sign-up, no trial and no watermark." },
      { q: "Can I add a photo to my CV?", a: "The designs leave the photo out, because many employers prefer CVs without one and applicant tracking systems ignore them. Add a photo only where it is clearly expected." },
      { q: "How long should a CV be?", a: "One to two pages for most jobs. Academic CVs for research posts can be longer." },
    ],
  },
  {
    slug: "resume-templates",
    name: "Resume templates",
    h1: "Free resume templates",
    title: "Free Resume Templates: Modern, Creative & ATS Designs (PDF)",
    description: "Free resume templates you fill in online: modern, creative, minimal, executive and a plain ATS design. Switch templates in one click and download a PDF, no sign-up.",
    keywords: ["resume templates", "free resume templates", "modern resume template", "creative resume template", "simple resume template", "professional resume template", "resume template PDF"],
    intro: "Instead of filling in a template file, write your resume once and try it in every design. The builder has a plain ATS design, modern and creative layouts, and a one-of-a-kind design made just for you that you can shuffle for a new look. All free, all downloadable as PDF.",
    sections: [
      {
        h: "Which template fits which job",
        list: [
          "Classic ATS: online job portals and large companies. Plain, one column, read cleanly by software.",
          "Clean Minimal or Nordic: almost any office job. Calm and easy to read.",
          "Corporate or Executive: finance, consulting, law and senior roles.",
          "Developer: software and IT, with a terminal-style header and skill tags.",
          "Timeline: a career with several moves you want to show as a clear path.",
          "Compact: long careers that need two dense columns.",
          "Bold Header, Gradient, Bento or Neo-brutalist: design, marketing, media and start-ups, where a bit of style helps you stand out.",
          "One of a kind: a fresh layout, colours and type from a design code, so nobody else has the same resume.",
        ],
      },
      {
        h: "Why a builder beats a template file",
        p: [
          "A Word or PDF template breaks the moment your text is longer than the sample. The builder sets the text for you: it fits your resume to one page when it can, moves headings that would be cut to the next page, and keeps everything aligned when you switch designs.",
          "Your resume text stays the same in every design, so you can keep an ATS version for portals and a designed version to send by email, without writing it twice.",
        ],
      },
    ],
    faq: [
      { q: "Are these resume templates free to download?", a: "Yes. Every template downloads as a PDF free, without a watermark and without signing up." },
      { q: "Can I download a template as Word?", a: "The builder downloads PDF files, which keep the design the same on every computer. Use the Plain text view to copy your resume as plain text if a site asks you to paste it." },
      { q: "Which resume template is best?", a: "For online applications, the Classic ATS design. For sending to a person, pick the design that suits your field from the list above." },
    ],
  },
  {
    slug: "resume-format",
    name: "Resume format",
    h1: "Resume format: which one to use, and a free builder",
    title: "Best Resume Format 2026: Chronological, Functional or Hybrid",
    description: "Which resume format to use: reverse-chronological, functional or hybrid, with the right order of sections, length, fonts and file type. Then build yours free.",
    keywords: ["resume format", "best resume format", "resume format 2026", "chronological resume", "functional resume", "hybrid resume", "resume format for job"],
    intro: "The format is the order and shape of your resume. Most people should use the reverse-chronological format; a few should use a hybrid. Here is how to choose, then build it free in the builder below.",
    sections: [
      {
        h: "The three formats",
        list: [
          "Reverse-chronological: your latest job first, then the one before. Recruiters and ATS software expect this. Use it unless you have a strong reason not to.",
          "Hybrid (combination): a skills or highlights section near the top, then your jobs in reverse order. Good for career changers and people with varied work.",
          "Functional: skills grouped by theme, with job history short or missing. Many recruiters distrust it because it can hide gaps, so use it rarely.",
        ],
      },
      {
        h: "Section order for most people",
        list: [
          "Name and contact details",
          "Summary: two or three lines",
          "Experience: job title, employer, place, dates, then 3 to 5 bullet points each",
          "Education",
          "Skills",
          "Extras: certifications, languages, projects, awards",
        ],
        p: ["Freshers move Education and Projects above Experience. Senior people can shorten Education to one line."],
      },
      {
        h: "Length, fonts and files",
        list: [
          "One page for under about eight years of experience; two pages after that.",
          "Body text at 10 to 12 point, in a plain font. The builder handles this for you.",
          "Dates in one style throughout, for example \"Mar 2022 – Present\".",
          "Send a PDF unless the job asks for Word, and name it with your name, e.g. priya-sharma-resume.pdf.",
        ],
      },
    ],
    faq: [
      { q: "What is the best resume format?", a: "Reverse-chronological for most people, because recruiters and applicant tracking systems expect it. A hybrid format suits career changers." },
      { q: "Is a functional resume bad?", a: "Not always, but many recruiters see it as hiding something. A hybrid format gives you the same skills section without dropping your job history." },
      { q: "How do I get the right format quickly?", a: "Paste or upload your resume into the free builder. It sorts it into standard sections and lays it out in the design you pick." },
    ],
  },
  {
    slug: "one-page-resume",
    name: "One-page resume",
    h1: "Make a one-page resume, free",
    title: "One-Page Resume Builder: Fit Your Resume on One Page, Free",
    description: "Fit your resume on one page. The free builder shrinks text slightly to fit before spilling over, plus tips on what to cut. PDF download, no sign-up.",
    keywords: ["one page resume", "one page resume template", "single page resume", "fit resume on one page", "short resume", "resume one page builder"],
    intro: "A recruiter decides in seconds whether to read on, so one strong page often beats two weak ones. The builder fits your resume to one page by shrinking it a little (never below a readable size) before it moves anything to a second page. Here is what to cut when it still does not fit.",
    sections: [
      {
        h: "What to cut first",
        list: [
          "Jobs older than about ten years: keep the title, employer and dates, drop the bullets.",
          "Bullet points that describe duties rather than results. Keep the ones with a number.",
          "A skills list that repeats what your bullets already prove.",
          "\"References available on request\" and a declaration line.",
          "School results once you have a degree and some work experience.",
        ],
      },
      {
        h: "Shorter bullets that say more",
        p: [
          "Start each bullet with a verb, give the result, and stop. \"Responsible for handling customer complaints for the North region\" becomes \"Resolved 40+ customer complaints a week; raised satisfaction score from 3.6 to 4.4.\"",
          "If a bullet runs to a third line, it is two bullets or it is too long.",
        ],
      },
      {
        h: "When two pages are fine",
        p: [
          "With many years of relevant experience, a second page is normal. The builder then breaks the page cleanly, so no heading or job is cut in half.",
        ],
      },
    ],
    faq: [
      { q: "How does the builder fit a resume on one page?", a: "It tries the normal size first, then shrinks the whole resume in small steps down to 80% of normal. Only if it still does not fit does it move to a second page, with clean breaks." },
      { q: "Should my resume be one page?", a: "For freshers and anyone with under about eight years of experience, yes. Senior people can use two pages." },
    ],
  },
  {
    slug: "resume-summary-examples",
    name: "Resume summary examples",
    h1: "Resume summary examples you can adapt",
    title: "Resume Summary Examples for 12 Jobs (Freshers to Senior)",
    description: "Original resume summary examples for software, data, sales, nursing, teaching, accounting and more, plus a simple formula to write your own. Build your resume free.",
    keywords: ["resume summary examples", "professional summary for resume", "resume summary", "career objective for resume", "resume profile examples", "summary for fresher resume"],
    intro: "The summary is the first thing a recruiter reads. A good one says who you are, what you are best at and what you want next, in two or three lines. Use the formula and examples below, then paste yours into the free builder.",
    sections: [
      {
        h: "A simple formula",
        p: ["[Job title] with [years] years of [area]. Strong in [two or three skills that match the job], with [one result you are proud of]. Looking for [the role you want] at [kind of company]."],
      },
      {
        h: "Examples",
        list: [
          "Software engineer: Backend engineer with 4 years building payment APIs in Java and Go. Cut checkout errors by 30% by redesigning retry logic. Looking for a senior role on a product team that ships weekly.",
          "Data analyst (fresher): Statistics graduate who turned 2 years of college canteen sales into a Power BI dashboard used by the management. Skilled in SQL, Excel and Python. Seeking a junior analyst role.",
          "Sales executive: B2B sales executive with 6 years selling software to manufacturers. Closed ₹3.2 crore of new business last year, 140% of target. Ready to lead a small territory team.",
          "Registered nurse: Registered nurse with 5 years in a 30-bed surgical ward. Trained 12 new nurses and led the ward's switch to electronic charting. Looking for a charge nurse role.",
          "Teacher: Secondary maths teacher with 7 years in CBSE and IB schools. Raised the pass rate in my classes from 78% to 94% with weekly small-group practice.",
          "Accountant: Chartered accountant with 3 years in audit and 2 in industry. Shortened month-end close from 9 days to 5. Strong in Ind AS, GST and SAP.",
          "Customer support: Support specialist with 3 years on chat and phone for a SaaS product. Kept a 96% satisfaction score while handling 60 tickets a day.",
          "Graphic designer: Designer with 4 years in packaging and social media for food brands. Fluent in Figma, Illustrator and After Effects. Portfolio linked above.",
          "Project manager: PMP-certified project manager who delivered 9 ERP rollouts on time across 4 countries. Comfortable with budgets up to $2M.",
          "HR executive: HR generalist with 5 years running hiring and onboarding for a 400-person company. Cut time-to-hire from 45 to 28 days.",
          "Mechanical engineer: Mechanical engineer with 3 years in automotive plant maintenance. Reduced line downtime 18% with a planned maintenance schedule. AutoCAD, SolidWorks.",
          "Career changer: Former retail manager moving into operations analysis. Ran a store with ₹6 crore yearly sales and built the stock reports in Excel. Completed the Google Data Analytics certificate.",
        ],
      },
      {
        h: "Objective or summary?",
        p: ["An objective talks about what you want; a summary talks about what you offer. Freshers can use a short objective that names the role. Everyone else should use a summary, and can add one line about the next role at the end."],
      },
    ],
    faq: [
      { q: "How long should a resume summary be?", a: "Two to four lines, or about 30 to 60 words." },
      { q: "Can I copy these summary examples?", a: "Use them as a pattern, not word for word. A summary built from your own numbers and skills is the one that gets read." },
      { q: "Where do I put the summary in the builder?", a: "Put it in a section called Summary near the top. In the Edit fields view you can add or rename sections." },
    ],
    links: [{ href: "/interview-questions", label: "Interview questions with sample answers, by role" }],
  },
  {
    slug: "career-change-resume",
    name: "Career change resume",
    h1: "Career change resume: free builder and tips",
    title: "Career Change Resume: How to Write It, With a Free Builder",
    description: "Changing careers? Lead with transferable skills, reframe past jobs and show proof of the new field. Tips and a free resume builder with PDF download, no sign-up.",
    keywords: ["career change resume", "career changer resume", "transferable skills resume", "resume for career switch", "changing careers resume"],
    intro: "When you switch fields, your old job titles do not tell the recruiter what they need to know. Your resume has to connect the dots for them. Here is how, and the free builder below sets it out cleanly.",
    sections: [
      {
        h: "Use a hybrid layout",
        p: ["Put a short summary that names the new role, then a Highlights or Relevant skills section with four to six points, then your work history in reverse order. This shows fit first and keeps your history honest."],
      },
      {
        h: "Reframe what you already did",
        list: [
          "Teacher to trainer or instructional designer: courses designed, learners taught, results.",
          "Retail or hospitality to customer success or operations: team size, sales, complaints solved, stock and rota planning.",
          "Engineer to product or data: analysis you ran, tools, decisions it changed.",
          "Armed forces to logistics or security: people led, budgets, planning under pressure.",
        ],
      },
      {
        h: "Show proof of the new field",
        list: [
          "A recent course or certificate, with the month you finished it.",
          "Two or three projects you did on your own, with links.",
          "Freelance or volunteer work in the new field, even small.",
        ],
        p: ["Check which skills the new field asks for most on our trending skills page, and pick one gap to close first."],
      },
    ],
    faq: [
      { q: "Should I hide my old career?", a: "No. Keep it in your work history, but cut the bullets that do not relate to the new role and keep the ones that do." },
      { q: "Which resume format is best for a career change?", a: "A hybrid format: summary, relevant skills, then work history in reverse order." },
    ],
    links: [{ href: "/skills", label: "Trending skills employers ask for" }],
  },
  {
    slug: "remote-job-resume",
    name: "Resume for remote jobs",
    h1: "Resume for remote jobs: free builder and tips",
    title: "Remote Job Resume: What Remote Employers Look For (Free Builder)",
    description: "How to write a resume for remote and work-from-home jobs: show async work, time zones and tools. Free resume builder with PDF download, no sign-up.",
    keywords: ["remote job resume", "work from home resume", "resume for remote work", "remote resume tips", "remote work experience resume"],
    intro: "Remote employers hire from a bigger pool, so they look for proof that you work well without someone nearby. A few small changes to your resume show that. Build it free below, then browse remote jobs.",
    sections: [
      {
        h: "What remote employers look for",
        list: [
          "You can work on your own: projects you drove from start to finish.",
          "You write clearly: docs, reports, proposals or tickets you wrote.",
          "You work across time zones: teams or clients in other countries.",
          "You know the tools: Slack, Teams, Jira, Notion, Google Workspace, Zoom.",
        ],
      },
      {
        h: "Small changes that help",
        list: [
          "Add \"Remote\" or \"Hybrid\" after the place on any job you did from home.",
          "Put your time zone or country, and the hours you can overlap, next to your contact details.",
          "Turn one bullet per job into a remote-work result, e.g. \"Ran weekly releases with a team spread over 4 time zones.\"",
          "Link to work people can see without meeting you: a portfolio, GitHub or writing samples.",
        ],
      },
    ],
    faq: [
      { q: "Should I write 'remote' on my resume?", a: "Yes, mark jobs you did remotely. It is the quickest proof that you can do it again." },
      { q: "Where can I find remote jobs?", a: "Our remote jobs page lists remote openings from company career sites and job boards worldwide, updated every day." },
    ],
    links: [{ href: "/remote-jobs", label: "Browse remote jobs worldwide" }],
  },
  {
    slug: "resume-builder-india",
    name: "Resume builder for India",
    h1: "Free resume builder for jobs in India",
    title: "Free Resume Builder India: Job Portal-Ready, No Sign-Up",
    description: "Make a resume for jobs in India free: what to include (notice period, CTC, location), what to leave out, and a PDF ready for job portals. No sign-up, no fees.",
    keywords: ["free resume builder India", "resume format India", "resume for Indian jobs", "resume maker India", "biodata vs resume", "resume builder free India"],
    intro: "Indian recruiters read a lot of resumes from job portals, so a clear, ATS-friendly resume with the details they search for gets more calls. Build yours free below, with no sign-up and no fees, and download a PDF to upload anywhere.",
    sections: [
      {
        h: "Details Indian recruiters look for",
        list: [
          "Current city and whether you can relocate.",
          "Notice period, e.g. \"Notice period: 30 days\" or \"Immediate joiner\".",
          "Total experience in years, in your summary.",
          "Key skills that match the portal's skill tags.",
          "Current and expected CTC only if the job asks; many people leave it for the application form.",
        ],
      },
      {
        h: "What to leave out",
        list: [
          "Father's name, religion, caste, marital status and full home address: not needed for most private jobs.",
          "A photo, unless the employer asks for one.",
          "A declaration with signature, unless the employer asks for one. Government forms may still want it.",
          "Hobbies that say nothing, such as \"listening to music\".",
        ],
      },
      {
        h: "Biodata, CV or resume?",
        p: ["A biodata lists personal details and is used for some government jobs and, outside work, for marriage. For private-sector jobs, use a resume: one or two pages about your work, skills and education. CV is used in India to mean the same thing as resume."],
      },
    ],
    faq: [
      { q: "Is there a free resume builder in India with no payment?", a: "Yes, this one. Building, editing and downloading your resume as a PDF are free, with no sign-up, no payment and no watermark." },
      { q: "Which resume format do Indian companies prefer?", a: "Reverse-chronological, one or two pages, with a short summary, key skills, experience and education. The Classic ATS design works well for job portal uploads." },
      { q: "Should I mention CTC on my resume?", a: "Usually no. Give it in the application form or when the recruiter asks." },
    ],
    links: [
      { href: "/interview-questions/by-country", label: "How interviews work in India and other countries" },
    ],
  },
];

export function getGuide(slug: string): ResumeGuide | undefined {
  return RESUME_GUIDES.find((g) => g.slug === slug);
}

export const guidePath = (g: ResumeGuide) => `${RESUME_BASE}/${g.slug}`;

/** Guides to link from a guide page: every other one, so each guide is one click from all the rest. */
export const otherGuides = (g: ResumeGuide) => RESUME_GUIDES.filter((x) => x.slug !== g.slug);
