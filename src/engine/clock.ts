import { TIME } from '../config/economy';
import type { GameState, ActionResult } from './types';
import { ok, fail } from './types';

/** Advance the clock for an action. Fails if the action would run past midnight. */
export function spendTime(s: GameState, minutes: number): ActionResult {
  if (s.time.minute + minutes > TIME.dayEnd) {
    const left = Math.max(0, TIME.dayEnd - s.time.minute);
    return fail(`Not enough time left today (${Math.floor(left / 60)}h ${left % 60}m). Sleep and continue tomorrow.`);
  }
  s.time.minute += minutes;
  s.stats.minutesPlayed += minutes;
  return ok('');
}

export function timeLeft(s: GameState): number {
  return Math.max(0, TIME.dayEnd - s.time.minute);
}
