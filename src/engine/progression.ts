import { MONEY_MILESTONES, MILESTONE_UNLOCKS } from '../config/economy';
import { STAGES } from '../config/careers';
import { SKILLS } from '../config/skills';
import type { GameState, Goal, SkillId } from './types';
import { cashTotal } from './bank';
import { portfolioValue } from './market';
import { round2, uid, notify, log, useRng, clamp } from './util';
import { deposit } from './bank';
import { addXp } from './skills';
import { currentStage, playerStage } from './jobs';
import { JOB_BY_ID } from '../config/careers';

export function assetsBreakdown(s: GameState) {
  const cash = cashTotal(s);
  const investments = portfolioValue(s);
  const casino = round2(Object.values(s.casino).reduce((t, a) => t + a.wallet + a.pending.reduce((x, p) => x + p.amount, 0), 0));
  const home = s.housing.owned ? s.housing.value ?? 0 : 0;
  const vehicle = s.vehicle?.value ?? 0;
  const items = round2(s.items.reduce((t, i) => t + i.value, 0));
  const business = round2(s.businesses.reduce((t, b) => t + b.valuation, 0));
  const loans = round2(s.loans.reduce((t, l) => t + l.balance, 0));
  const cards = round2(s.cards.reduce((t, c) => t + c.balance, 0));
  return { cash, investments, casino, home, vehicle, items, business, loans, cards };
}

/** Net worth = assets minus debts. */
export function netWorth(s: GameState): number {
  const b = assetsBreakdown(s);
  return round2(b.cash + b.investments + b.casino + b.home + b.vehicle + b.items + b.business - b.loans - b.cards);
}

/** Net worth that excludes gambling profit, inheritance and money other players sent (used for gates that only your own work may unlock). */
export function earnedNetWorth(s: GameState): number {
  return round2(netWorth(s) - Math.max(0, s.stats.gamblingNet) - (s.stats.inherited ?? 0) - Math.max(0, s.stats.giftsNet ?? 0));
}

export function checkMilestones(s: GameState) {
  s.stats.maxNetWorth = Math.max(s.stats.maxNetWorth, netWorth(s));
  // gambling profit never unlocks anything
  const nw = earnedNetWorth(s);
  for (const m of MONEY_MILESTONES) {
    if (nw >= m && !s.milestones.some((x) => x.amount === m)) {
      s.milestones.push({ amount: m, day: s.time.day });
      notify(s, `Milestone: $${m.toLocaleString()} net worth`, `Unlocked: ${MILESTONE_UNLOCKS[m]}`, 'level', 'goals');
      log(s, `Reached $${m.toLocaleString()} net worth.`, 'level');
      if (m === 1000) s.flags.wp_firstlight = true;
      if (m === 5000) s.flags.theme_moss = true;
      if (m === 10000) s.flags.brokerInvite = true;
      if (m === 25000) { s.flags.wp_harbour = true; for (const c of s.cards) c.limit = Math.round(c.limit * 1.5); }
      if (m === 50000) s.flags.theme_brass = true;
      if (m === 100000) s.flags.wp_aurora = true;
      if (m === 1000000) s.flags.theme_gold = true;
      if (m === 10000000) s.flags.wp_constellation = true;
    }
  }
}

export function nextMilestone(s: GameState) {
  return MONEY_MILESTONES.find((m) => !s.milestones.some((x) => x.amount === m)) ?? null;
}

// ---------------------------------------------------------------- goals
interface GoalTemplate {
  kind: string;
  text: (n: number) => string;
  target: (s: GameState) => number;
  base: (s: GameState) => number; // stat baseline at creation
  value: (s: GameState) => number;
  reward: (s: GameState) => number;
  when?: (s: GameState) => boolean;
}

const stageOf = (s: GameState) => Math.max(currentStage(s), playerStage(s));
const payScale = (s: GameState) => STAGES[Math.min(5, stageOf(s) - 1)].pay;

const TEMPLATES: GoalTemplate[] = [
  { kind: 'shifts', text: (n) => `Work ${n} shifts`, target: (s) => (s.job && JOB_BY_ID[s.job.titleId].partTime ? 3 : 5), base: (s) => s.stats.shifts, value: (s) => s.stats.shifts, reward: (s) => Math.round(payScale(s) * 0.25), when: (s) => !!s.job },
  { kind: 'apps', text: (n) => `Send ${n} job applications`, target: () => 3, base: (s) => s.stats.applications, value: (s) => s.stats.applications, reward: (s) => Math.round(payScale(s) * 0.15) },
  { kind: 'sessions', text: (n) => `Complete ${n} course sessions`, target: () => 3, base: (s) => (s.flags.sessionsTotal as number) || 0, value: (s) => (s.flags.sessionsTotal as number) || 0, reward: (s) => Math.round(payScale(s) * 0.2), when: (s) => stageOf(s) >= 2 },
  { kind: 'gigs', text: (n) => `Finish ${n} gigs on QuickShift`, target: () => 2, base: (s) => s.stats.gigs, value: (s) => s.stats.gigs, reward: (s) => Math.round(payScale(s) * 0.12), when: (s) => stageOf(s) <= 3 },
  { kind: 'save', text: (n) => `Grow your bank balance by $${n.toLocaleString()}`, target: (s) => Math.max(50, Math.round(payScale(s) * 1.2 / 10) * 10), base: (s) => cashTotal(s), value: (s) => cashTotal(s), reward: (s) => Math.round(payScale(s) * 0.2) },
  { kind: 'interviews', text: (n) => `Attend ${n} interview${n > 1 ? 's' : ''}`, target: () => 1, base: (s) => s.stats.interviews, value: (s) => s.stats.interviews, reward: (s) => Math.round(payScale(s) * 0.2), when: (s) => s.applications.some((a) => a.status === 'pending') },
  { kind: 'earn', text: (n) => `Earn $${n.toLocaleString()} gross`, target: (s) => Math.round(payScale(s) * 4 / 10) * 10, base: (s) => s.stats.totalEarned, value: (s) => s.stats.totalEarned, reward: (s) => Math.round(payScale(s) * 0.25) },
  { kind: 'project', text: () => 'Work on your portfolio project twice', target: () => 2, base: (s) => (s.flags.projectSessions as number) || 0, value: (s) => (s.flags.projectSessions as number) || 0, reward: (s) => Math.round(payScale(s) * 0.25), when: (s) => stageOf(s) >= 2 && s.items.some((i) => i.category === 'computer') },
  { kind: 'invest', text: (n) => `Hold $${n.toLocaleString()} in investments`, target: (s) => Math.round(payScale(s) * 3 / 50) * 50, base: () => 0, value: (s) => portfolioValue(s), reward: (s) => Math.round(payScale(s) * 0.2), when: (s) => !!s.flags.brokerOpen },
];

function makeGoal(s: GameState, t: GoalTemplate, scope: Goal['scope']): Goal & { base: number } {
  const target = t.target(s) * (scope === 'season' ? 8 : 1);
  return { id: uid(s, 'g'), text: t.text(target), kind: t.kind, target, progress: 0, reward: t.reward(s) * (scope === 'season' ? 6 : 1), done: false, claimed: false, scope, base: t.base(s) };
}

export function newWeeklyGoals(s: GameState) {
  s.goals = s.goals.filter((g) => g.scope !== 'weekly' || (g.done && !g.claimed));
  const pool = TEMPLATES.filter((t) => !t.when || t.when(s));
  const picks = useRng(s, (r) => r.sample(pool, 3));
  for (const t of picks) s.goals.push(makeGoal(s, t, 'weekly'));
}

export function newSeasonGoals(s: GameState) {
  s.goals = s.goals.filter((g) => g.scope !== 'season' || (g.done && !g.claimed));
  const stage = stageOf(s);
  const nw = netWorth(s);
  const target = Math.max(1000, Math.round((nw + payScale(s) * 40) / 500) * 500);
  s.goals.push({ id: uid(s, 'g'), text: `Reach $${target.toLocaleString()} net worth this season`, kind: 'networth', target, progress: 0, reward: Math.round(payScale(s) * 2), done: false, claimed: false, scope: 'season' });
  if (stage < 6) s.goals.push({ id: uid(s, 'g'), text: `Reach career stage ${stage + 1} (${STAGES[stage].name})`, kind: 'stage', target: stage + 1, progress: stage, reward: Math.round(payScale(s) * 3), done: false, claimed: false, scope: 'season' });
  const main = mainSkill(s);
  const lvl = s.skills[main].level;
  s.goals.push({ id: uid(s, 'g'), text: `Get ${SKILLS[main].name} to level ${lvl + 4}`, kind: 'skill', target: lvl + 4, progress: lvl, reward: Math.round(payScale(s) * 1.5), done: false, claimed: false, scope: 'season', xpSkill: main });
}

export function mainSkill(s: GameState): SkillId {
  if (s.job) return JOB_BY_ID[s.job.titleId].main;
  let best: SkillId = 'customerService';
  for (const k of Object.keys(s.skills) as SkillId[]) if (s.skills[k].level > s.skills[best].level && k !== 'communication') best = k;
  return best;
}

export function updateGoals(s: GameState) {
  for (const g of s.goals as (Goal & { base?: number })[]) {
    if (g.done) continue;
    if (g.kind === 'networth') g.progress = Math.max(0, Math.round(earnedNetWorth(s)));
    else if (g.kind === 'stage') g.progress = stageOf(s);
    else if (g.kind === 'skill' && g.xpSkill) g.progress = s.skills[g.xpSkill].level;
    else if (g.kind === 'story') continue;
    else {
      const t = TEMPLATES.find((x) => x.kind === g.kind);
      if (t) g.progress = round2(Math.max(0, t.value(s) - (t.kind === 'invest' ? 0 : g.base ?? 0)));
    }
    if (g.progress >= g.target) {
      g.done = true;
      notify(s, 'Goal complete', `${g.text}. Claim $${g.reward} in Goals.`, 'good', 'goals');
    }
  }
}

export function claimGoal(s: GameState, id: string) {
  const g = s.goals.find((x) => x.id === id);
  if (!g || !g.done || g.claimed) return { ok: false, message: 'Nothing to claim.' };
  g.claimed = true;
  if (g.reward > 0) deposit(s, g.reward, `Goal reward: ${g.text}`, 'other');
  addXp(s, mainSkill(s), 200 + g.reward, true);
  s.flags.goalsClaimed = ((s.flags.goalsClaimed as number) || 0) + 1;
  return { ok: true, message: `Claimed $${g.reward}.` };
}

// ---------------------------------------------------------------- achievements
export interface Achievement {
  id: string;
  name: string;
  desc: string;
  secret?: boolean;
  check: (s: GameState) => boolean;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first_job', name: 'Foot in the Door', desc: 'Get your first job.', check: (s) => !!s.job || s.career.length > 0 },
  { id: 'first_pay', name: 'Payday', desc: 'Receive your first payslip.', check: (s) => s.files.some((f) => f.kind === 'payslip') },
  { id: 'rent_paid', name: 'Roof Over Your Head', desc: 'Pay rent on time for the first time.', check: (s) => s.transactions.some((t) => t.category === 'rent' && t.balance >= 0) },
  { id: 'k1', name: 'Four Digits', desc: 'Reach $1,000 net worth.', check: (s) => s.milestones.some((m) => m.amount === 1000) },
  { id: 'k10', name: 'Ten Grand', desc: 'Reach $10,000 net worth.', check: (s) => s.milestones.some((m) => m.amount === 10000) },
  { id: 'k100', name: 'Six Figures', desc: 'Reach $100,000 net worth.', check: (s) => s.milestones.some((m) => m.amount === 100000) },
  { id: 'm1', name: 'Millionaire', desc: 'Reach $1,000,000 net worth.', check: (s) => s.milestones.some((m) => m.amount === 1000000) },
  { id: 'promoted', name: 'Moving Up', desc: 'Get promoted.', check: (s) => s.stats.promotions > 0 },
  { id: 'stage3', name: 'Career Builder', desc: 'Reach career stage 3.', check: (s) => s.stageReached[3] !== undefined },
  { id: 'stage5', name: 'Leader', desc: 'Reach career stage 5.', check: (s) => s.stageReached[5] !== undefined },
  { id: 'founder', name: 'Founder', desc: 'Register your own company.', check: (s) => s.businesses.length > 0 },
  { id: 'certified', name: 'Certified', desc: 'Earn a certificate.', check: (s) => s.certificates.length > 0 },
  { id: 'five_certs', name: 'Credential Collector', desc: 'Hold five certificates.', check: (s) => s.certificates.length >= 5 },
  { id: 'skill50', name: 'Halfway to Mastery', desc: 'Reach level 50 in any skill.', check: (s) => Object.values(s.skills).some((k) => k.level >= 50) },
  { id: 'rejected10', name: 'Thick Skin', desc: 'Get rejected 10 times and keep going.', check: (s) => s.stats.rejections >= 10 },
  { id: 'investor', name: 'Shareholder', desc: 'Own your first stock or fund.', check: (s) => s.holdings.length > 0 },
  { id: 'debtfree', name: 'Debt Free', desc: 'Pay off every loan.', check: (s) => s.loans.length === 0 && s.time.day > 30 && s.career.length + (s.job ? 1 : 0) > 0 },
  { id: 'credit750', name: 'Good Standing', desc: 'Reach a credit score of 750.', check: (s) => s.creditScore >= 750 },
  { id: 'homeowner', name: 'Homeowner', desc: 'Buy a home.', check: (s) => s.housing.owned },
  { id: 'website', name: 'On the Map', desc: 'Publish your own website.', check: (s) => !!s.website?.published },
  // secret achievements
  { id: 'trash_diver', name: 'Dumpster Diver', desc: 'Recover something useful from the trash.', secret: true, check: (s) => !!s.flags.recoveredReferral },
  { id: 'backroom', name: 'Back Room', desc: 'Find the hidden forum.', secret: true, check: (s) => !!s.flags.foundBackroom },
  { id: 'scam_spotter', name: 'Not Today', desc: 'Report a phishing mail instead of clicking it.', secret: true, check: (s) => s.stats.scamsAvoided >= 1 },
  { id: 'fine_print', name: 'Fine Print', desc: 'Read a full terms of service page.', secret: true, check: (s) => !!s.flags.readTerms },
  { id: 'night_owl', name: 'Night Owl', desc: 'Pass out at your desk at midnight.', secret: true, check: (s) => !!s.flags.passedOut },
  { id: 'hacker', name: 'sudo make me rich', desc: 'Try to become root in the terminal.', secret: true, check: (s) => !!s.flags.triedSudo },
  { id: 'house_wins', name: 'The House Always Wins', desc: 'Lose $1,000 gambling in total.', secret: true, check: (s) => s.stats.gamblingNet <= -1000 },
  { id: 'clean_pc', name: 'Squeaky Clean', desc: 'Remove malware from your computer.', secret: true, check: (s) => !!s.flags.cleanedMalware },
  { id: 'puzzle', name: 'Cartographer', desc: 'Solve the harbour cipher.', secret: true, check: (s) => !!s.flags.solvedCipher },
  { id: 'keeper', name: 'Keeper of the Back Room', desc: 'Solve every back-room puzzle.', secret: true, check: (s) => !!s.flags.keeper },
];

export function checkAchievements(s: GameState) {
  for (const a of ACHIEVEMENTS) {
    if (s.achievements.some((x) => x.id === a.id)) continue;
    try {
      if (a.check(s)) {
        s.achievements.push({ id: a.id, day: s.time.day });
        notify(s, a.secret ? 'Secret achievement!' : 'Achievement unlocked', `${a.name}: ${a.desc}`, 'level', 'goals');
      }
    } catch {
      /* ignore */
    }
  }
}

export function snapshotNetWorth(s: GameState) {
  s.netWorthHistory.push({ day: s.time.day, value: netWorth(s) });
  if (s.netWorthHistory.length > 1200) {
    // keep weekly resolution for old history
    s.netWorthHistory = s.netWorthHistory.filter((p, i, arr) => i > arr.length - 360 || p.day % 7 === 0);
  }
}

export const healthLabel = (v: number) => (v >= 75 ? 'Great' : v >= 50 ? 'Okay' : v >= 25 ? 'Run down' : 'Poor');
export const clamp01 = (v: number) => clamp(v, 0, 1);
