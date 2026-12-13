import type { ActionResult, Education, FamilyMember, GameState, Strength } from './types';
import { ok, fail } from './types';
import { LEGACY, LEGACY_BONUS_PER_GEN, MAX_GENERATIONS } from '../config/economy';
import { JOB_BY_ID, STAGES } from '../config/careers';
import { netWorth, earnedNetWorth } from './progression';
import { playerStage } from './jobs';
import { log } from './util';
import type { NewGameOptions } from './state';

/** Tax on an estate, band by band. */
export function inheritanceTax(estate: number): number {
  let tax = 0;
  let lower = 0;
  for (const [upper, rate] of LEGACY.taxBands) {
    if (estate <= lower) break;
    tax += (Math.min(estate, upper) - lower) * rate;
    lower = upper;
  }
  return Math.round(tax);
}

export function estateFor(s: GameState) {
  const estate = Math.max(0, Math.round(netWorth(s)));
  const tax = inheritanceTax(estate);
  const afterTax = estate - tax;
  const passedOn = Math.min(LEGACY.heirCap, Math.round(afterTax * LEGACY.heirShare));
  return { estate, tax, afterTax, passedOn, tuitionPaid: afterTax >= LEGACY.tuitionFrom };
}

export function retireStatus(s: GameState) {
  const enw = earnedNetWorth(s);
  const byAge = s.character.age >= LEGACY.anyAge;
  const missing: string[] = [];
  if (!byAge) {
    if (enw < LEGACY.minEarnedNetWorth) missing.push(`$${LEGACY.minEarnedNetWorth.toLocaleString()} net worth that you earned yourself (you: $${Math.round(enw).toLocaleString()})`);
    if (s.time.day < LEGACY.minDays) missing.push(`${LEGACY.minDays} days lived (you: ${s.time.day})`);
  }
  const est = estateFor(s);
  const lastGen = s.generation >= MAX_GENERATIONS;
  return {
    ok: missing.length === 0 && !s.retired,
    byAge,
    missing,
    ...est,
    nextGen: s.generation + 1,
    lastGen,
    nextBonus: LEGACY_BONUS_PER_GEN * s.generation,
  };
}

export function familyRecord(s: GameState): FamilyMember {
  const est = estateFor(s);
  const stage = playerStage(s);
  return {
    gen: s.generation,
    name: s.character.name,
    days: s.time.day,
    age: s.character.age,
    title: s.job ? JOB_BY_ID[s.job.titleId].title : s.businesses.length ? `Founder, ${s.businesses[0].name}` : STAGES[stage - 1]?.name ?? 'Retired',
    stage,
    netWorth: Math.round(netWorth(s)),
    estate: est.estate,
    tax: est.tax,
    passedOn: s.generation >= MAX_GENERATIONS ? 0 : est.passedOn,
    achievements: s.achievements.length,
    companies: s.businesses.map((b) => b.name),
  };
}

/** Retire: this life ends, and the save becomes a record. The heir starts in a new save. */
export function retire(s: GameState): ActionResult {
  const st = retireStatus(s);
  if (s.retired) return fail('You have already retired.');
  if (!st.ok) return fail(st.missing.join('. ') + '.');
  s.retired = true;
  s.gameOver = 'retired';
  s.flags.retiredDay = s.time.day;
  log(s, `Retired at ${s.character.age} with a net worth of $${Math.round(netWorth(s)).toLocaleString()}.`, 'level');
  return ok(st.lastGen ? 'You retired. Your family’s story is complete.' : 'You retired. Time to pass the torch.');
}

export interface HeirChoice {
  first: string;
  education: Education;
  strength: Strength;
}

export function surnameOf(name: string) {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? parts[parts.length - 1] : parts[0];
}

/** Options for the next generation's new game, from a retired save. */
export function heirOptions(s: GameState, c: HeirChoice): NewGameOptions {
  const est = estateFor(s);
  return {
    name: `${c.first.trim()} ${surnameOf(s.character.name)}`,
    age: 22,
    education: c.education,
    strength: c.strength,
    difficulty: s.difficulty,
    scenario: 'standard',
    generation: s.generation + 1,
    legacyBonus: LEGACY_BONUS_PER_GEN * s.generation,
    inheritance: est.passedOn,
    tuitionPaid: est.tuitionPaid,
    family: [...s.family, familyRecord(s)],
    skipTutorial: true,
  };
}

export function canStartHeir(s: GameState, c: HeirChoice): ActionResult {
  if (!s.retired) return fail('Retire first.');
  if (s.generation >= MAX_GENERATIONS) return fail(`Your family has lived ${MAX_GENERATIONS} generations: the story is complete.`);
  if (s.flags.heirSlot) return fail('Your heir’s life has already begun.');
  if (c.first.trim().length < 2) return fail('Choose a first name for your heir.');
  return ok('Ready.');
}
