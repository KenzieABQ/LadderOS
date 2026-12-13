import type { GameState, Goal } from './types';
import { uid, useRng, notify, log } from './util';
import { STAGES, JOB_BY_ID } from '../config/careers';
import { currentStage, playerStage, makeListing } from './jobs';
import { JOB_TITLES } from '../config/careers';
import { sendMail } from './mail';
import { addNews } from './generators/news';
import { dateOf } from './calendar';
import { charge, primary } from './bank';
import { round2 } from './util';

const stageOf = (s: GameState) => Math.max(currentStage(s), playerStage(s));

/** One small daily challenge that scales with the player. */
export function dailyChallenges(s: GameState) {
  s.goals = s.goals.filter((g) => g.scope !== 'daily' || (g.done && !g.claimed && s.time.day - Number(g.id.split('_d')[1] ?? 0) < 3));
  const pay = STAGES[Math.min(5, stageOf(s) - 1)].pay;
  const options: (Goal & { base?: number })[] = [];
  const mk = (text: string, kind: string, target: number, base: number, reward: number): Goal & { base: number } => ({ id: uid(s, 'g') + '_d' + s.time.day, text, kind, target, progress: 0, reward, done: false, claimed: false, scope: 'daily', base });
  if (s.job) options.push(mk('Work a shift today', 'shifts', 1, s.stats.shifts, Math.round(pay * 0.08)));
  options.push(mk('Send an application today', 'apps', 1, s.stats.applications, Math.round(pay * 0.06)));
  if (stageOf(s) >= 2 && s.enrollments.some((e) => !e.completed)) options.push(mk('Study a course session today', 'sessions', 1, (s.flags.sessionsTotal as number) || 0, Math.round(pay * 0.08)));
  if (stageOf(s) <= 3) options.push(mk('Do a gig today', 'gigs', 1, s.stats.gigs, Math.round(pay * 0.06)));
  if (!options.length) return;
  s.goals.push(useRng(s, (r) => r.pick(options)));
}

/** Season events and story challenges (bad boss is in story.ts; rival, fraud and job fair here). */
export function seasonalEvent(s: GameState) {
  const season = dateOf(s.time.day).season;
  const y = dateOf(s.time.day).year;
  if (season === 0) {
    // spring job fair: extra listings with lower competition
    useRng(s, (r) => {
      for (let i = 0; i < 12; i++) {
        const t = r.pick(JOB_TITLES.filter((x) => !x.legacy && Math.abs(x.stage - stageOf(s)) <= 1));
        const c = r.pick(s.companies.filter((x) => x.path === t.path));
        s.listings.push(makeListing(s, t, c, { competition: 0.02, expiresDay: s.time.day + 10 }));
      }
    });
    addNews(s, { category: 'jobs', headline: `Port Halden Spring Job Fair opens (Year ${y})`, body: 'Dozens of employers posted openings with fast-track hiring this week. Competition is unusually low.' });
    notify(s, 'Spring Job Fair', 'Twelve fast-track listings with low competition are on Rungs this week.', 'good', 'browser', 'rungs.jobs');
  } else if (season === 1) {
    addNews(s, { category: 'local', headline: 'Heatwave hits Port Halden', body: 'Temperatures soar. Stay hydrated; expect slower commutes.' });
    s.flags.heatwave = s.time.day + 5;
  } else if (season === 2) {
    // fraud attempt story challenge
    const amt = round2(useRng(s, (r) => r.float(40, 160)));
    charge(s, amt, 'CARD PURCHASE: NEXUSGAMES*ONLINE', 'shopping');
    s.flags.fraudCharge = amt;
    s.flags.fraudAccount = primary(s).id;
    sendMail(s, { from: 'alerts@harborline.bank', fromName: 'Harborline Bank Alerts', subject: 'Did you make this purchase?', body: `We noticed a card purchase of $${amt} at NEXUSGAMES*ONLINE.\n\nIf you don't recognise it, open your bank's website and dispute the transaction from your statement. Never share codes with anyone who calls you.`, category: 'bank', actions: [{ id: 'open', label: 'Open bank', kind: 'open_url', payload: 'harborline.bank/account/statements', tone: 'primary' }] });
    log(s, 'Suspicious card charge appeared on your account.', 'bad');
  } else {
    // winter: holiday bonus for employees, rival company launch
    if (s.job) {
      const bonus = Math.round(s.job.pay * 2);
      s.flags.pendingPay = ((s.flags.pendingPay as number) || 0) + bonus;
      notify(s, 'Holiday bonus', `Your employer added a $${bonus} holiday bonus to this week's pay.`, 'good');
    }
    addNews(s, { category: 'business', headline: 'Vantor Dynamics unveils new product line', body: 'The fast-growing firm says it will compete in every market it enters. Rivals are taking notice.' });
  }
}

export function disputeFraud(s: GameState) {
  const amt = Number(s.flags.fraudCharge || 0);
  if (!amt) return { ok: false, message: 'No disputed charge.' };
  const acc = s.accounts.find((a) => a.id === s.flags.fraudAccount) ?? primary(s);
  acc.balance = round2(acc.balance + amt);
  s.transactions.push({ id: uid(s, 'tx'), accountId: acc.id, day: s.time.day, amount: amt, desc: 'Dispute resolved: NEXUSGAMES*ONLINE refunded', category: 'other', balance: acc.balance });
  delete s.flags.fraudCharge;
  s.stats.scamsAvoided++;
  return { ok: true, message: `Dispute won: $${amt} refunded.` };
}

export const SCENARIO_GOALS: Record<string, string> = {
  debt: 'Pay off the $14,000 loan',
  nodegree: 'Reach stage 3 without a degree',
  recession: 'Survive the first year with positive net worth',
  jobloss: 'Land a new job within 14 days',
};

export function stageName(s: GameState) {
  const st = s.job ? JOB_BY_ID[s.job.titleId].stage : stageOf(s);
  return STAGES[st - 1].name;
}
