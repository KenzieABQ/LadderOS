import { FOUNDING_CAPITAL } from '../config/economy';
import { PATH_NAMES } from '../config/skills';
import type { Business, CareerPath, GameState, ActionResult } from './types';
import { ok, fail } from './types';
import { clamp, round2, uid, useRng, notify, log } from './util';
import { spend, deposit, charge } from './bank';
import { earnedNetWorth } from './progression';
import { endJob, reachStage, playerStage, experienceFor } from './jobs';
import { STAGES } from '../config/careers';
import { withholding } from './tax';
import { addXp } from './skills';
import { ENERGY, TIME, HEALTH } from '../config/economy';
import { spendTime } from './clock';

export const REGISTRATION_FEE = 2500;
export const STAFF_ROLES = [
  { role: 'Engineer', salary: 1900, effect: 'quality' },
  { role: 'Designer', salary: 1600, effect: 'quality' },
  { role: 'Salesperson', salary: 1500, effect: 'customers' },
  { role: 'Support agent', salary: 950, effect: 'reputation' },
  { role: 'Operations manager', salary: 2400, effect: 'efficiency' },
];
const TICKET: Record<CareerPath, number> = { tech: 32, finance: 55, health: 48, creative: 40, engineering: 70, service: 18 };

export function canFound(s: GameState) {
  const missing: string[] = [];
  if (playerStage(s) < 5) missing.push('Reach career stage 5 first');
  else if (experienceFor(s, 6) < STAGES[5].expDays) missing.push(`${STAGES[5].expDays} days of experience at stage 5 or higher (you: ${experienceFor(s, 6)})`);
  const enw = earnedNetWorth(s);
  if (enw < FOUNDING_CAPITAL) missing.push(`$${FOUNDING_CAPITAL.toLocaleString()} net worth not counting gambling winnings or inheritance (you: $${Math.round(enw).toLocaleString()})`);
  if (!s.flags.permitBusiness) missing.push('A business permit from the Civic Portal');
  return { ok: missing.length === 0, missing };
}

export function foundCompany(s: GameState, name: string, path: CareerPath, capital: number): ActionResult {
  const chk = canFound(s);
  if (!s.businesses.length && !chk.ok) return fail(chk.missing.join('. ') + '.');
  if (s.businesses.length && playerStage(s) < 6) return fail('Grow your first company before starting another.');
  name = name.trim();
  if (name.length < 2) return fail('Choose a company name.');
  if (s.companies.some((c) => c.name.toLowerCase() === name.toLowerCase())) return fail('That name is taken by an existing company.');
  capital = Math.round(capital);
  if (capital < 20000) return fail('Put in at least $20,000 of starting capital.');
  if (!spend(s, capital + REGISTRATION_FEE, `Civic Portal: register ${name} + starting capital`, 'business')) return fail(`You need $${(capital + REGISTRATION_FEE).toLocaleString()} in your main account.`);
  const b: Business = {
    id: uid(s, 'biz'),
    name,
    path,
    founded: s.time.day,
    cash: capital,
    quality: 0.35 + s.skills[pathMain(path)].level / 250,
    price: 1,
    marketing: 400,
    staff: [],
    customers: 40,
    reputation: 0.3 + s.character.reputation * 0.3,
    revenueHistory: [],
    profitHistory: [],
    valuation: capital,
  };
  s.businesses.push(b);
  if (s.job) endJob(s, 'Left to found a company');
  reachStage(s, 6);
  if (s.businesses.length >= 2) reachStage(s, 7);
  if (!s.computer.installed.includes('company')) s.computer.installed.push('company');
  s.flags.founderDraw = s.flags.founderDraw ?? 1500;
  log(s, `Founded ${name} (${PATH_NAMES[path]}).`, 'level');
  notify(s, 'Company registered', `${name} is official. Open Company Console to run it.`, 'level', 'company');
  return ok(`${name} is registered. You are now a founder.`);
}

function pathMain(p: CareerPath) {
  return ({ tech: 'programming', finance: 'analysis', health: 'medicine', creative: 'design', engineering: 'engineering', service: 'sales' } as const)[p];
}

export function hire(s: GameState, bizId: string, role: string): ActionResult {
  const b = s.businesses.find((x) => x.id === bizId);
  const r = STAFF_ROLES.find((x) => x.role === role);
  if (!b || !r) return fail('Unknown.');
  if (b.staff.length >= 40) return fail('Hiring cap reached for now.');
  const skill = useRng(s, (rr) => round2(rr.float(0.4, 0.9)));
  b.staff.push({ role, salary: r.salary, skill });
  return ok(`Hired a ${role.toLowerCase()} (skill ${Math.round(skill * 100)}) at $${r.salary}/week.`);
}

export function fire(s: GameState, bizId: string, index: number): ActionResult {
  const b = s.businesses.find((x) => x.id === bizId);
  if (!b || !b.staff[index]) return fail('Unknown.');
  const st = b.staff.splice(index, 1)[0];
  b.cash -= st.salary * 2;
  return ok(`Let go of a ${st.role.toLowerCase()} (two weeks severance paid).`);
}

export function setBusiness(s: GameState, bizId: string, patch: { price?: number; marketing?: number }): ActionResult {
  const b = s.businesses.find((x) => x.id === bizId);
  if (!b) return fail('Unknown.');
  if (patch.price !== undefined) b.price = clamp(patch.price, 0.6, 1.8);
  if (patch.marketing !== undefined) b.marketing = clamp(Math.round(patch.marketing), 0, 200000);
  return ok('Updated.');
}

export function injectCapital(s: GameState, bizId: string, amount: number): ActionResult {
  const b = s.businesses.find((x) => x.id === bizId);
  if (!b) return fail('Unknown.');
  if (!spend(s, amount, `Capital injection: ${b.name}`, 'business')) return fail('Not enough money.');
  b.cash = round2(b.cash + amount);
  return ok(`Moved $${amount.toLocaleString()} into ${b.name}.`);
}

/** Founder's working day on the company: replaces a work shift. */
export function workOnCompany(s: GameState, bizId: string, score: number): ActionResult {
  const b = s.businesses.find((x) => x.id === bizId);
  if (!b) return fail('Unknown company.');
  if (s.flags.lastShiftDay === s.time.day) return fail('You already put in a full day today.');
  if (s.energy < ENERGY.shift) return fail('Not enough energy.');
  const t = spendTime(s, TIME.durations.shift);
  if (!t.ok) return t;
  s.energy -= ENERGY.shift;
  s.flags.lastShiftDay = s.time.day;
  s.character.health = clamp(s.character.health - HEALTH.shift, 0, 100);
  b.quality = clamp(b.quality + 0.002 + score * 0.004, 0, 1);
  b.reputation = clamp(b.reputation + score * 0.003, 0, 1);
  addXp(s, 'management', 6000 * (0.5 + score));
  addXp(s, pathMain(b.path), 4000 * (0.5 + score));
  return ok(`Productive day at ${b.name}. Product quality ${Math.round(b.quality * 100)}%.`);
}

export function weeklyBusiness(s: GameState) {
  for (const b of s.businesses) {
    const eng = b.staff.filter((x) => x.role === 'Engineer' || x.role === 'Designer');
    const sales = b.staff.filter((x) => x.role === 'Salesperson');
    const support = b.staff.filter((x) => x.role === 'Support agent');
    const ops = b.staff.filter((x) => x.role === 'Operations manager');
    b.quality = clamp(b.quality + eng.reduce((t, x) => t + x.skill * 0.006, 0) - 0.004, 0.05, 1);
    b.reputation = clamp(b.reputation + support.reduce((t, x) => t + x.skill * 0.004, 0) + (b.quality - 0.5) * 0.01 - 0.003, 0, 1);
    const boom = s.boom[b.path];
    const rivalDrag = b.path === 'engineering' || b.path === 'tech' ? 0.92 : 1;
    const demand = (40 + Math.sqrt(b.marketing) * 6 + sales.reduce((t, x) => t + x.skill * 55, 0)) * (0.4 + b.quality) * (0.5 + b.reputation) * boom * rivalDrag * Math.pow(1 / b.price, 1.3);
    const noise = useRng(s, (r) => r.float(0.88, 1.12));
    b.customers = Math.round(b.customers * 0.55 + demand * 0.45 * noise * Math.min(2, 1 + (s.time.day - b.founded) / 600));
    const revenue = round2(b.customers * TICKET[b.path] * b.price);
    const efficiency = 1 - Math.min(0.25, ops.length * 0.06);
    const salaries = b.staff.reduce((t, x) => t + x.salary, 0);
    const overhead = round2((600 + b.customers * TICKET[b.path] * 0.28) * efficiency);
    const draw = Number(s.flags.founderDraw ?? 0) / Math.max(1, s.businesses.length);
    const costs = round2(salaries + b.marketing + overhead + draw);
    const profit = round2(revenue - costs);
    b.cash = round2(b.cash + profit);
    b.revenueHistory.push(revenue);
    b.profitHistory.push(profit);
    if (b.revenueHistory.length > 104) { b.revenueHistory.shift(); b.profitHistory.shift(); }
    // a young company is worth little more than its cash: weeks it has not traded yet count as zero profit
    const avgProfit = b.profitHistory.slice(-8).reduce((a, c) => a + c, 0) / 8;
    b.valuation = round2(Math.max(b.cash * 0.8, b.cash + Math.max(0, avgProfit) * 52 * 3 + revenue * 4));
    if (draw > 0) {
      const w = withholding(draw);
      deposit(s, round2(draw - w.income - w.social), `Founder salary: ${b.name}`, 'business');
      s.taxYear.income = round2(s.taxYear.income + draw);
      s.taxYear.withheld = round2(s.taxYear.withheld + w.income);
      s.stats.businessIncome = round2(s.stats.businessIncome + draw);
      s.stats.totalEarned = round2(s.stats.totalEarned + draw);
    }
    if (b.cash < 0) {
      notify(s, `${b.name} is out of cash`, 'Cut costs, raise prices, or inject capital. Negative cash is covered from your personal account.', 'bad', 'company');
      charge(s, -b.cash, `Covering ${b.name} shortfall`, 'business');
      b.cash = 0;
    }
  }
  if (s.businesses.length >= 2 || s.businesses.some((b) => b.valuation >= 5_000_000)) {
    s.flags.empire = true;
    reachStage(s, 7);
  }
}

export function withdrawDividend(s: GameState, bizId: string, amount: number): ActionResult {
  const b = s.businesses.find((x) => x.id === bizId);
  if (!b) return fail('Unknown.');
  amount = Math.round(amount);
  if (amount <= 0 || amount > b.cash) return fail('Not enough company cash.');
  b.cash -= amount;
  const tax = round2(amount * 0.2);
  deposit(s, amount - tax, `Dividend from ${b.name} (20% tax withheld)`, 'business');
  s.taxYear.withheld = round2(s.taxYear.withheld + tax);
  s.taxYear.income = round2(s.taxYear.income + amount);
  s.stats.businessIncome = round2(s.stats.businessIncome + amount);
  return ok(`Paid yourself a $${amount.toLocaleString()} dividend.`);
}

export function acquisitionPrice(s: GameState, companyId: string) {
  const c = s.companies.find((x) => x.id === companyId)!;
  const base = c.size === 'small' ? 600000 : c.size === 'mid' ? 4500000 : 60000000;
  return Math.round(base * (0.7 + c.reputation));
}

export function acquire(s: GameState, companyId: string): ActionResult {
  if (!s.businesses.length) return fail('You need your own company to acquire another.');
  const c = s.companies.find((x) => x.id === companyId);
  if (!c) return fail('Unknown company.');
  if (s.businesses.some((b) => b.name === c.name)) return fail('You already own it.');
  const price = acquisitionPrice(s, companyId);
  const lead = s.businesses[0];
  const fromCompany = Math.min(lead.cash, price);
  const rest = price - fromCompany;
  if (rest > 0 && !spend(s, rest, `Acquisition: ${c.name}`, 'business')) return fail(`You need $${price.toLocaleString()} between ${lead.name}'s cash and your own account.`);
  lead.cash -= fromCompany;
  const staffN = c.size === 'small' ? 4 : c.size === 'mid' ? 12 : 30;
  const staff = Array.from({ length: staffN }, (_, i) => ({ ...STAFF_ROLES[i % STAFF_ROLES.length], skill: 0.6 })).map((x) => ({ role: x.role, salary: x.salary, skill: x.skill }));
  s.businesses.push({ id: uid(s, 'biz'), name: c.name, path: c.path, founded: s.time.day, cash: Math.round(price * 0.05), quality: 0.5 + c.reputation * 0.3, price: 1, marketing: 2000, staff, customers: c.size === 'small' ? 300 : c.size === 'mid' ? 1800 : 9000, reputation: c.reputation, revenueHistory: [], profitHistory: [], acquired: true, valuation: price });
  s.flags.empire = true;
  reachStage(s, 7);
  log(s, `Acquired ${c.name} for $${price.toLocaleString()}.`, 'level');
  return ok(`You acquired ${c.name}.`);
}
