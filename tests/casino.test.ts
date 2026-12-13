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
