// Sample openings shown until `npm run ingest` has produced data/jobs.json.
// Companies are made up; Apply links go to example.com.
import type { Job, Role, WorkMode } from "./types";

type Row = [string, string, string, string, WorkMode, Role, string, string, number, string, string[]];

const ROWS: Row[] = [
  ['Senior Frontend Engineer','Nimbus Labs','Berlin','Germany','Hybrid','Engineering','Full-time','€75k–95k',1,'Greenhouse board',['React','TypeScript','Design systems']],
  ['Machine Learning Engineer','Quanta Health','Remote','Worldwide','Remote','Data & AI','Full-time','$140k–180k',0,'Lever postings',['Python','PyTorch','LLMs','MLOps']],
  ['Product Designer','Finch Pay','Bengaluru','India','Onsite','Design','Full-time','₹28–38 LPA',2,'Company careers feed',['Figma','UX research','Prototyping']],
  ['Data Analyst','Harbor Retail','Toronto','Canada','Hybrid','Data & AI','Full-time','C$80k–95k',3,'Adzuna API',['SQL','Power BI','Python']],
  ['DevOps Engineer','Cloudline','Remote','Europe','Remote','Engineering','Contract','€550/day',1,'Remotive API',['Kubernetes','Terraform','AWS']],
  ['Growth Marketing Manager','Loop Fitness','London','United Kingdom','Hybrid','Marketing','Full-time','£60k–72k',4,'Reed API',['SEO','Paid social','Analytics']],
  ['Backend Engineer (Go)','Parcel Grid','Singapore','Singapore','Onsite','Engineering','Full-time','S$110k–140k',2,'Greenhouse board',['Go','PostgreSQL','Kafka']],
  ['AI Prompt & Evaluation Specialist','Wordsmith AI','Remote','Worldwide','Remote','Data & AI','Part-time','$45–60/hr',0,'Ashby job board',['LLMs','Prompt engineering','Evaluation']],
  ['Cybersecurity Analyst','Sentinel Bank','Dubai','UAE','Onsite','Security','Full-time','AED 22k–28k/mo',5,'Company careers feed',['SIEM','Incident response','Cloud security']],
  ['Customer Success Lead','Brightdesk','Remote','Americas','Remote','Operations','Full-time','$85k–100k',3,'Lever postings',['SaaS','Onboarding','CRM']],
  ['Mobile Developer (Flutter)','Tiffin Co','Hyderabad','India','Hybrid','Engineering','Full-time','₹18–26 LPA',1,'Company careers feed',['Flutter','Dart','Firebase']],
  ['UX Researcher','Atlas Travel','Amsterdam','Netherlands','Hybrid','Design','Full-time','€60k–72k',6,'Arbeitnow API',['UX research','Interviews','Figma']],
  ['Cloud Solutions Architect','Stratus Systems','Sydney','Australia','Onsite','Engineering','Full-time','A$170k–200k',2,'Adzuna API',['AWS','Azure','Architecture']],
  ['Content Writer','Paperplane Media','Remote','Asia','Remote','Marketing','Freelance','$0.12/word',1,'Remotive API',['Copywriting','SEO','Research']],
  ['Full-Stack Developer','Kiln Studio','Austin','United States','Onsite','Engineering','Full-time','$120k–150k',4,'Greenhouse board',['Node.js','React','PostgreSQL']],
  ['Data Engineer','Mosaic Logistics','Pune','India','Hybrid','Data & AI','Full-time','₹22–32 LPA',2,'Company careers feed',['Python','Spark','Airflow','SQL']],
  ['Product Manager, Payments','Finch Pay','Remote','India','Remote','Product','Full-time','₹40–55 LPA',0,'Company careers feed',['Roadmapping','Payments','Analytics']],
  ['QA Automation Engineer','Testbed','Kraków','Poland','Hybrid','Engineering','Full-time','PLN 18k–24k/mo',3,'Arbeitnow API',['Playwright','TypeScript','CI/CD']],
  ['HR Business Partner','Orchard Foods','Nairobi','Kenya','Onsite','Operations','Full-time','KES 450k/mo',7,'Company careers feed',['People ops','Hiring','Employee relations']],
  ['Motion Designer','Pixel Tide','Remote','Worldwide','Remote','Design','Contract','$50–70/hr',2,'Ashby job board',['After Effects','Figma','Illustration']],
  ['Site Reliability Engineer','Parcel Grid','Remote','Asia','Remote','Engineering','Full-time','$90k–120k',1,'Greenhouse board',['Kubernetes','Go','Observability']],
  ['Sales Development Rep','Brightdesk','Dublin','Ireland','Hybrid','Sales','Full-time','€42k + commission',3,'Lever postings',['Outbound','CRM','SaaS']],
  ['Computer Vision Researcher','Quanta Health','Zurich','Switzerland','Onsite','Data & AI','Full-time','CHF 130k–160k',5,'Lever postings',['PyTorch','Computer vision','Python']],
  ['Financial Analyst','Harbor Retail','São Paulo','Brazil','Hybrid','Finance','Full-time','R$14k–18k/mo',4,'Adzuna API',['Excel','Financial modelling','SQL']]
];

export function sampleJobs(now = Date.now()): Job[] {
  return ROWS.map((r, i) => ({
    id: `sample-${101 + i}`,
    title: r[0],
    company: r[1],
    city: r[2],
    country: r[3],
    mode: r[4],
    role: r[5],
    type: r[6],
    pay: r[7],
    postedAt: new Date(now - r[8] * 86400000).toISOString(),
    source: `${r[9]} (sample)`,
    url: `https://example.com/sample-posting/${101 + i}`,
    skills: r[10],
    summary: `${r[1]} is hiring a ${r[0]}. This is a sample listing for the prototype.`,
  }));
}
