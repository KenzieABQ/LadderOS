// Resumes: the player's documents for applications. Tailoring = keywords + skills vs. the listing.
import { SKILLS } from '../config/skills';
import { PATH_KEYWORDS, JOB_BY_ID, CERTS, STAGES } from '../config/careers';
import { EDUCATION } from '../config/economy';
import type { ActionResult, CareerPath, GameState, Resume, SkillId } from './types';
import { ok, fail } from './types';
import { uid } from './util';
import { addFile } from './files';
import { fmtDate } from './calendar';
import { company } from './jobs';

export const MAX_RESUMES = 6;
export const MAX_KEYWORDS = 8;
export const MAX_RESUME_SKILLS = 4;

export const SUMMARIES: { text: string; path: CareerPath | 'general' }[] = [
  { path: 'general', text: 'Reliable and quick to learn, I show up on time, follow through and make the people around me look good.' },
  { path: 'service', text: 'Friendly, calm under pressure and comfortable handling cash, queues and difficult customers.' },
  { path: 'tech', text: 'Hands-on problem solver who enjoys fixing computers, writing small scripts and explaining tech in plain words.' },
  { path: 'finance', text: 'Detail-oriented with numbers: I double-check totals, keep tidy records and like a balanced ledger.' },
  { path: 'health', text: 'Caring and steady, with a strong sense of hygiene and a habit of noticing when someone needs help.' },
  { path: 'creative', text: 'Visual thinker and clear writer who turns rough ideas into layouts, posts and stories people remember.' },
  { path: 'engineering', text: 'Practical and safety-minded; I like tools, diagrams and finding out exactly why something broke.' },
  { path: 'general', text: 'Results-focused professional with a record of improving how teams work and taking ownership of outcomes.' },
];

export function allKeywords(): string[] {
  const out = new Set<string>();
  for (const k of Object.values(PATH_KEYWORDS)) k.forEach((x) => out.add(x));
  out.add('leadership');
  return [...out].sort();
}

/** Keywords that appear most in open listings the player could plausibly get. */
export function trendingKeywords(s: GameState, n = 10): string[] {
  const counts = new Map<string, number>();
  for (const l of s.listings) {
    if (l.expiresDay < s.time.day) continue;
    for (const k of l.keywords) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
}

export interface ResumeDraft {
  id?: string;
  name: string;
  summary: number;
  keywords: string[];
  skills: SkillId[];
}

export function resumeText(s: GameState, r: Pick<Resume, 'summary' | 'keywords' | 'skills'>): string {
  const lines: string[] = [];
  lines.push(s.character.name.toUpperCase());
  lines.push(`Port Halden · ${s.character.name.split(' ')[0].toLowerCase()}@chirpmail.com`);
  lines.push('');
  lines.push('PROFILE');
  lines.push(SUMMARIES[r.summary]?.text ?? SUMMARIES[0].text);
  lines.push('');
  lines.push('SKILLS');
  for (const k of r.skills) lines.push(`• ${SKILLS[k].name} (level ${s.skills[k].level})`);
  lines.push('');
  lines.push('KEYWORDS');
  lines.push(r.keywords.join(' · ') || '(none)');
  lines.push('');
  lines.push('EXPERIENCE');
  const jobs = [...s.career].reverse();
  if (s.job) lines.push(`• ${JOB_BY_ID[s.job.titleId].title}, ${company(s, s.job.companyId).name} (${fmtDate(s.job.startDay, true)} – now)`);
  for (const c of jobs.slice(0, 5)) {
    const co = s.companies.find((x) => x.id === c.companyId);
    lines.push(`• ${JOB_BY_ID[c.titleId]?.title ?? 'Role'}, ${co?.name ?? 'Company'} (${c.startDay > 0 ? fmtDate(c.startDay, true) : 'before'} – ${fmtDate(c.endDay, true)})`);
  }
  if (!s.job && !jobs.length) lines.push('• No formal work experience yet. Volunteer and odd jobs.');
  lines.push('');
  lines.push('EDUCATION & CERTIFICATES');
  lines.push(`• ${EDUCATION[s.character.education].name}`);
  for (const c of s.certificates) lines.push(`• ${CERTS[c]?.name ?? c}`);
  if (s.projects) lines.push(`• ${s.projects} completed portfolio project${s.projects > 1 ? 's' : ''}`);
  return lines.join('\n');
}

export function saveResume(s: GameState, d: ResumeDraft): ActionResult {
  const name = d.name.trim() || 'My resume';
  if (!d.skills.length) return fail('Pick at least one skill to highlight.');
  if (!d.keywords.length) return fail('Add at least one keyword. Copy them from job ads you like.');
  const keywords = Array.from(new Set(d.keywords.map((k) => k.trim().toLowerCase()).filter(Boolean))).slice(0, MAX_KEYWORDS);
  const skills = Array.from(new Set(d.skills)).slice(0, MAX_RESUME_SKILLS);
  let r = d.id ? s.resumes.find((x) => x.id === d.id) : undefined;
  if (!r) {
    if (s.resumes.length >= MAX_RESUMES) return fail(`You can keep ${MAX_RESUMES} resumes. Delete an old one first.`);
    r = { id: uid(s, 'rs'), name, summary: d.summary, keywords, skills, createdDay: s.time.day, updatedDay: s.time.day };
    s.resumes.push(r);
  } else {
    Object.assign(r, { name, summary: d.summary, keywords, skills, updatedDay: s.time.day });
  }
  // keep a document copy in Files › Resumes
  const text = resumeText(s, r);
  const existing = s.files.find((f) => f.kind === 'resume' && f.meta?.resumeId === r!.id && f.parent !== 'trash');
  if (existing) {
    existing.content = text;
    existing.name = `${name}.pdf`;
  } else addFile(s, `${name}.pdf`, 'resumes', 'resume', text, { resumeId: r.id }, 6);
  return ok(d.id ? 'Resume updated.' : 'Resume saved. It is in Files › Resumes too.', { id: r.id });
}

export function deleteResume(s: GameState, id: string): ActionResult {
  const r = s.resumes.find((x) => x.id === id);
  if (!r) return fail('Not found.');
  if (s.applications.some((a) => a.resumeId === id && ['pending', 'interview'].includes(a.status))) return fail('An open application uses this resume. Wait for a reply first.');
  s.resumes = s.resumes.filter((x) => x.id !== id);
  const f = s.files.find((x) => x.kind === 'resume' && x.meta?.resumeId === id && x.parent !== 'trash');
  if (f) { f.trashedFrom = f.parent; f.parent = 'trash'; }
  return ok('Resume deleted.');
}

/** A rough 0..100 "strength" used by the builder's meter. */
export function resumeStrength(s: GameState, d: Pick<ResumeDraft, 'keywords' | 'skills'>): number {
  const kw = Math.min(1, d.keywords.length / 5);
  const sk = d.skills.length ? d.skills.reduce((t, k) => t + Math.min(1, s.skills[k].level / Math.max(4, STAGES[1].mainReq)), 0) / d.skills.length : 0;
  const exp = Math.min(1, (s.career.length + (s.job ? 1 : 0)) / 2);
  const certs = Math.min(1, s.certificates.length / 2);
  return Math.round(100 * (kw * 0.4 + sk * 0.3 + exp * 0.2 + certs * 0.1));
}
