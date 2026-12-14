import { describe, it, expect } from 'vitest';
import { mulberry } from '../src/engine/rng';
import { newGame } from '../src/engine/state';
import type { GameState } from '../src/engine/types';
import { advanceDay } from '../src/engine/time';
import { primary, cashTotal } from '../src/engine/bank';
import { checkMilestones, earnedNetWorth } from '../src/engine/progression';
import { RTP_MIN, RTP_MAX, SCRATCH_TICKETS, PEG_MULTS, GAMBLING_LIMITS, type ScratchKind, type PegRisk } from '../src/config/casino';
import {
  spinSlots, slotsExactRTP, spinRoulette, rouletteExactRTP, buyScratch, scratchExactRTP, bjPlayBasic,
  kiteFall, kitePayout, rollDice, diceExactRTP, dropPeg, pegExactRTP, type RouletteBet,
} from '../src/engine/casino/games';
import { register, depositTo, withdrawFrom, cancelBonus, takeBreak, canStake } from '../src/engine/casino/wallet';
import { playSlots, bjStart, bjMove, kiteLaunch, kiteCashOut, buyScratchTicket, revealScratch, playDice } from '../src/engine/casino/play';

const ROUNDS = 1_000_000;
const inRange = (x: number) => x >= RTP_MIN && x <= RTP_MAX;

/** Run `n` rounds of a game that returns [staked, paid] and give back paid / staked. */
function simulate(seed: number, n: number, round: (rand: () => number) => [number, number]): number {
  const rand = mulberry(seed);
  let staked = 0;
  let paid = 0;
  for (let i = 0; i < n; i++) {
    const [s, p] = round(rand);
    staked += s;
    paid += p;
  }
  return paid / staked;
}

describe('return to player, 1M+ rounds each (play money only)', () => {
  it('Harbour Reels slots', () => {
    const exact = slotsExactRTP();
    expect(inRange(exact)).toBe(true);
    const sim = simulate(1, ROUNDS, (r) => [5, spinSlots(r, 5).payout]);
    expect(inRange(sim)).toBe(true);
    expect(Math.abs(sim - exact)).toBeLessThan(0.01);
  });

  it('Gull 21 blackjack with basic strategy', () => {
    const sim = simulate(2, ROUNDS, (r) => bjPlayBasic(r, 10));
    expect(inRange(sim)).toBe(true);
  });

  it('Double-Zero Wheel, every kind of bet', () => {
    expect(inRange(rouletteExactRTP())).toBe(true);
    const bets: RouletteBet[][] = [
      [{ kind: 'number', n: 17, amount: 1 }],
      [{ kind: 'number', n: 37, amount: 1 }],
      [{ kind: 'red', amount: 1 }],
      [{ kind: 'odd', amount: 1 }],
      [{ kind: 'dozen', n: 2, amount: 1 }],
      [{ kind: 'column', n: 3, amount: 1 }],
      [{ kind: 'low', amount: 2 }, { kind: 'number', n: 0, amount: 1 }, { kind: 'black', amount: 3 }],
    ];
    for (const [i, b] of bets.entries()) {
      const total = b.reduce((t, x) => t + x.amount, 0);
      const sim = simulate(10 + i, ROUNDS, (r) => [total, spinRoulette(r, b).payout]);
      expect(Math.abs(sim - rouletteExactRTP())).toBeLessThan(i < 2 ? 0.025 : 0.006);
      if (i >= 2) expect(inRange(sim)).toBe(true);
    }
  });

  it('Scratch Gulls, all three tickets', () => {
    for (const [i, kind] of (Object.keys(SCRATCH_TICKETS) as ScratchKind[]).entries()) {
      const exact = scratchExactRTP(kind);
      expect(inRange(exact)).toBe(true);
      const price = SCRATCH_TICKETS[kind].price;
      const sim = simulate(20 + i, ROUNDS * 2, (r) => [price, buyScratch(r, kind).prize]);
      expect(inRange(sim)).toBe(true);
      expect(Math.abs(sim - exact)).toBeLessThan(0.015);
    }
  });

  it('scratch tickets show exactly one triple when they win and none when they lose', () => {
    const rand = mulberry(5);
    for (let i = 0; i < 20000; i++) {
      const t = buyScratch(rand, i % 3 === 0 ? 'penny' : i % 3 === 1 ? 'gold' : 'treasure');
      const counts = new Map<number, number>();
      for (const c of t.cells) counts.set(c, (counts.get(c) ?? 0) + 1);
      const triples = [...counts.entries()].filter(([, n]) => n >= 3);
      expect(t.cells).toHaveLength(9);
      if (t.prize) expect(triples).toEqual([[t.prize, 3]]);
      else expect(triples).toHaveLength(0);
    }
  });

  it('Kite: every cash-out target returns the same edge', () => {
    for (const [i, target] of [1.2, 2, 5].entries()) {
      const sim = simulate(30 + i, ROUNDS, (r) => [1, kitePayout(1, kiteFall(r), target)]);
      expect(inRange(sim)).toBe(true);
    }
  });

  it('Dice at several win chances', () => {
    for (const [i, chance] of [10, 49.5, 90].entries()) {
      expect(inRange(diceExactRTP(chance))).toBe(true);
      const sim = simulate(40 + i, ROUNDS, (r) => [1, rollDice(r, 1, chance, i % 2 ? 'over' : 'under').payout]);
      expect(inRange(sim)).toBe(true);
    }
  });

  it('Pegfall at every risk level', () => {
    for (const [i, risk] of (Object.keys(PEG_MULTS) as PegRisk[]).entries()) {
      const exact = pegExactRTP(risk);
      expect(inRange(exact)).toBe(true);
      const sim = simulate(50 + i, ROUNDS, (r) => [1, dropPeg(r, 1, risk).payout]);
      expect(inRange(sim)).toBe(true);
      expect(Math.abs(sim - exact)).toBeLessThan(0.012);
    }
  });
});

const game = (seed = 4) => newGame({ name: 'Test Person', age: 24, education: 'highschool', strength: 'people', seed, skipTutorial: true });
const SITE = 'gildedgull.bet';
function funded(seed = 4, amount = 200): GameState {
  const s = game(seed);
  primary(s).balance += 1000;
  register(s, SITE, 'tester');
  depositTo(s, SITE, amount, false);
  return s;
}

describe('casino wallet and limits', () => {
  it('deposits come from the bank and withdrawals take 1 to 3 days', () => {
    const s = funded();
    const bank = cashTotal(s);
    expect(s.casino[SITE].wallet).toBe(200);
    expect(withdrawFrom(s, SITE, 50).ok).toBe(true);
    expect(cashTotal(s)).toBe(bank);
    for (let i = 0; i < 3; i++) advanceDay(s);
    expect(cashTotal(s)).toBeGreaterThanOrEqual(bank + 50 - 200); // weekly bills may land too
    expect(s.casino[SITE].withdrawn).toBe(50);
  });

  it('daily stake limit depends on career stage and resets overnight', () => {
    const s = funded(4, 500);
    const lim = GAMBLING_LIMITS[1].stake;
    let spent = 0;
    while (spent + 5 <= lim) {
      expect(playSlots(s, SITE, 5).ok).toBe(true);
      spent += 5;
    }
    expect(playSlots(s, SITE, 5).ok).toBe(false);
    advanceDay(s);
    expect(canStake(s, SITE, 5).ok).toBe(true);
  });

  it('a bonus locks withdrawals until wagered; cancelling it frees your own money', () => {
    const s = game();
    primary(s).balance += 1000;
    register(s, SITE, 'tester');
    depositTo(s, SITE, 50, true);
    expect(s.casino[SITE].bonus).toBe(50);
    expect(s.casino[SITE].wagerLeft).toBe(1500);
    expect(withdrawFrom(s, SITE, 10).ok).toBe(false);
    expect(cancelBonus(s, SITE).ok).toBe(true);
    expect(s.casino[SITE].bonus).toBe(0);
    expect(withdrawFrom(s, SITE, 10).ok).toBe(true);
  });

  it('a break blocks stakes and deposits and cannot be shortened', () => {
    const s = funded();
    expect(takeBreak(s, 7).ok).toBe(true);
    expect(playSlots(s, SITE, 1).ok).toBe(false);
    expect(depositTo(s, SITE, 20, false).ok).toBe(false);
    takeBreak(s, 1);
    expect(Number(s.flags.casinoBreakUntil)).toBe(s.time.day + 7);
    for (let i = 0; i < 7; i++) advanceDay(s);
    expect(canStake(s, SITE, 1).ok).toBe(true);
  });

  it('hiding gambling in Settings blocks every stake', () => {
    const s = funded();
    s.settings.hideGambling = true;
    expect(playSlots(s, SITE, 1).ok).toBe(false);
    expect(register(s, 'tallwind.bet', 'x').ok).toBe(false);
  });

  it('gambling winnings never unlock a money milestone', () => {
    const s = funded();
    s.casino[SITE].wallet += 5000; // pretend a lucky streak
    s.stats.gamblingNet += 5000;
    checkMilestones(s);
    expect(earnedNetWorth(s)).toBeLessThan(5000);
    expect(s.milestones.some((m) => m.amount === 5000)).toBe(false);
  });
});

describe('multi-step rounds', () => {
  it('blackjack takes the stake at the deal and pays at the end', () => {
    const s = funded();
    const before = s.casino[SITE].wallet;
    expect(bjStart(s, SITE, 10).ok).toBe(true);
    expect(s.casino[SITE].wallet).toBe(before - 10);
    let guard = 0;
    while (s.casinoPending?.bj && guard++ < 10) bjMove(s, 'stand');
    expect(s.casinoPending?.bj).toBeUndefined();
    expect(s.casino[SITE].history.at(-1)?.game).toBe('Gull 21');
  });

  it('a hand left open is finished overnight', () => {
    for (let seed = 1; seed < 20; seed++) {
      const s = funded(seed);
      bjStart(s, SITE, 10);
      if (!s.casinoPending?.bj) continue;
      advanceDay(s);
      expect(s.casinoPending?.bj).toBeUndefined();
      expect(s.casino[SITE].history).toHaveLength(1);
      return;
    }
  });

  it('kite auto cash-out pays when reached and a fallen kite pays nothing', () => {
    let paid = 0;
    let lost = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = funded(seed);
      kiteLaunch(s, SITE, 10, 1.5);
      const fall = s.casinoPending!.kite!.fall;
      const r = kiteCashOut(s, 0);
      if (fall >= 1.5) {
        expect(r.data?.payout).toBe(15);
        paid++;
      } else {
        expect(r.data?.payout).toBe(0);
        lost++;
      }
    }
    expect(paid).toBeGreaterThan(10);
    expect(lost).toBeGreaterThan(5);
  });

  it('a scratch ticket is paid only when scratched, and only one at a time', () => {
    const s = funded();
    expect(buyScratchTicket(s, SITE, 'penny').ok).toBe(true);
    expect(buyScratchTicket(s, SITE, 'penny').ok).toBe(false);
    const prize = s.casinoPending!.scratch!.ticket.prize;
    const w = s.casino[SITE].wallet;
    revealScratch(s);
    expect(s.casino[SITE].wallet).toBeCloseTo(w + prize, 2);
  });

  it('dice refuses impossible odds', () => {
    const s = funded();
    expect(playDice(s, SITE, 1, 99, 'under').ok).toBe(false);
    expect(playDice(s, SITE, 1, 50, 'over').ok).toBe(true);
  });
});

// ---------------------------------------------------------------- games added in the casino rework
import {
  minesExactRTP, minesPlay, minesMultiplier, placeMines, playLimboRound, hiloPlay, hiloChance,
  kenoExactRTP, kenoRound, kenoHitChance, wheelExactRTP, spinWheelRound, baccaratOdds, baccaratExactRTP, dealBaccarat, baccaratPayout,
} from '../src/engine/casino/games';
import { KENO_PAYS, WHEEL_SEGMENTS, type WheelRisk, type BaccaratSide, MINES_TILES } from '../src/config/casino';
import { minesStart, minesPick, minesCashOut, hiloBegin, hiloMove, hiloCashOut, playKeno, playBaccarat, playLimbo, playWheel, resolvePendingRounds } from '../src/engine/casino/play';

describe('return to player of the new games (play money only)', () => {
  it('Mines: every mine count and cash-out point returns about the same edge', () => {
    for (const mines of [1, 3, 5, 10, 24]) {
      for (let safe = 1; safe <= Math.min(6, MINES_TILES - mines); safe++) {
        const exact = minesExactRTP(mines, safe);
        if (minesMultiplier(mines, safe) < 1000) expect(exact, `${mines} mines, ${safe} safe`).toBeGreaterThanOrEqual(RTP_MIN);
        expect(exact).toBeLessThanOrEqual(RTP_MAX);
      }
    }
    for (const [i, [mines, safe]] of [[3, 2], [5, 4], [1, 10]].entries()) {
      const sim = simulate(60 + i, ROUNDS, (r) => [1, minesPlay(r, 1, mines, safe)]);
      expect(inRange(sim)).toBe(true);
      expect(Math.abs(sim - minesExactRTP(mines, safe))).toBeLessThan(0.015);
    }
  });

  it('Mines fields hold exactly the chosen number of distinct mines', () => {
    const rand = mulberry(9);
    for (let i = 0; i < 2000; i++) {
      const n = 1 + (i % 24);
      const f = placeMines(rand, n);
      expect(new Set(f).size).toBe(n);
      expect(f.every((x) => x >= 0 && x < 25)).toBe(true);
    }
  });

  it('Limbo at several targets', () => {
    for (const [i, target] of [1.5, 2, 10].entries()) {
      const sim = simulate(70 + i, ROUNDS, (r) => [1, playLimboRound(r, 1, target).payout]);
      expect(inRange(sim)).toBe(true);
    }
  });

  it('Hi-Lo: any number of guesses returns the same edge', () => {
    expect(hiloChance(7, 'higher')).toBeCloseTo(7 / 13);
    expect(hiloChance(1, 'lower')).toBeCloseTo(1 / 13);
    for (const [i, steps] of [1, 3, 6].entries()) {
      const sim = simulate(80 + i, ROUNDS, (r) => [1, hiloPlay(r, 1, steps)]);
      expect(inRange(sim)).toBe(true);
    }
  });

  it('Harbour Keno: every number of picks', () => {
    for (let n = 1; n <= 10; n++) {
      const total = KENO_PAYS[n].reduce((t, _, h) => t + kenoHitChance(n, h), 0);
      expect(total).toBeCloseTo(1, 9);
      expect(inRange(kenoExactRTP(n)), `${n} picks: ${kenoExactRTP(n)}`).toBe(true);
    }
    for (const [i, picks] of [[7], [1, 2, 3, 4], [5, 10, 15, 20, 25, 30, 35, 40]].entries()) {
      const sim = simulate(90 + i, ROUNDS, (r) => [1, kenoRound(r, 1, picks).payout]);
      expect(Math.abs(sim - kenoExactRTP(picks.length))).toBeLessThan(picks.length > 6 ? 0.04 : 0.015);
    }
  });

  it("Captain's Wheel at every risk level", () => {
    for (const [i, risk] of (Object.keys(WHEEL_SEGMENTS) as WheelRisk[]).entries()) {
      expect(WHEEL_SEGMENTS[risk]).toHaveLength(30);
      expect(inRange(wheelExactRTP(risk))).toBe(true);
      const sim = simulate(100 + i, ROUNDS, (r) => [1, spinWheelRound(r, 1, risk).payout]);
      expect(Math.abs(sim - wheelExactRTP(risk))).toBeLessThan(risk === 'high' ? 0.03 : 0.006);
    }
  });

  it('Gull Baccarat: exact odds match the simulation, every bet in range', () => {
    const o = baccaratOdds();
    expect(o.player + o.banker + o.tie).toBeCloseTo(1, 9);
    expect(o.banker).toBeGreaterThan(o.player);
    for (const [i, side] of (['player', 'banker', 'tie'] as BaccaratSide[]).entries()) {
      expect(inRange(baccaratExactRTP(side)), side).toBe(true);
      const sim = simulate(110 + i, ROUNDS, (r) => [1, baccaratPayout({ [side]: 1 }, dealBaccarat(r).winner)]);
      expect(Math.abs(sim - baccaratExactRTP(side))).toBeLessThan(side === 'tie' ? 0.03 : 0.006);
    }
  });
});

describe('new casino rounds through the wallet', () => {
  it('Mines: a cash-out pays the shown multiplier; a mine pays nothing', () => {
    const s = funded(12, 200);
    expect(minesStart(s, SITE, 10, 3).ok).toBe(true);
    expect(s.casino[SITE].wallet).toBe(190);
    const field = s.casinoPending!.mines!.field;
    const safe = [...Array(25).keys()].filter((t) => !field.includes(t));
    expect(minesCashOut(s).ok).toBe(false); // nothing opened yet
    minesPick(s, safe[0]);
    minesPick(s, safe[1]);
    const r = minesCashOut(s);
    expect(r.ok).toBe(true);
    expect(s.casino[SITE].wallet).toBeCloseTo(190 + 10 * minesMultiplier(3, 2), 2);
    expect(minesStart(s, SITE, 10, 3).ok).toBe(true);
    const boom = minesPick(s, s.casinoPending!.mines!.field[0]);
    expect(boom.data?.payout).toBe(0);
    expect(s.casinoPending?.mines).toBeUndefined();
  });

  it('Hi-Lo: needs a real guess before cash-out, and settles overnight', () => {
    const s = funded(13, 200);
    expect(hiloBegin(s, SITE, 5).ok).toBe(true);
    expect(hiloCashOut(s).ok).toBe(false);
    resolvePendingRounds(s); // nothing guessed: the stake comes back
    expect(s.casino[SITE].wallet).toBe(200);
    expect(s.casino[SITE].history.at(-1)?.game).toBe('Hi-Lo');
    let guard = 0;
    hiloBegin(s, SITE, 5);
    while (s.casinoPending?.hilo && guard++ < 50) {
      const rank = s.casinoPending.hilo.card.rank;
      hiloMove(s, rank <= 7 ? 'higher' : 'lower');
      if (s.casinoPending?.hilo?.guesses) { hiloCashOut(s); break; }
    }
    expect(s.casinoPending?.hilo).toBeUndefined();
  });

  it('Keno, Baccarat, Limbo and the Wheel validate their input', () => {
    const s = funded(14, 200);
    expect(playKeno(s, SITE, 1, []).ok).toBe(false);
    expect(playKeno(s, SITE, 1, [1, 1]).ok).toBe(false);
    expect(playKeno(s, SITE, 1, [...Array(11)].map((_, i) => i + 1)).ok).toBe(false);
    expect(playKeno(s, SITE, 1, [3, 9, 27]).ok).toBe(true);
    expect(playBaccarat(s, SITE, {}).ok).toBe(false);
    expect(playBaccarat(s, SITE, { player: 0.5 }).ok).toBe(false);
    expect(playBaccarat(s, SITE, { banker: 2, tie: 1 }).ok).toBe(true);
    expect(playLimbo(s, SITE, 1, 1).ok).toBe(false);
    expect(playLimbo(s, SITE, 1, 2).ok).toBe(true);
    expect(playWheel(s, SITE, 1, 'medium').ok).toBe(true);
    expect(s.casino[SITE].history.map((h) => h.game)).toEqual(['Harbour Keno', 'Gull Baccarat', 'Limbo', "Captain's Wheel"]);
  });
});
