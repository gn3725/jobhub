// Resume parsing and the four designs. Pure functions: text in, HTML string out.
// Every value from the user's text goes through esc() before it joins the HTML.
export interface Entry { t: string; o: string; d: string; b: string[] }
export interface Section { title: string; items: Entry[]; text: string[]; list: string[] }
export interface CV { name: string; head: string; contact: string[]; secs: Section[] }
import type { ThemeId } from "./themes";
export type TemplateId = "remix" | "mono" | "swiss" | "edit" | "blue" | "ats" | ThemeId;

export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

export const SAMPLE=`Ananya Rao
Product Designer
ananya.rao@example.com · +91 98765 43210 · Bengaluru · ananya.design

SUMMARY
Product designer with 7 years shaping fintech and consumer apps used by millions. I turn messy problems into calm, simple flows and back decisions with research.

EXPERIENCE
Senior Product Designer | Finch Pay | 2022 – Present
- Redesigned UPI checkout, lifting completion from 71% to 84%
- Built the Finch design system used by 6 product teams
- Ran 40+ user interviews a quarter across tier 2 cities

Product Designer | Tiffin Co | 2019 – 2022
- Designed the subscription flow that grew repeat orders 2.3x
- Shipped the Flutter app redesign with a team of 5 engineers

UI Designer | Pixel Tide | 2017 – 2019
- Delivered 20+ marketing sites and brand systems for startups

SKILLS
Figma, Prototyping, UX research, Design systems, Usability testing, Motion, HTML & CSS

EDUCATION
B.Des, Interaction Design | NID Ahmedabad | 2013 – 2017

AWARDS
Red Dot Design Award, Communication Design, 2021`;
export const TEMPLATES: [TemplateId, string, string][] =[['remix','One of a kind','A design made just for you, shuffle for another'],['mono','Monolith','Black column, giant initials'],['swiss','Swiss grid','Huge type, strict rules'],['edit','Editorial','Magazine serif, two columns'],['blue','Blueprint','Technical drawing on blue'],['ats','Classic ATS','Plain single column that job portals read best']];
export const ACCENTS =['#ff4d2e','#e8b100','#12a46b','#2f6bff','#b03cff','#e0307a'];

const looksContact=(s: string)=>/@|https?:|www\.|linkedin|\+?\d[\d\s().-]{6,}\d/i.test(s);

export function parse(t: string): CV {
  const L=t.split(/\r?\n/).map(s=>s.trim());const ne=L.filter(Boolean);
  const cv: CV={name:ne[0]||'Your Name',head:'',contact:[],secs:[]};let i=1;
  const HEADS=/^(summary|professional summary|profile|about( me)?|objective|(work |professional )?experience|employment( history)?|work history|education|skills|technical skills|key skills|core skills|projects|certifications?|awards|achievements|languages|interests|publications|volunteering|tools)$/i;
  const isHead=(s: string | undefined)=>!!s&&s&&s.length<40&&(/^[A-Z][A-Z &/]+:?$/.test(s)||/^#+\s/.test(s)||HEADS.test(s.replace(/:$/,''))||(/:$/.test(s)&&!/\|/.test(s)));
  const DATE=/((jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+)?(19|20)\d{2}\s*[-–—to]+\s*(((jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+)?(19|20)\d{2}|present|current|now)\s*$/i;
  if(ne[1]&&!isHead(ne[1])&&!looksContact(ne[1])){cv.head=ne[1];i=2}
  if(ne[i]&&!isHead(ne[i])&&/[@+\d·|]/.test(ne[i])){cv.contact=ne[i].split(/\s*[·|•,]\s*/).filter(Boolean);i++}
  let sec: Section | null=null;
  for(const s of ne.slice(i)){
    if(isHead(s)){sec={title:s.replace(/^#+\s*|:$/g,'').trim(),items:[],text:[],list:[]};cv.secs.push(sec);continue}
    if(!sec){sec={title:'Summary',items:[],text:[],list:[]};cv.secs.push(sec)}
    const isSkill=/skill|tool|tech|language/i.test(sec.title);
    if(!s.includes('|')&&!isSkill&&DATE.test(s)){const m=s.match(DATE)!;const pre=s.slice(0,m.index).replace(/[\s,|·–—-]+$/,'');const p=pre.split(/\s+(?:at|@|[-–—,·])\s+/);sec.items.push({t:p[0]||pre,o:p.slice(1).join(' · '),d:m[0].trim(),b:[]});continue}
    if(/^[-•*●▪◦‣·–]\s*/.test(s)){const b=s.replace(/^[-•*●▪◦‣·–]\s*/,'');const last=sec.items[sec.items.length-1];last?last.b.push(b):sec.text.push(b)}
    else if(s.includes('|')){const p=s.split('|').map(x=>x.trim());sec.items.push({t:p[0],o:p.length>2?p.slice(1,-1).join(' · '):(/\d{4}/.test(p[1]||'')?'':p[1]||''),d:p.length>2||/\d{4}/.test(p[1]||'')?p[p.length-1]:'',b:[]})}
    else if(isSkill&&/[,•·|]/.test(s))sec.list.push(...s.split(/\s*[,•·|]\s*/).map(x=>x.trim()).filter(Boolean));
    else{const last=sec.items[sec.items.length-1];
      if(last&&!last.o&&!last.b.length&&s.length<60)last.o=s;
      else if(last)last.b.push(s);
      else sec.text.push(s)}
  }
  return cv;
}
export const secBody=(s: Section)=>`${s.text.map(x=>`<p style="margin:0 0 6px">${esc(x)}</p>`).join('')}${s.items.map(e=>`<div class="ent"><div class="eh"><span>${esc(e.t)}${e.o?` <span class="eo">· ${esc(e.o)}</span>`:''}</span><span class="ed">${esc(e.d)}</span></div>${e.b.length?`<ul>${e.b.map(b=>`<li>${esc(b)}</li>`).join('')}</ul>`:''}</div>`).join('')}${s.list.length?`<p style="margin:0">${s.list.map((x)=>esc(x)).join(' · ')}</p>`:''}`;
export function split(cv: CV){const side=cv.secs.filter(s=>/skill|education|award|language|cert|interest|tool/i.test(s.title));return{side,main:cv.secs.filter(s=>!side.includes(s))}}
export function renderCV(cv: CV, tpl: TemplateId, acc: string): string {
  if(tpl==='ats')return `<div class="cv t-ats" style="--a:${acc}"><div class="nm">${esc(cv.name)}</div>${cv.head?`<div class="hl">${esc(cv.head)}</div>`:''}<div class="ct">${cv.contact.map(esc).join(' | ')}</div>${cv.secs.map(s=>`<h4>${esc(s.title)}</h4>${secBody(s)}`).join('')}</div>`;
  const {side,main}=split(cv);const ini=cv.name.split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase();
  const sideHTML=(cls: number)=>side.map(s=>`<div><h${cls}>${esc(s.title)}</h${cls}>${s.list.length?s.list.map(x=>`<span class="pill">${esc(x)}</span>`).join(''):secBody(s)}</div>`).join('');
  if(tpl==='mono')return `<div class="cv t-mono" style="--a:${acc}"><div class="l"><div class="ini">${esc(ini)}</div><div><h5>Contact</h5>${cv.contact.map(c=>`<div>${esc(c)}</div>`).join('')}</div>${sideHTML(5)}</div><div class="r"><div class="nm">${esc(cv.name)}</div><div class="hl">${esc(cv.head)}</div>${main.map(s=>`<h4>${esc(s.title)}</h4>${secBody(s)}`).join('')}</div></div>`;
  if(tpl==='swiss')return `<div class="cv t-swiss" style="--a:${acc}"><div class="top"><div><div class="nm">${esc(cv.name)}</div><div class="hl"><span class="sq"></span>${esc(cv.head)}</div></div><div class="ct">${cv.contact.map(esc).join('<br>')}</div></div><div>${cv.secs.map(s=>`<div class="row"><h4>${esc(s.title)}</h4><div>${secBody(s)}</div></div>`).join('')}</div></div>`;
  if(tpl==='edit'){const sum=main.find(s=>/summary|profile|about/i.test(s.title));const rest=main.filter(s=>s!==sum);
    return `<div class="cv t-edit" style="--a:${acc}"><div class="nm">${esc(cv.name)}</div><div class="hl">${esc(cv.head)}</div><div class="ct">${cv.contact.map(esc).join('  ·  ')}</div>${sum?`<div class="lede">${esc(sum.text.join(' '))}</div>`:''}<div class="cols"><div>${rest.map(s=>`<h4>${esc(s.title)}</h4>${secBody(s)}`).join('')}</div><div>${side.map(s=>`<h4>${esc(s.title)}</h4>${s.list.length?s.list.map(x=>`<div style="border-bottom:1px solid #e5e5e5;padding:4px 0">${esc(x)}</div>`).join(''):secBody(s)}`).join('')}</div></div></div>`}
  return `<div class="cv t-blue" style="--a:${acc}"><div class="frame"><div><div class="nm">${esc(cv.name)}</div><div class="hl">${esc(cv.head)}</div><div class="ct">${cv.contact.map(esc).join(' / ')}</div></div><div class="cols"><div>${main.map(s=>`<h4>${esc(s.title.toLowerCase())}</h4>${secBody(s)}`).join('')}</div><div style="display:flex;flex-direction:column;gap:6px">${side.map(s=>`<h4>${esc(s.title.toLowerCase())}</h4>${s.list.length?s.list.map(x=>`<div>+ ${esc(x)}</div>`).join(''):secBody(s)}`).join('')}<div class="tb">DRAWN BY ${esc(cv.name.toUpperCase())}<br>SHEET 1 OF 1 · REV ${new Date().getFullYear()}</div></div></div></div></div>`;
}

const clean=(x: string)=>x.replace(/\|/g,'/').replace(/\s*\n\s*/g,' ').trim();
/** Turn a CV back into the plain-text format parse() reads, so the fields view and the text view stay in sync. */
export function toText(cv: CV): string {
  const out=[clean(cv.name)||'Your Name'];
  if(clean(cv.head))out.push(clean(cv.head));
  const ct=cv.contact.map(clean).filter(Boolean);if(ct.length)out.push(ct.join(' · '));
  for(const s of cv.secs){
    out.push('','## '+(clean(s.title)||'Section'));
    for(const x of s.text.map(clean).filter(Boolean))out.push(x);
    for(const e of s.items){out.push(`${clean(e.t)} | ${clean(e.o)} | ${clean(e.d)}`.replace(/\s+$/,''));for(const b of e.b.map(clean).filter(Boolean))out.push('- '+b)}
    if(s.list.length)out.push(s.list.map(x=>clean(x).replace(/,/g,' ')).filter(Boolean).join(', '));
  }
  return out.join('\n');
}

const WEAK=/^(responsible for|worked on|helped( with)?|duties included|involved in|assisted (with|in)|tasked with|in charge of)\b/i;
/** Free, offline writing tips: no AI service, just checks most recruiters care about. */
export function tips(cv: CV): string[] {
  const t: string[]=[];
  const bullets=cv.secs.filter(s=>!/skill|tool|language|interest/i.test(s.title)).flatMap(s=>s.items.flatMap(e=>e.b));
  if(!cv.contact.some(c=>c.includes('@')))t.push('Add an email address to your contact line.');
  if(!cv.head)t.push('Add a one-line headline under your name, such as the role you want.');
  if(!cv.secs.some(s=>/summary|profile|about|objective/i.test(s.title)))t.push('Add a short Summary section: two or three lines on who you are and what you do best.');
  const weak=bullets.find(b=>WEAK.test(b));
  if(weak)t.push(`Start bullets with an action verb. "${weak.slice(0,60)}${weak.length>60?'…':''}" could open with Led, Built, Cut or Grew instead.`);
  if(bullets.length>=3&&bullets.filter(b=>/\d/.test(b)).length/bullets.length<0.3)t.push('Add numbers to more bullets (%, ₹ or $, users, hours saved, team size). Results stand out more than duties.');
  const long=bullets.find(b=>b.length>200);
  if(long)t.push(`Shorten long bullets to one or two lines. One starts "${long.slice(0,50)}…".`);
  if(!cv.secs.some(s=>/skill|tool|tech/i.test(s.title)))t.push('Add a Skills section. Many job portals match on skills first.');
  return t.slice(0,4);
}
