// Four simulated players for the balance bot. Each knob is a habit a real person has:
// how often they really play, how well they do the mini-tasks and interviews, and how they treat money.
import type { CareerPath, Education, Strength } from '../src/engine/types';

export interface Profile {
  id: 'casual' | 'regular' | 'optimiser' | 'gambler';
  label: string;
  education: Education;
  strength: Strength;
  /** Chance on any day of a full session (shift + study + applications). Otherwise: shift only. */
  engaged: number;
  /** Chance on any day of not playing at all: the day is slept through. */
  skip: number;
  /** Mini-task score: mean and spread. */
  task: number;
  taskSd: number;
  /** Usual bedtime (minutes after midnight; 1440+ is after midnight), and how often they stay up 90 minutes later. */
  bedtime: number;
  lateNights: number;
  /** Raw interview and exam scores. */
  interview: number;
  exam: number;
  /** Tailors the resume to each listing and writes a cover letter. */
  tailor: boolean;
  appsPerDay: number;
  maxPending: number;
  /** Only applies when the skill match is at least this. */
  minMatch: number;
  /** Courses taken at the same time. */
  courses: number;
  /** Gigs on a day without a shift. */
  gigsOff: number;
  overtime: boolean;
  /** Share of spare money put into the index fund each week. */
  invest: number;
  /** Weeks of living costs kept as a cash buffer. */
  bufferWeeks: number;
  housing: 'eager' | 'normal' | 'frugal';
  /** Counter-offer size when an offer arrives and a job is already held. */
  negotiate: number;
  /** Changes jobs only for this much more pay. */
  hopMargin: number;
  /** Share of the daily stake limit played at the casinos (0 = never gambles). */
  gamble: number;
  /** Founds a company once allowed. */
  found: boolean;
  /** Buys interview gear, a desk and similar upgrades. */
  gear: boolean;
}

export const PROFILES: Profile[] = [
  {
    id: 'casual', label: 'Casual', education: 'highschool', strength: 'people',
    engaged: 0.45, skip: 0.1, task: 0.56, taskSd: 0.1, bedtime: 23 * 60 + 30, lateNights: 0.2, interview: 0.55, exam: 0.68,
    tailor: false, appsPerDay: 1, maxPending: 3, minMatch: 0.8, courses: 1, gigsOff: 0, overtime: false,
    invest: 0, bufferWeeks: 2, housing: 'eager', negotiate: 0, hopMargin: 0.15, gamble: 0, found: false, gear: false,
  },
  {
    id: 'regular', label: 'Regular', education: 'college', strength: 'numbers',
    engaged: 0.85, skip: 0.02, task: 0.7, taskSd: 0.08, bedtime: 23 * 60, lateNights: 0.08, interview: 0.68, exam: 0.76,
    tailor: true, appsPerDay: 2, maxPending: 5, minMatch: 0.85, courses: 1, gigsOff: 1, overtime: false,
    invest: 0.5, bufferWeeks: 4, housing: 'normal', negotiate: 0.05, hopMargin: 0.1, gamble: 0, found: true, gear: true,
  },
  {
    id: 'optimiser', label: 'Optimiser', education: 'bachelor', strength: 'tinkerer',
    engaged: 1, skip: 0, task: 0.88, taskSd: 0.05, bedtime: 22 * 60 + 30, lateNights: 0, interview: 0.82, exam: 0.88,
    tailor: true, appsPerDay: 3, maxPending: 8, minMatch: 0.8, courses: 2, gigsOff: 2, overtime: true,
    invest: 0.8, bufferWeeks: 3, housing: 'frugal', negotiate: 0.08, hopMargin: 0.05, gamble: 0, found: true, gear: true,
  },
  {
    id: 'gambler', label: 'Heavy gambler', education: 'college', strength: 'caregiver',
    engaged: 0.7, skip: 0.04, task: 0.64, taskSd: 0.09, bedtime: 23 * 60 + 30, lateNights: 0.25, interview: 0.62, exam: 0.72,
    tailor: true, appsPerDay: 1, maxPending: 4, minMatch: 0.85, courses: 1, gigsOff: 0, overtime: false,
    invest: 0, bufferWeeks: 1, housing: 'normal', negotiate: 0, hopMargin: 0.1, gamble: 1, found: false, gear: false,
  },
];

/** Career path each profile follows in a run; the runner also rotates paths to cover all six. */
export const DEFAULT_PATH: Record<Profile['id'], CareerPath> = { casual: 'service', regular: 'finance', optimiser: 'tech', gambler: 'health' };
