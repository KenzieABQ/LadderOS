import { SKILLS, MAX_SKILL, xpForLevel } from '../config/skills';
import type { GameState, SkillId } from './types';
import { notify, log } from './util';
import { HEALTH } from '../config/economy';

/** Add XP to a skill, levelling up as needed. Returns levels gained. */
export function addXp(s: GameState, skill: SkillId, amount: number, quiet = false): number {
  const st = s.skills[skill];
  if (st.level >= MAX_SKILL) return 0;
  const mult = 1 + s.legacyBonus + (s.character.health < HEALTH.low ? -0.25 : 0);
  st.xp += Math.max(0, Math.round(amount * mult));
  let gained = 0;
  while (st.level < MAX_SKILL && st.xp >= xpForLevel(st.level)) {
    st.xp -= xpForLevel(st.level);
    st.level++;
    gained++;
  }
  if (st.level >= MAX_SKILL) st.xp = 0;
  if (gained && !quiet) {
    notify(s, 'Skill up', `${SKILLS[skill].name} is now level ${st.level}.`, 'level', 'goals');
    if (st.level % 10 === 0) log(s, `${SKILLS[skill].name} reached level ${st.level}.`, 'level');
  }
  return gained;
}

export function skillProgress(s: GameState, skill: SkillId) {
  const st = s.skills[skill];
  const need = xpForLevel(st.level);
  return { level: st.level, xp: st.xp, need, pct: st.level >= MAX_SKILL ? 1 : st.xp / need };
}

/** Set a skill to an exact level (used for starting conditions). */
export function setLevel(s: GameState, skill: SkillId, level: number) {
  s.skills[skill] = { level: Math.max(1, Math.min(MAX_SKILL, Math.round(level))), xp: 0 };
}
