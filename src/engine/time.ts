import { TIME, ENERGY, SLEEP } from '../config/economy';
import type { GameState, ActionResult, SleepKind } from './types';
import { ok, fail } from './types';
import { notify, setFlag, useRng, clamp } from './util';
import { fmtTime } from './calendar';
import { dailyJobs, processScheduled } from './jobs';
import { dailyCareer, weeklyPayroll, promotionWindow, weeklyLayoffCheck, dailyContracts, generateContracts, closeGigDay } from './work';
import { payWeeklyBills, weeklyEmergencies, dailyLiving } from './living';
import { weeklyBanking } from './bank';
import { dailyMarket, weeklyDividends, triggerCrash } from './market';
import { dailyNews, seasonShift, addNews } from './generators/news';
import { dailyDeliveries, weeklyDepreciation, dailyAuctions } from './shop';
import { dailyCourses } from './courses';
import { checkMilestones, newSeasonGoals, newWeeklyGoals, updateGoals, checkAchievements, snapshotNetWorth } from './progression';
import { advanceStories, updateRivals, headhunterCall } from './story';
import { closeTaxYear, checkTaxDeadline } from './tax';
import { weeklyBusiness } from './business';
import { weeklyWebsite } from './website';
import { dailyMail } from './generators/mailgen';
import { dailyCasino } from './casino/wallet';
import { resolvePendingRounds } from './casino/play';
import { dailyChallenges, seasonalEvent } from './challenges';
import { recordMatchDay } from './online';

/** Real-time clock: called by the UI with elapsed game minutes. */
export function tick(s: GameState, minutes: number) {
  if (minutes <= 0 || s.gameOver) return;
  s.time.minute += minutes;
  s.stats.minutesPlayed += minutes;
  processScheduled(s);
  interviewReminders(s);
  if (s.time.minute >= TIME.dayEnd) {
    setFlag(s, 'passedOut');
    sleep(s, true);
  }
}

// ---------------------------------------------------------------- sleep
export interface SleepPlan {
  bed: number;
  alarm: number;
  hours: number;
  quality: number;
  /** Sleep debt after this night, in hours. */
  debt: number;
  energy: number;
  /** Minute you actually get up (late after short nights or passing out). */
  wake: number;
  kind: SleepKind;
  warnings: string[];
}

export function sleepState(s: GameState) {
  return s.sleep ?? { alarm: SLEEP.alarm, debt: 0 };
}

export function setAlarm(s: GameState, minute: number): ActionResult {
  if (!SLEEP.alarms.includes(minute)) return fail('Pick one of the alarm times.');
  s.sleep = { ...sleepState(s), alarm: minute };
  return ok(`Alarm set for ${fmtTime(minute)}.`);
}

/**
 * What going to bed now would do. Hours run from now to the alarm. 7 to 9 hours is ideal. Fewer hours build
 * sleep debt and leave you tired; going to bed early means a long, groggy night and a wasted evening;
 * staying up past midnight eats into the night, and at 02:00 you pass out where you sit.
 */
export function planSleep(s: GameState, passedOut = false): SleepPlan {
  const st = sleepState(s);
  const bed = s.time.minute;
  const alarm = st.alarm;
  const hours = Math.round(((alarm + 24 * 60 - bed) / 60) * 100) / 100;
  let quality = 1;
  if (hours < SLEEP.idealMin) quality -= SLEEP.shortLoss * (SLEEP.idealMin - hours);
  if (hours > SLEEP.idealMax) quality -= SLEEP.longLoss * (hours - SLEEP.idealMax);
  if (passedOut) quality -= SLEEP.passOutLoss;
  quality = Math.round(clamp(quality, SLEEP.minQuality, 1) * 100) / 100;
  const d0 = st.debt;
  // every hour past the ideal minimum pays debt back, so a normal night slowly clears an occasional late one
  const repaid = Math.min(d0, clamp(hours - SLEEP.idealMin, 0, SLEEP.maxRecover));
  const debt = Math.round(clamp(d0 + Math.max(0, SLEEP.need - hours) - repaid, 0, SLEEP.debtCap) * 10) / 10;
  const energy = Math.round(clamp(100 * quality - Math.min(SLEEP.maxDebtEnergy, debt * SLEEP.debtEnergy), SLEEP.minEnergy, ENERGY.max));
  let wake = alarm + (passedOut ? SLEEP.passOutLate : 0) + (hours < 5 ? Math.round((5 - hours) * 40) : 0);
  wake = Math.min(SLEEP.latestWake, Math.round(wake / 5) * 5);
  const kind: SleepKind = hours < 5 ? 'exhausted' : hours < SLEEP.idealMin ? 'short' : hours > 11 ? 'overslept' : hours > SLEEP.idealMax ? 'long' : 'ideal';
  const warnings: string[] = [];
  if (passedOut) warnings.push('You passed out in your chair: poor sleep and a late start.');
  if (kind === 'overslept') warnings.push('That is a very long night. You will wake up groggy and lose the evening.');
  else if (kind === 'long') warnings.push('More sleep than you need: you will wake up a bit groggy.');
  if (kind === 'short') warnings.push(`Under ${SLEEP.idealMin} hours: you will start the day tired.`);
  if (kind === 'exhausted') warnings.push('Under 5 hours: you will sleep through the alarm, and your health and mood suffer.');
  if (debt >= 8) warnings.push(`Sleep debt of ${debt}h: health and mood drop until you catch up.`);
  else if (debt > d0 && debt >= 3) warnings.push(`Sleep debt grows to ${debt}h.`);
  if (debt < d0) warnings.push(`Pays back ${Math.round((d0 - debt) * 10) / 10}h of sleep debt.`);
  return { bed, alarm, hours, quality, debt, energy, wake, kind, warnings };
}

/** Go to bed. Morning energy, wake time, health and mood follow from when you slept (see planSleep). */
export function sleep(s: GameState, passedOut = false): ActionResult {
  const p = planSleep(s, passedOut);
  const prevDebt = sleepState(s).debt;
  advanceDay(s, { wake: p.wake, energy: p.energy });
  const c = s.character;
  if (p.kind === 'exhausted') { c.health = clamp(c.health - 1, 0, 100); c.happiness = clamp(c.happiness - 1, 0, 100); }
  if (p.debt >= 8) { c.health = clamp(c.health - 1, 0, 100); c.happiness = clamp(c.happiness - 1, 0, 100); }
  if (p.kind === 'overslept') c.happiness = clamp(c.happiness - 1, 0, 100);
  if (p.kind === 'ideal' && p.debt === 0) c.health = clamp(c.health + 0.3, 0, 100);
  s.sleep = { alarm: p.alarm, debt: p.debt, last: { hours: p.hours, quality: p.quality, bed: p.bed, wake: p.wake, energy: s.energy, kind: p.kind, passedOut } };
  const h = Math.floor(p.hours), m = Math.round((p.hours - h) * 60);
  const slept = `${h}h${m ? ` ${String(m).padStart(2, '0')}m` : ''}`;
  const title = passedOut ? 'You passed out at your desk' : p.kind === 'ideal' ? 'Good morning' : p.kind === 'long' || p.kind === 'overslept' ? 'You overslept' : 'Rough night';
  const debtNote = p.debt > 0 ? ` Sleep debt: ${p.debt}h${p.debt < prevDebt ? ' (down)' : p.debt > prevDebt ? ' (up)' : ''}.` : '';
  notify(s, title, `Slept ${slept}, up at ${fmtTime(p.wake)}. Energy ${s.energy}.${debtNote}`, p.kind === 'ideal' && !passedOut ? 'good' : 'info');
  return ok(`Good morning! It's day ${s.time.day}.`, { energy: s.energy, hours: p.hours, debt: p.debt });
}

/** Skip ahead to a time today (used when waiting for an interview). */
export function waitUntil(s: GameState, minute: number): ActionResult {
  if (minute <= s.time.minute) return fail('That time has passed.');
  if (minute >= TIME.workEnd) return fail('That is after midnight.');
  s.time.minute = minute;
  processScheduled(s);
  return ok('');
}

/** Start the next day. `wake` and `energy` come from sleep(); without them the morning is a full night's rest. */
export function advanceDay(s: GameState, morning: { wake?: number; energy?: number } = {}) {
  // close out the day that just ended
  closeGigDay(s);
  dailyCareer(s);
  recordMatchDay(s);
  s.stats.daysPlayed++;
  s.time.day += 1;
  s.time.minute = morning.wake ?? SLEEP.alarm;
  s.energy = morning.energy ?? ENERGY.max;
  const day = s.time.day;
  const weekDone = (day - 1) % TIME.week === 0;
  const seasonDone = (day - 1) % TIME.season === 0;
  const yearDone = (day - 1) % TIME.year === 0;

  dailyLiving(s);
  dailyMarket(s);
  dailyNews(s);
  dailyJobs(s);
  dailyContracts(s);
  if (day % 3 === 0) generateContracts(s);
  dailyAuctions(s);
  dailyDeliveries(s);
  dailyCourses(s);
  resolvePendingRounds(s);
  dailyCasino(s);
  dailyMail(s);
  dailyChallenges(s);
  checkTaxDeadline(s);
  if (s.flags['calnote_' + day]) notify(s, 'Reminder', String(s.flags['calnote_' + day]), 'info', 'calendar');

  if (weekDone) {
    weeklyPayroll(s);
    payWeeklyBills(s);
    weeklyBanking(s);
    weeklyDividends(s);
    weeklyBusiness(s);
    weeklyWebsite(s);
    weeklyEmergencies(s);
    weeklyLayoffCheck(s);
    weeklyDepreciation(s);
    newWeeklyGoals(s);
    if (s.tutorial.active && s.time.day > 8) s.tutorial.active = false;
  }
  if (seasonDone) {
    promotionWindow(s);
    seasonShift(s);
    newSeasonGoals(s);
    seasonalEvent(s);
    // occasional market crash (about once every two years)
    if (useRng(s, (r) => r.chance(0.12))) {
      triggerCrash(s);
      addNews(s, { category: 'markets', headline: 'Markets in turmoil: worst week in years', body: 'Stocks and coins fell sharply as a wave of selling hit every exchange. Bonds held steady. Analysts urge calm and diversification.' });
    }
  }
  if (yearDone) {
    closeTaxYear(s);
    s.character.age++;
  }
  updateRivals(s);
  headhunterCall(s);
  advanceStories(s);
  processScheduled(s);
  snapshotNetWorth(s);
  recordMatchDay(s);
  checkMilestones(s);
  updateGoals(s);
  checkAchievements(s);
}

/** Remind the player 30 minutes before an interview. */
export function interviewReminders(s: GameState) {
  for (const iv of s.interviews) {
    if (iv.status !== 'scheduled' || iv.day !== s.time.day) continue;
    const key = 'rem_' + iv.id;
    if (!s.flags[key] && s.time.minute >= iv.minute - 30) {
      s.flags[key] = true;
      notify(s, 'Interview soon', 'Your video interview is open now. Join from Mail or Calendar.', 'info', 'interview', iv.id);
    }
  }
}

/** Run housekeeping after any player action (goals, achievements, story beats). */
export function afterAction(s: GameState) {
  processScheduled(s);
  checkMilestones(s);
  updateGoals(s);
  checkAchievements(s);
  advanceStories(s);
}
