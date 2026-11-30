// Trending skills. Growth figures are placeholders until we wire a real postings trend
// (e.g. counting skills in data/jobs.json week over week); the job counts on the page are real.
export interface Skill {
  name: string;
  growth: string;
  blurb: string;
  learn: { name: string; url: string; cost: string }[];
  /** Skill tags in job data that count towards this skill */
  match: string[];
}

type Row = [string, string, string, [string, string, string][]];
const ROWS: Row[] = [
['LLMs & generative AI','+74%','Building with large language models: prompting, retrieval, evaluation and fine-tuning.',[['Hugging Face LLM Course','https://huggingface.co/learn','Free'],['DeepLearning.AI short courses','https://www.deeplearning.ai/short-courses/','Free'],['fast.ai','https://course.fast.ai/','Free']]],
['Python','+31%','The default language for data, AI and automation.',[['freeCodeCamp','https://www.freecodecamp.org/','Free'],['Kaggle Learn','https://www.kaggle.com/learn','Free'],['Python.org tutorial','https://docs.python.org/3/tutorial/','Free']]],
['Cloud (AWS, Azure)','+28%','Running and scaling apps on cloud platforms.',[['AWS Skill Builder','https://skillbuilder.aws/','Free tier'],['Microsoft Learn','https://learn.microsoft.com/training/','Free'],['Google Cloud Skills Boost','https://www.cloudskillsboost.google/','Free tier']]],
['Kubernetes','+25%','Deploying and operating containers in production.',[['Kubernetes tutorials','https://kubernetes.io/docs/tutorials/','Free'],['roadmap.sh DevOps','https://roadmap.sh/devops','Free']]],
['SQL','+22%','Asking questions of data. Asked for in analyst, engineering and product roles.',[['SQLBolt','https://sqlbolt.com/','Free'],['Mode SQL tutorial','https://mode.com/sql-tutorial/','Free'],['Kaggle Learn SQL','https://www.kaggle.com/learn','Free']]],
['React & TypeScript','+19%','The most requested pair for frontend and full-stack roles.',[['React docs','https://react.dev/learn','Free'],['TypeScript handbook','https://www.typescriptlang.org/docs/handbook/intro.html','Free'],['The Odin Project','https://www.theodinproject.com/','Free']]],
['Figma & UX research','+17%','Designing interfaces and testing them with people.',[['Figma learn','https://help.figma.com/hc/en-us/categories/360002051613','Free'],['Google UX Design certificate','https://www.coursera.org/professional-certificates/google-ux-design','Paid, aid available']]],
['Cybersecurity','+16%','Protecting systems, detecting threats and responding to incidents.',[['TryHackMe','https://tryhackme.com/','Free tier'],['Google Cybersecurity certificate','https://www.coursera.org/professional-certificates/google-cybersecurity','Paid, aid available']]],
['Data visualisation & BI','+14%','Turning numbers into dashboards people use (Power BI, Tableau).',[['Microsoft Learn Power BI','https://learn.microsoft.com/training/powerplatform/power-bi','Free'],['Tableau free training','https://www.tableau.com/learn/training','Free']]],
['SEO & content','+11%','Getting found: search, writing and analytics.',[['Google Search Central','https://developers.google.com/search/docs','Free'],['HubSpot Academy','https://academy.hubspot.com/','Free']]]
];
const MATCH: Record<string, string[]> = {'LLMs & generative AI':['LLMs','Prompt engineering','Evaluation'],'Python':['Python'],'Cloud (AWS, Azure)':['AWS','Azure','Cloud security','Architecture'],'Kubernetes':['Kubernetes'],'SQL':['SQL','PostgreSQL'],'React & TypeScript':['React','TypeScript'],'Figma & UX research':['Figma','UX research'],'Cybersecurity':['SIEM','Incident response','Cloud security'],'Data visualisation & BI':['Power BI','Analytics'],'SEO & content':['SEO','Copywriting']};

export const SKILLS: Skill[] = ROWS.map(([name, growth, blurb, learn]) => ({
  name,
  growth,
  blurb,
  learn: learn.map(([n, url, cost]) => ({ name: n, url, cost })),
  match: MATCH[name] ?? [name],
}));
