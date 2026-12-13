import type { CareerPath, SkillId } from '../engine/types';

export const SKILLS: Record<SkillId, { name: string; path: CareerPath | 'general'; desc: string }> = {
  programming: { name: 'Programming', path: 'tech', desc: 'Writing and debugging code.' },
  systems: { name: 'Systems & IT', path: 'tech', desc: 'Networks, servers and support.' },
  accounting: { name: 'Accounting', path: 'finance', desc: 'Ledgers, reconciliation and reporting.' },
  analysis: { name: 'Financial Analysis', path: 'finance', desc: 'Models, forecasts and valuation.' },
  patientCare: { name: 'Patient Care', path: 'health', desc: 'Bedside care and triage.' },
  medicine: { name: 'Medical Knowledge', path: 'health', desc: 'Clinical knowledge and procedures.' },
  design: { name: 'Design', path: 'creative', desc: 'Layout, colour and visual systems.' },
  writing: { name: 'Writing', path: 'creative', desc: 'Copy, editing and storytelling.' },
  engineering: { name: 'Engineering', path: 'engineering', desc: 'Calculation, drafting and systems design.' },
  mechanics: { name: 'Technical Trades', path: 'engineering', desc: 'Tools, wiring and maintenance.' },
  customerService: { name: 'Customer Service', path: 'service', desc: 'Helping customers quickly and kindly.' },
  sales: { name: 'Sales', path: 'service', desc: 'Pitching, closing and account growth.' },
  management: { name: 'Management', path: 'general', desc: 'Running people, budgets and projects.' },
  communication: { name: 'Communication', path: 'general', desc: 'Interviews, meetings and presentations.' },
  negotiation: { name: 'Negotiation', path: 'general', desc: 'Salary talks, haggling and deals.' },
};

export const SKILL_IDS = Object.keys(SKILLS) as SkillId[];

export const MAX_SKILL = 100;

/** XP needed to go from level L to L+1: X(L) = floor(100 * L^1.8). */
export function xpForLevel(level: number): number {
  return Math.floor(100 * Math.pow(level, 1.8));
}

/** Total XP from level 1 to `level`. */
export function totalXpToLevel(level: number): number {
  let t = 0;
  for (let l = 1; l < level; l++) t += xpForLevel(l);
  return t;
}

/** Fraction of XP kept in related skills when switching career paths. */
export const RELATED_SKILL_SHARE = 0.25;

export const PATH_SKILLS: Record<CareerPath, [SkillId, SkillId]> = {
  tech: ['programming', 'systems'],
  finance: ['accounting', 'analysis'],
  health: ['patientCare', 'medicine'],
  creative: ['design', 'writing'],
  engineering: ['engineering', 'mechanics'],
  service: ['customerService', 'sales'],
};

export const PATH_NAMES: Record<CareerPath, string> = {
  tech: 'Technology',
  finance: 'Finance',
  health: 'Healthcare',
  creative: 'Creative',
  engineering: 'Engineering & Energy',
  service: 'Service & Business',
};

export const PATH_COLORS: Record<CareerPath, string> = {
  tech: '#5b8cff',
  finance: '#22b07d',
  health: '#ef5d7a',
  creative: '#c074ff',
  engineering: '#f0a030',
  service: '#2fb9c9',
};
