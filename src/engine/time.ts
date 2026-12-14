import { TIME, ENERGY } from '../config/economy';
import type { GameState, ActionResult } from './types';
import { ok, fail } from './types';
import { notify, setFlag, useRng } from './util';
import { dailyJobs, processScheduled } from './jobs';
import { dailyCareer, weeklyPayroll, promotionWindow, weeklyLayoffCheck, dailyContracts, generateContracts } from './work';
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
    notify(s, 'You fell asleep at your desk', 'Midnight came and went. Tomorrow is a new day.', 'info');
    advanceDay(s);
  }
}

export function canSleep(s: GameState): ActionResult {
  if (s.time.minute < 18 * 60 && s.energy > 60 && !s.tutorial.active) return ok('early');
  return ok('ok');
}

/** End the day now. */
export function sleep(s: GameState): ActionResult {
  advanceDay(s);
  return ok(`Good morning! It's day ${s.time.day}.`);
}

/** Skip ahead to a time today (used when waiting for an interview). */
export function waitUntil(s: GameState, minute: number): ActionResult {
  if (minute <= s.time.minute) return fail('That time has passed.');
  if (minute >= TIME.dayEnd) return fail('That is after midnight.');
  s.time.minute = minute;
  processScheduled(s);
  return ok('');
}

export function advanceDay(s: GameState) {
  // close out the day that just ended
  dailyCareer(s);
  recordMatchDay(s);
  s.stats.daysPlayed++;
  s.time.day += 1;
  s.time.minute = 7 * 60;
  s.energy = ENERGY.max;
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
