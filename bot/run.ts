// Balance bot: plays the game through the engine as four kinds of player and checks the balance targets.
//   npm run bot                 all profiles, all six career paths, 2,000 days each
//   DAYS=800 SEEDS=2 npm run bot   a quicker look
//   PROFILE=regular npm run bot    one profile only
import { writeFileSync } from 'node:fs';
import { newGame, earnedNetWorth, netWorth, cashTotal, debtTotal, currentStage, playerStage, Rng, hashSeed } from '../src/engine';
import type { CareerPath, Difficulty, ScenarioId } from '../src/engine/types';
import { JOB_BY_ID, TIME } from '../src/config';
import { PROFILES, DEFAULT_PATH, type Profile } from './profiles';
import { playDay, firstSession, type Ctx } from './player';

const DAYS = Number(process.env.DAYS ?? 2000);
const SEEDS = Number(process.env.SEEDS ?? 6);
const ONLY = process.env.PROFILE;
const PATHS: CareerPath[] = ['tech', 'finance', 'health', 'creative', 'engineering', 'service'];
const hours = (days: number) => (days * TIME.realMinutesPerDay) / 60;

/** Section 16 targets, in game days (8 real minutes per day). */
export const TARGETS = {
  regular100k: [300, 450], // 40 to 60 hours
  optimiser100kMin: 225, // not before 30 hours
  stage6Min: 450, // nobody at stage 6 before 60 hours
  stuckNegDays: 120, // a stretch this long with negative cash counts as stuck
};

interface Result {
  profile: Profile['id'];
  /** Stress runs (hard scenario and difficulty) only count toward the debt check. */
  stress?: string;
  path: CareerPath;
  seed: number;
  day100k: number | null;
  stage: Record<number, number>;
  endNetWorth: number;
  endEarned: number;
  minNetWorth: number;
  maxDebt: number;
  longestNeg: number;
  endCash: number;
  gamblingNet: number;
  title: string;
  pay: number;
  health: number;
  shifts: number;
  courses: number;
  promotions: number;
  layoffs: number;
  company: boolean;
  netWorthAt: Record<number, number>;
}

function run(p: Profile, path: CareerPath, seed: number, scenario: ScenarioId = 'standard', difficulty: Difficulty = 'realistic'): Result {
  const s = newGame({ name: 'Sam Porter', age: 22, education: p.education, strength: p.strength, seed, scenario, difficulty });
  const c: Ctx = { p, path, r: new Rng(hashSeed(seed, 'bot-' + p.id)), negDays: 0 };
  firstSession(s, c);
  let day100k: number | null = null;
  let minNW = Infinity;
  let maxDebt = 0;
  let neg = 0;
  let longestNeg = 0;
  const at: Record<number, number> = {};
  for (let d = 0; d < DAYS && !s.gameOver; d++) {
    playDay(s, c);
    const day = s.time.day - 1;
    const enw = earnedNetWorth(s);
    if (day100k === null && enw >= 100000) day100k = day;
    const nw = netWorth(s);
    minNW = Math.min(minNW, nw);
    maxDebt = Math.max(maxDebt, debtTotal(s));
    if (cashTotal(s) < 0) { neg++; longestNeg = Math.max(longestNeg, neg); } else neg = 0;
    if (day % 150 === 0) at[day] = Math.round(nw);
  }
  return {
    profile: p.id, path, seed, day100k, stress: scenario === 'standard' && difficulty === 'realistic' ? undefined : `${scenario}/${difficulty}`,
    stage: { ...s.stageReached },
    endNetWorth: Math.round(netWorth(s)),
    endEarned: Math.round(earnedNetWorth(s)),
    minNetWorth: Math.round(minNW),
    maxDebt: Math.round(maxDebt),
    longestNeg,
    endCash: Math.round(cashTotal(s)),
    gamblingNet: Math.round(s.stats.gamblingNet),
    title: s.job ? JOB_BY_ID[s.job.titleId].title : s.businesses.length ? `Founder (${s.businesses[0].name})` : 'none',
    pay: s.job?.pay ?? 0,
    health: Math.round(s.character.health),
    shifts: s.stats.shifts,
    courses: s.stats.coursesDone,
    promotions: s.stats.promotions,
    layoffs: s.stats.layoffs,
    company: s.businesses.length > 0,
    netWorthAt: at,
  };
}

const median = (xs: number[]) => {
  if (!xs.length) return NaN;
  const a = [...xs].sort((x, y) => x - y);
  return a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2;
};
const fmtH = (d: number | null | undefined) => (d === null || d === undefined || Number.isNaN(d) ? '—' : `${hours(d).toFixed(0)}h`);
const money = (n: number) => (n < 0 ? '-' : '') + '$' + Math.abs(n).toLocaleString('en-US');

const t0 = Date.now();
const results: Result[] = [];
for (const p of PROFILES.filter((x) => !ONLY || x.id === ONLY)) {
  const start = PATHS.indexOf(DEFAULT_PATH[p.id]);
  for (let i = 0; i < SEEDS; i++) {
    const path = PATHS[(start + i) % PATHS.length];
    const seed = 1000 + i * 7919 + p.id.length * 31;
    const r = run(p, path, seed);
    results.push(r);
    console.log(
      `${p.label.padEnd(13)} ${path.padEnd(11)} $100k ${fmtH(r.day100k).padStart(5)}  ` +
        `stages ${[2, 3, 4, 5, 6, 7].map((k) => fmtH(r.stage[k]).padStart(5)).join(' ')}  ` +
        `end ${money(r.endNetWorth).padStart(12)} (earned ${money(r.endEarned)})  min ${money(r.minNetWorth)}  ` +
        `neg-cash ${r.longestNeg}d  ${r.title} $${r.pay}/d  hp ${r.health}` + (r.gamblingNet ? `  gambling ${money(r.gamblingNet)}` : ''),
    );
  }
}

// stress: every profile on the hardest starts, to prove nobody gets stuck in debt
if (process.env.STRESS !== '0') {
  for (const p of PROFILES.filter((x) => !ONLY || x.id === ONLY)) {
    for (const sc of ['debt', 'recession', 'jobloss'] as ScenarioId[]) {
      const r = run(p, DEFAULT_PATH[p.id], 4242 + sc.length * 17, sc, 'hardcore');
      results.push(r);
      console.log(`${(p.label + ' *').padEnd(13)} ${sc.padEnd(11)} $100k ${fmtH(r.day100k).padStart(5)}  min ${money(r.minNetWorth)}  max debt ${money(r.maxDebt)}  neg-cash ${r.longestNeg}d  end ${money(r.endNetWorth)}  ${r.title}`);
    }
  }
}

// ---------------------------------------------------------------- checks
const by = (id: Profile['id']) => results.filter((r) => r.profile === id && !r.stress);
const checks: { name: string; ok: boolean; detail: string }[] = [];
const reg = by('regular');
if (reg.length) {
  const d = reg.map((r) => r.day100k ?? Infinity);
  const m = median(d);
  checks.push({ name: 'Regular player reaches $100k between hour 40 and 60 (median)', ok: m >= TARGETS.regular100k[0] && m <= TARGETS.regular100k[1], detail: `median ${fmtH(m === Infinity ? null : m)}, runs ${d.map((x) => fmtH(x === Infinity ? null : x)).join(' ')}` });
}
const opt = by('optimiser');
if (opt.length) {
  const d = opt.map((r) => r.day100k ?? Infinity);
  const m = Math.min(...d);
  checks.push({ name: 'Optimiser does not reach $100k before hour 30', ok: m >= TARGETS.optimiser100kMin, detail: `fastest ${fmtH(m === Infinity ? null : m)}` });
}
{
  const s6 = results.filter((r) => !r.stress).map((r) => r.stage[6]).filter((x): x is number => x !== undefined);
  const m = s6.length ? Math.min(...s6) : Infinity;
  checks.push({ name: 'Nobody reaches stage 6 before hour 60', ok: m >= TARGETS.stage6Min, detail: s6.length ? `earliest ${fmtH(m)} (${s6.length} of ${results.filter((r) => !r.stress).length} runs reach it)` : 'no run reached stage 6' });
}
{
  const stuck = results.filter((r) => r.longestNeg >= TARGETS.stuckNegDays || r.endNetWorth < 0);
  checks.push({ name: 'Nobody stuck in unrecoverable debt', ok: stuck.length === 0, detail: stuck.length ? stuck.map((r) => `${r.profile}/${r.stress ?? r.path}: ${r.longestNeg}d negative, end ${money(r.endNetWorth)}`).join('; ') : `longest negative-cash stretch ${Math.max(...results.map((r) => r.longestNeg))} days, worst debt ${money(Math.max(...results.map((r) => r.maxDebt)))}, ${results.filter((r) => r.stress).length} stress runs included` });
}
const gam = by('gambler');
if (gam.length) {
  checks.push({ name: 'Heavy gamblers lose at the tables and gambling profit never counts as earned', ok: gam.every((r) => r.gamblingNet < 0 && r.endEarned <= r.endNetWorth - Math.max(0, r.gamblingNet) + 1), detail: `casino result after 2,000 days: ${gam.map((r) => money(r.gamblingNet)).join(' ')}` });
}

console.log('\nTargets (8 real minutes per game day)');
for (const c of checks) console.log(`${c.ok ? 'PASS' : 'FAIL'}  ${c.name}: ${c.detail}`);
console.log(`\n${results.length} runs × ${DAYS} days in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
writeFileSync(new URL('./report.json', import.meta.url), JSON.stringify({ days: DAYS, seeds: SEEDS, checks, results }, null, 1));
if (checks.some((c) => !c.ok)) process.exitCode = 1;
