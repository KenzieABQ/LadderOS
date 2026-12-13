import { TAX_BRACKETS, SOCIAL_RATE, LATE_FILING_FINE, CAPITAL_GAINS_RATE, TIME } from '../config/economy';
import type { GameState, ActionResult } from './types';
import { ok, fail } from './types';
import { round2, notify, log } from './util';
import { charge, deposit } from './bank';
import { yearOf } from './calendar';
import { sendMail } from './mail';
import { addFile } from './files';

/** Yearly progressive income tax for an amount. */
export function incomeTax(annual: number): number {
  let tax = 0;
  let prev = 0;
  for (const [upTo, rate] of TAX_BRACKETS) {
    if (annual > prev) tax += (Math.min(annual, upTo) - prev) * rate;
    prev = upTo;
  }
  return round2(tax);
}

/** Tax withheld from one week's gross pay (annualised). */
export function withholding(weeklyGross: number): { income: number; social: number } {
  const weeks = TIME.year / 7;
  const annual = weeklyGross * weeks;
  return { income: round2(incomeTax(annual) / weeks), social: round2(weeklyGross * SOCIAL_RATE) };
}

export function marginalRate(annual: number): number {
  let prev = 0;
  for (const [upTo, rate] of TAX_BRACKETS) {
    if (annual <= upTo) return rate;
    prev = upTo;
  }
  return prev ? TAX_BRACKETS[TAX_BRACKETS.length - 1][1] : 0;
}

/** Compute what the player owes (positive) or is refunded (negative) for the closed tax year. */
export function taxReturn(s: GameState) {
  const income = s.taxYear.income;
  const due = incomeTax(income) + Math.max(0, s.taxYear.gains) * CAPITAL_GAINS_RATE;
  const balance = round2(due - s.taxYear.withheld);
  return { income, due: round2(due), withheld: s.taxYear.withheld, balance, gains: s.taxYear.gains };
}

/** Called at the end of each in-game year: freeze the year, open filing season. */
export function closeTaxYear(s: GameState) {
  const r = taxReturn(s);
  s.flags.taxDue = JSON.stringify({ year: yearOf(s.time.day) - 1, ...r, deadline: s.time.day + 30 });
  s.taxYear.income = 0;
  s.taxYear.withheld = 0;
  s.taxYear.gains = 0;
  sendMail(s, {
    from: 'no-reply@civic.gov.ph',
    fromName: 'Civic Portal',
    subject: 'Your yearly tax return is ready to file',
    body: `Your tax return for last year is ready on the Civic Portal (civic.gov.ph/tax).\n\nTaxable income: $${r.income.toLocaleString()}\nTax withheld by employers: $${r.withheld.toLocaleString()}\n\nFile within 30 days to avoid a $${LATE_FILING_FINE} late-filing fine. ${r.balance < 0 ? 'Good news: you are likely due a refund.' : r.balance > 0 ? 'You may owe additional tax.' : ''}`,
    category: 'bill',
    actions: [{ id: 'open', label: 'Open Civic Portal', kind: 'open_url', payload: 'civic.gov.ph/tax', tone: 'primary' }],
  });
}

export function fileTaxes(s: GameState, deductions = 0): ActionResult {
  if (!s.flags.taxDue) return fail('Nothing to file right now. Returns open at the start of each year.');
  const t = JSON.parse(String(s.flags.taxDue)) as { year: number; income: number; due: number; withheld: number; balance: number; deadline: number };
  deductions = Math.min(Math.max(0, deductions), educationCredit(s, t.year));
  const balance = round2(t.balance - deductions);
  if (balance > 0) charge(s, balance, `Civic Portal: income tax ${t.year}`, 'tax');
  else if (balance < 0) deposit(s, -balance, `Civic Portal: tax refund ${t.year}`, 'tax');
  s.taxYear.history.push({ year: t.year, income: t.income, tax: t.due, refund: -balance, filedDay: s.time.day });
  s.taxYear.filedYear = t.year;
  delete s.flags.taxDue;
  addFile(s, `Tax return ${t.year}.pdf`, 'documents', 'pdf', `CIVIC PORTAL – TAX RETURN ${t.year}\n\nIncome: $${t.income}\nTax due: $${t.due}\nWithheld: $${t.withheld}\nDeductions: $${deductions}\n${balance >= 0 ? 'Paid' : 'Refunded'}: $${Math.abs(balance)}`);
  log(s, `Filed taxes for year ${t.year}.`, 'money');
  return ok(balance > 0 ? `Filed. You paid $${balance.toFixed(2)}.` : balance < 0 ? `Filed. Refund of $${(-balance).toFixed(2)} is on its way.` : 'Filed. Nothing owed.');
}

export function checkTaxDeadline(s: GameState) {
  if (!s.flags.taxDue) return;
  const t = JSON.parse(String(s.flags.taxDue)) as { deadline: number; fined?: boolean };
  if (s.time.day > t.deadline && !t.fined) {
    charge(s, LATE_FILING_FINE, 'Civic Portal: late filing fine', 'tax');
    s.flags.taxDue = JSON.stringify({ ...JSON.parse(String(s.flags.taxDue)), fined: true });
    s.flags.fines = ((s.flags.fines as number) || 0) + 1;
    notify(s, 'Late filing fine', `You missed the tax deadline. A $${LATE_FILING_FINE} fine was charged. File now on the Civic Portal.`, 'bad', 'browser', 'civic.gov.ph/tax');
  }
}

/** Course fees paid during a tax year can be claimed back at 20%, up to $1,000. */
export function educationCredit(s: GameState, year: number): number {
  const from = (year - 1) * TIME.year + 1;
  const to = year * TIME.year;
  const spent = s.transactions.filter((t) => t.category === 'education' && t.amount < 0 && t.day >= from && t.day <= to).reduce((a, t) => a - t.amount, 0);
  return round2(Math.min(1000, spent * 0.2));
}

/** The return waiting to be filed, if any. */
export function pendingReturn(s: GameState) {
  if (!s.flags.taxDue) return null;
  return JSON.parse(String(s.flags.taxDue)) as { year: number; income: number; due: number; withheld: number; balance: number; gains: number; deadline: number; fined?: boolean };
}
