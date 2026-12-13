// Civic Portal services: job-seeker allowance, debt relief, permits, fines.
// These are the safety nets that keep any run recoverable.
import { CIVIC, CREDIT, TIME } from '../config/economy';
import type { GameState, ActionResult } from './types';
import { ok, fail } from './types';
import { clamp, round2, uid, log, notify } from './util';
import { deposit, spend, cashTotal, primary } from './bank';
import { playerStage, currentStage } from './jobs';
import { sendMail } from './mail';
import { addFile } from './files';
import { fmtDate } from './calendar';

const weekIndex = (day: number) => Math.floor((day - 1) / TIME.week);
const yearIndex = (day: number) => Math.floor((day - 1) / TIME.year);

export function recentApplications(s: GameState, days = 7) {
  return s.applications.filter((a) => a.day > s.time.day - days).length;
}

/** Weeks of allowance already paid in the current in-game year. */
export function allowanceWeeksUsed(s: GameState) {
  const year = yearIndex(s.time.day);
  return Number(s.flags['allowance_y' + year] || 0);
}

export function allowanceStatus(s: GameState) {
  const missing: string[] = [];
  if (s.job) missing.push('You have a job. The allowance is for people between jobs.');
  if (s.businesses.length) missing.push('Company owners cannot claim.');
  const apps = recentApplications(s);
  if (apps < CIVIC.allowanceMinApps) missing.push(`Send at least ${CIVIC.allowanceMinApps} job applications in the last 7 days (you: ${apps}).`);
  if (allowanceWeeksUsed(s) >= CIVIC.allowanceMaxWeeks) missing.push(`You have used all ${CIVIC.allowanceMaxWeeks} weeks for this year.`);
  if (Number(s.flags.allowanceWeek ?? -1) === weekIndex(s.time.day)) missing.push('Already claimed this week. Claim again next week.');
  return { eligible: missing.length === 0, missing, amount: CIVIC.allowanceWeekly };
}

export function claimAllowance(s: GameState): ActionResult {
  const st = allowanceStatus(s);
  if (!st.eligible) return fail(st.missing[0]);
  deposit(s, st.amount, 'Civic Portal: job-seeker allowance', 'income');
  s.flags.allowanceWeek = weekIndex(s.time.day);
  s.flags['allowance_y' + yearIndex(s.time.day)] = allowanceWeeksUsed(s) + 1;
  s.stats.allowanceClaims = (s.stats.allowanceClaims ?? 0) + 1;
  log(s, `Claimed job-seeker allowance ($${st.amount}).`, 'money');
  return ok(`$${st.amount} paid into your main account. Keep applying: you can claim once a week.`);
}

/** Consumer debt the relief plan can take over (not mortgages, not student loans). */
export function reliefDebt(s: GameState) {
  const overdraft = round2(s.accounts.reduce((t, a) => t + Math.max(0, -a.balance), 0));
  const cards = round2(s.cards.reduce((t, c) => t + c.balance, 0));
  const loans = round2(s.loans.filter((l) => l.bank !== 'gov' && (l.kind === 'personal' || l.kind === 'auto')).reduce((t, l) => t + l.balance, 0));
  return { overdraft, cards, loans, total: round2(overdraft + cards + loans) };
}

export function reliefStatus(s: GameState) {
  const d = reliefDebt(s);
  const missing: string[] = [];
  if (d.total < CIVIC.reliefMinDebt) missing.push(`At least $${CIVIC.reliefMinDebt} of overdraft, card or personal loan debt (you: $${Math.round(d.total)}).`);
  if (cashTotal(s) - Math.min(0, cashTotal(s)) > CIVIC.reliefMaxCash) missing.push(`Savings under $${CIVIC.reliefMaxCash} (the plan is for people who cannot pay).`);
  const last = Number(s.flags.reliefDay ?? -9999);
  if (s.time.day - last < TIME.year) missing.push(`One plan per year. Next possible on ${fmtDate(last + TIME.year)}.`);
  if (s.loans.some((l) => l.bank === 'gov' && l.kind === 'personal')) missing.push('Finish your current relief plan first.');
  const weekly = round2(Math.max(CIVIC.reliefMinWeekly, d.total / CIVIC.reliefWeeks));
  return { eligible: missing.length === 0, missing, debt: d, weekly };
}

/** Government takes over overdraft, card and personal-loan debt at 0% interest. Credit score takes a hit. */
export function applyRelief(s: GameState): ActionResult {
  const st = reliefStatus(s);
  if (!st.eligible) return fail(st.missing[0]);
  const d = st.debt;
  for (const a of s.accounts) if (a.balance < 0) deposit(s, -a.balance, 'Civic Portal: debt relief (overdraft cleared)', 'loan', a.id);
  for (const c of s.cards) c.balance = 0;
  s.loans = s.loans.filter((l) => !(l.bank !== 'gov' && (l.kind === 'personal' || l.kind === 'auto')));
  s.loans.push({ id: uid(s, 'ln'), bank: 'gov', kind: 'personal', principal: d.total, balance: d.total, apr: 0, weeklyPayment: st.weekly, startDay: s.time.day, missed: 0 });
  s.creditScore = clamp(s.creditScore - CIVIC.reliefCreditHit, CREDIT.min, CREDIT.max);
  s.flags.reliefDay = s.time.day;
  const letter = `CIVIC PORTAL — DEBT RELIEF PLAN\n\nName: ${s.character.name}\nStart: ${fmtDate(s.time.day, true)}\n\nDebt taken over: $${d.total.toFixed(2)}\n  Overdraft: $${d.overdraft.toFixed(2)}\n  Credit cards: $${d.cards.toFixed(2)}\n  Personal and auto loans: $${d.loans.toFixed(2)}\n\nInterest: 0%\nWeekly payment: $${st.weekly.toFixed(2)}, taken automatically with your bills.\n\nYour credit score was lowered by ${CIVIC.reliefCreditHit} points. It recovers as you pay on time.`;
  addFile(s, 'Debt relief plan.pdf', 'documents', 'pdf', letter);
  sendMail(s, { from: 'relief@civic.gov.ph', fromName: 'Civic Portal', subject: 'Your debt relief plan is active', body: letter + '\n\nA copy is in Files › Documents.', category: 'bill' });
  log(s, `Entered a debt relief plan ($${Math.round(d.total)} at 0%).`, 'money');
  notify(s, 'Debt relief plan active', `$${Math.round(d.total)} consolidated at 0%. $${st.weekly.toFixed(2)} per week.`, 'info', 'browser', 'civic.gov.ph/relief');
  return ok(`Plan approved. $${d.total.toFixed(2)} consolidated at 0% interest, $${st.weekly.toFixed(2)} per week.`);
}

export function permitStatus(s: GameState) {
  const missing: string[] = [];
  const stage = Math.max(playerStage(s), currentStage(s));
  if (stage < CIVIC.permitStage) missing.push(`Career stage ${CIVIC.permitStage} (you: ${stage}).`);
  if (s.flags.taxDue) missing.push('File your outstanding tax return first.');
  if (primary(s).balance < CIVIC.permitFee) missing.push(`$${CIVIC.permitFee} application fee in your main account.`);
  return { eligible: missing.length === 0 && !s.flags.permitBusiness, missing, has: !!s.flags.permitBusiness };
}

export function applyPermit(s: GameState): ActionResult {
  if (s.flags.permitBusiness) return fail('You already hold a business permit.');
  const st = permitStatus(s);
  if (!st.eligible) return fail(st.missing[0]);
  if (!spend(s, CIVIC.permitFee, 'Civic Portal: business permit fee', 'tax')) return fail('Not enough money.');
  s.flags.permitBusiness = true;
  addFile(s, 'Business permit.pdf', 'documents', 'pdf', `PORT HALDEN BUSINESS PERMIT\n\nHolder: ${s.character.name}\nIssued: ${fmtDate(s.time.day, true)}\nPermit no. BP-${s.seed % 100000}-${s.time.day}`);
  log(s, 'Got a business permit.', 'level');
  return ok('Permit granted. It is saved in Files › Documents.');
}

/** Fines and government charges, newest first. */
export function governmentCharges(s: GameState) {
  return s.transactions.filter((t) => t.amount < 0 && (/fine/i.test(t.desc) || /Civic Portal/.test(t.desc))).slice().reverse();
}
