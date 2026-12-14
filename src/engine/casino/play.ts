// State-changing casino actions. All randomness goes through the game's seeded RNG.
import type { GameState, ActionResult } from '../types';
import { ok, fail } from '../types';
import { useRng, round2 } from '../util';
import type { Card as PlayingCard } from './games';
import { canStake, stakeIn, payOut, settle } from './wallet';
import {
  spinSlots, spinRoulette, betMultiple, buyScratch, bjDeal, bjAct, bjExtraStake, bjCanDouble, bjCanSplit,
  kiteFall, kitePayout, rollDice, dropPeg, type RouletteBet, type BJState,
  placeMines, minesMultiplier, playLimboRound, drawCard, hiloStart, hiloNext, hiloWins, hiloChance, hiloPayout, type HiloGuess,
  kenoRound, spinWheelRound, dealBaccarat, baccaratPayout,
} from './games';
import {
  SCRATCH_TICKETS, DICE_CHANCE, KITE_MAX, type ScratchKind, type PegRisk,
  MINES_TILES, MINES_MAX, LIMBO_MAX, HILO_MAX, KENO_NUMBERS, KENO_PAYS, WHEEL_SEGMENTS, type WheelRisk, type BaccaratSide,
} from '../../config/casino';

const money = (n: number) => `$${n.toFixed(2)}`;
const pending = (s: GameState) => (s.casinoPending ??= {});

export function playSlots(s: GameState, site: string, stake: number): ActionResult {
  stake = round2(stake);
  const c = canStake(s, site, stake);
  if (!c.ok) return c;
  const spin = useRng(s, (r) => spinSlots(() => r.next(), stake));
  settle(s, site, 'Harbour Reels', stake, spin.payout);
  return ok(spin.payout > 0 ? `Won ${money(spin.payout)}` : 'No win', { spin });
}

export function playRoulette(s: GameState, site: string, bets: RouletteBet[]): ActionResult {
  if (!bets.length) return fail('Place a chip on the table first.');
  for (const b of bets) if (!(b.amount >= 1)) return fail('Each bet must be at least $1.');
  const total = round2(bets.reduce((t, b) => t + b.amount, 0));
  const c = canStake(s, site, total);
  if (!c.ok) return c;
  const res = useRng(s, (r) => spinRoulette(() => r.next(), bets));
  settle(s, site, 'Double-Zero Wheel', total, res.payout);
  return ok(res.payout > 0 ? `Won ${money(res.payout)}` : 'No win', { ...res, total, multiples: bets.map((b) => betMultiple(b.kind)) });
}

// ---------------------------------------------------------------- scratch cards (bought, then scratched)
export function buyScratchTicket(s: GameState, site: string, kind: ScratchKind): ActionResult {
  if (s.casinoPending?.scratch) return fail('Scratch the ticket you already have first.');
  const t = SCRATCH_TICKETS[kind];
  if (!t) return fail('Unknown ticket.');
  const c = canStake(s, site, t.price);
  if (!c.ok) return c;
  const fromBonus = stakeIn(s, site, t.price);
  const ticket = useRng(s, (r) => buyScratch(() => r.next(), kind));
  pending(s).scratch = { site, ticket, stake: t.price, fromBonus };
  return ok(`Bought a ${t.name} ticket.`, { ticket });
}

export function revealScratch(s: GameState): ActionResult {
  const p = s.casinoPending?.scratch;
  if (!p) return fail('No ticket to scratch.');
  payOut(s, p.site, `Scratch Gulls (${SCRATCH_TICKETS[p.ticket.kind].name})`, p.stake, p.ticket.prize, p.fromBonus);
  delete s.casinoPending!.scratch;
  return ok(p.ticket.prize > 0 ? `You won ${money(p.ticket.prize)}!` : 'No match this time.', { prize: p.ticket.prize });
}

// ---------------------------------------------------------------- blackjack (one hand spans several clicks)
export function bjStart(s: GameState, site: string, stake: number): ActionResult {
  if (s.casinoPending?.bj) return fail('Finish the hand on the table first.');
  stake = round2(stake);
  const c = canStake(s, site, stake);
  if (!c.ok) return c;
  const fromBonus = stakeIn(s, site, stake);
  const state = useRng(s, (r) => bjDeal(() => r.next(), stake));
  pending(s).bj = { site, state, fromBonus };
  if (state.phase === 'done') return bjFinish(s);
  return ok('Cards dealt.');
}

export function bjMove(s: GameState, action: 'hit' | 'stand' | 'double' | 'split'): ActionResult {
  const p = s.casinoPending?.bj;
  if (!p || p.state.phase !== 'player') return fail('No hand in play.');
  if (action === 'double' && !bjCanDouble(p.state)) return fail('You can only double on your first two cards.');
  if (action === 'split' && !bjCanSplit(p.state)) return fail('You can split a pair once.');
  const extra = bjExtraStake(p.state, action);
  if (extra > 0) {
    const c = canStake(s, p.site, extra, true);
    if (!c.ok) return c;
    p.fromBonus = round2(p.fromBonus + stakeIn(s, p.site, extra));
  }
  useRng(s, (r) => bjAct(p.state, action, () => r.next()));
  if ((p.state.phase as string) === 'done') return bjFinish(s);
  return ok(action);
}

function bjFinish(s: GameState): ActionResult {
  const p = s.casinoPending!.bj!;
  const stake = round2(p.state.hands.reduce((t, h) => t + h.stake, 0));
  payOut(s, p.site, 'Gull 21', stake, p.state.payout, p.fromBonus);
  // a plain copy: the live state may be an immer draft that is revoked once the action ends
  const result: BJState = JSON.parse(JSON.stringify(p.state));
  delete s.casinoPending!.bj;
  const net = round2(result.payout - stake);
  return ok(net > 0 ? `You win ${money(net)}.` : net < 0 ? `You lose ${money(-net)}.` : 'Push. Your stake comes back.', { state: result, done: true });
}

// ---------------------------------------------------------------- Kite (crash): launch, then cash out or fall
export function kiteLaunch(s: GameState, site: string, stake: number, auto: number | null): ActionResult {
  if (s.casinoPending?.kite) return fail('Your kite is still in the air.');
  stake = round2(stake);
  if (auto !== null && !(auto >= 1.01 && auto <= KITE_MAX)) return fail('Auto cash-out must be between 1.01× and 1000×.');
  const c = canStake(s, site, stake);
  if (!c.ok) return c;
  const fromBonus = stakeIn(s, site, stake);
  const fall = useRng(s, (r) => kiteFall(() => r.next()));
  pending(s).kite = { site, stake, fromBonus, fall, auto };
  return ok('Kite launched.', { fall });
}

/** Cash out at multiplier `at` (0 = the kite fell). Auto cash-out wins whenever it is reached first. */
export function kiteCashOut(s: GameState, at: number): ActionResult {
  const p = s.casinoPending?.kite;
  if (!p) return fail('No kite in the air.');
  let x = at;
  if (p.auto !== null && p.auto <= p.fall && (x === 0 || x > p.auto)) x = p.auto;
  const payout = kitePayout(p.stake, p.fall, x);
  payOut(s, p.site, 'Kite', p.stake, payout, p.fromBonus);
  delete s.casinoPending!.kite;
  return ok(payout > 0 ? `Cashed out at ${x.toFixed(2)}× for ${money(payout)}.` : `The kite fell at ${p.fall.toFixed(2)}×.`, { fall: p.fall, payout, at: x });
}

// ---------------------------------------------------------------- one-click Tallwind games
export function playDice(s: GameState, site: string, stake: number, chance: number, dir: 'under' | 'over'): ActionResult {
  stake = round2(stake);
  chance = Math.round(chance * 100) / 100;
  if (!(chance >= DICE_CHANCE.min && chance <= DICE_CHANCE.max)) return fail(`Win chance must be between ${DICE_CHANCE.min}% and ${DICE_CHANCE.max}%.`);
  const c = canStake(s, site, stake);
  if (!c.ok) return c;
  const res = useRng(s, (r) => rollDice(() => r.next(), stake, chance, dir));
  settle(s, site, 'Dice', stake, res.payout);
  return ok(res.win ? `Rolled ${res.roll.toFixed(2)}: won ${money(res.payout)}` : `Rolled ${res.roll.toFixed(2)}: no win`, res);
}

export function playPeg(s: GameState, site: string, stake: number, risk: PegRisk): ActionResult {
  stake = round2(stake);
  const c = canStake(s, site, stake);
  if (!c.ok) return c;
  const res = useRng(s, (r) => dropPeg(() => r.next(), stake, risk));
  settle(s, site, 'Pegfall', stake, res.payout);
  return ok(`${res.mult}× · ${money(res.payout)}`, res);
}

// ---------------------------------------------------------------- Limbo, Keno, Captain's Wheel, Baccarat (one click)
export function playLimbo(s: GameState, site: string, stake: number, target: number): ActionResult {
  stake = round2(stake);
  target = Math.floor(target * 100) / 100;
  if (!(target >= 1.01 && target <= LIMBO_MAX)) return fail(`Target must be between 1.01× and ${LIMBO_MAX}×.`);
  const c = canStake(s, site, stake);
  if (!c.ok) return c;
  const res = useRng(s, (r) => playLimboRound(() => r.next(), stake, target));
  settle(s, site, 'Limbo', stake, res.payout);
  return ok(res.win ? `${res.result.toFixed(2)}×: won ${money(res.payout)}` : `${res.result.toFixed(2)}×: under your target`, res);
}

export function playKeno(s: GameState, site: string, stake: number, picks: number[]): ActionResult {
  stake = round2(stake);
  const uniq = [...new Set(picks)];
  if (uniq.length !== picks.length || uniq.some((n) => !Number.isInteger(n) || n < 1 || n > KENO_NUMBERS)) return fail('Pick different numbers from 1 to 40.');
  if (!KENO_PAYS[uniq.length]) return fail('Pick between 1 and 10 numbers.');
  const c = canStake(s, site, stake);
  if (!c.ok) return c;
  const res = useRng(s, (r) => kenoRound(() => r.next(), stake, uniq));
  settle(s, site, 'Harbour Keno', stake, res.payout);
  return ok(res.payout > 0 ? `${res.hits} hits: won ${money(res.payout)}` : `${res.hits} hit${res.hits === 1 ? '' : 's'}: no win`, res);
}

export function playWheel(s: GameState, site: string, stake: number, risk: WheelRisk): ActionResult {
  stake = round2(stake);
  if (!WHEEL_SEGMENTS[risk]) return fail('Choose a risk level.');
  const c = canStake(s, site, stake);
  if (!c.ok) return c;
  const res = useRng(s, (r) => spinWheelRound(() => r.next(), stake, risk));
  settle(s, site, "Captain's Wheel", stake, res.payout);
  return ok(res.payout > 0 ? `${res.mult}×: won ${money(res.payout)}` : 'No win', res);
}

export function playBaccarat(s: GameState, site: string, bets: Partial<Record<BaccaratSide, number>>): ActionResult {
  const clean: Partial<Record<BaccaratSide, number>> = {};
  for (const k of ['player', 'banker', 'tie'] as BaccaratSide[]) {
    const v = round2(bets[k] ?? 0);
    if (v < 0) return fail('Bets cannot be negative.');
    if (v > 0) {
      if (v < 1) return fail('Each bet must be at least $1.');
      clean[k] = v;
    }
  }
  const total = round2(Object.values(clean).reduce((t, x) => t + (x ?? 0), 0));
  if (!total) return fail('Put chips on Player, Banker or Tie first.');
  const c = canStake(s, site, total);
  if (!c.ok) return c;
  const hand = useRng(s, (r) => dealBaccarat(() => r.next()));
  const payout = baccaratPayout(clean, hand.winner);
  settle(s, site, 'Gull Baccarat', total, payout);
  const head = hand.winner === 'tie' ? `Tie at ${hand.playerTotal}` : `${hand.winner === 'player' ? 'Player' : 'Banker'} wins ${Math.max(hand.playerTotal, hand.bankerTotal)} to ${Math.min(hand.playerTotal, hand.bankerTotal)}`;
  return ok(payout > 0 ? `${head}: paid ${money(payout)}` : `${head}: no win`, { hand, payout, total });
}

// ---------------------------------------------------------------- Mines (one round spans several clicks)
export function minesStart(s: GameState, site: string, stake: number, count: number): ActionResult {
  if (s.casinoPending?.mines) return fail('Finish the field you are on first.');
  stake = round2(stake);
  if (!(Number.isInteger(count) && count >= 1 && count <= MINES_TILES - 1)) return fail('Choose 1 to 24 mines.');
  const c = canStake(s, site, stake);
  if (!c.ok) return c;
  const fromBonus = stakeIn(s, site, stake);
  const field = useRng(s, (r) => placeMines(() => r.next(), count));
  pending(s).mines = { site, stake, fromBonus, count, field, opened: [] };
  return ok('Field ready. Pick a tile.');
}

function minesEnd(s: GameState, payout: number, label: string): ActionResult {
  const p = s.casinoPending!.mines!;
  payOut(s, p.site, 'Mines', p.stake, payout, p.fromBonus);
  const result = { field: [...p.field], opened: [...p.opened], count: p.count, payout, stake: p.stake };
  delete s.casinoPending!.mines;
  return ok(label, { ...result, done: true });
}

export function minesPick(s: GameState, tile: number): ActionResult {
  const p = s.casinoPending?.mines;
  if (!p) return fail('Start a round first.');
  if (!(Number.isInteger(tile) && tile >= 0 && tile < MINES_TILES)) return fail('No such tile.');
  if (p.opened.includes(tile)) return fail('That tile is already open.');
  if (p.field.includes(tile)) return minesEnd(s, 0, 'Boom. That tile hid a mine.');
  p.opened.push(tile);
  const mult = minesMultiplier(p.count, p.opened.length);
  if (p.opened.length === MINES_TILES - p.count || mult >= MINES_MAX) return minesEnd(s, round2(p.stake * mult), `Field cleared at ${mult}×: paid ${money(round2(p.stake * mult))}`);
  return ok(`Safe. ${mult}×`, { mult, opened: [...p.opened] });
}

export function minesCashOut(s: GameState): ActionResult {
  const p = s.casinoPending?.mines;
  if (!p) return fail('No round in play.');
  if (!p.opened.length) return fail('Open at least one tile before you cash out.');
  const mult = minesMultiplier(p.count, p.opened.length);
  const pay = round2(p.stake * mult);
  return minesEnd(s, pay, `Cashed out at ${mult}×: paid ${money(pay)}`);
}

// ---------------------------------------------------------------- Hi-Lo (one round spans several clicks)
const RANK_NAME = ['', 'an ace', 'a 2', 'a 3', 'a 4', 'a 5', 'a 6', 'a 7', 'an 8', 'a 9', 'a 10', 'a jack', 'a queen', 'a king'];
export function hiloBegin(s: GameState, site: string, stake: number): ActionResult {
  if (s.casinoPending?.hilo) return fail('Finish the round on the table first.');
  stake = round2(stake);
  const c = canStake(s, site, stake);
  if (!c.ok) return c;
  const fromBonus = stakeIn(s, site, stake);
  const card = useRng(s, (r) => drawCard(() => r.next()));
  pending(s).hilo = { site, stake, fromBonus, card, mult: hiloStart(), guesses: 0, trail: [] };
  return ok('Card dealt. Higher or lower?');
}

function hiloEnd(s: GameState, payout: number, label: string, last?: PlayingCard): ActionResult {
  const p = s.casinoPending!.hilo!;
  payOut(s, p.site, 'Hi-Lo', p.stake, payout, p.fromBonus);
  const result = { trail: JSON.parse(JSON.stringify(p.trail)), card: { ...p.card }, last: last ? { ...last } : null, payout, stake: p.stake };
  delete s.casinoPending!.hilo;
  return ok(label, { ...result, done: true });
}

export function hiloMove(s: GameState, move: HiloGuess | 'skip'): ActionResult {
  const p = s.casinoPending?.hilo;
  if (!p) return fail('Deal a card first.');
  const next = useRng(s, (r) => drawCard(() => r.next()));
  if (move === 'skip') {
    if (p.trail.filter((t) => t.guess === 'skip').length >= 52) return fail('That is enough skips for one round.');
    p.trail.push({ card: { ...p.card }, guess: 'skip' });
    p.card = next;
    return ok('Skipped.', { card: { ...next } });
  }
  if (!hiloWins(p.card.rank, next.rank, move)) {
    p.trail.push({ card: { ...p.card }, guess: move });
    return hiloEnd(s, 0, `The next card was ${RANK_NAME[next.rank]}. Round lost.`, next);
  }
  p.trail.push({ card: { ...p.card }, guess: move });
  if (hiloChance(p.card.rank, move) < 1) p.guesses++;
  p.mult = hiloNext(p.mult, p.card.rank, move);
  p.card = next;
  if (p.mult >= HILO_MAX) return hiloEnd(s, hiloPayout(p.stake, p.mult), `Top multiplier reached: paid ${money(hiloPayout(p.stake, p.mult))}`);
  return ok(`Right. ${(Math.floor(p.mult * 100) / 100).toFixed(2)}×`, { card: { ...next }, mult: p.mult });
}

export function hiloCashOut(s: GameState): ActionResult {
  const p = s.casinoPending?.hilo;
  if (!p) return fail('No round in play.');
  if (!p.guesses) return fail('Make at least one guess that is not a sure thing before you cash out.');
  const pay = hiloPayout(p.stake, p.mult);
  return hiloEnd(s, pay, `Cashed out: paid ${money(pay)}`);
}

/** At night, rounds left open finish: hands stand, kites use their auto cash-out, tickets are scratched,
 *  Mines and Hi-Lo cash out what they have (or return the stake if nothing was played). */
export function resolvePendingRounds(s: GameState) {
  const p = s.casinoPending;
  if (!p) return;
  if (p.mines) {
    if (p.mines.opened.length) minesCashOut(s);
    else minesEnd(s, p.mines.stake, 'Round cancelled: stake returned.');
  }
  if (p.hilo) {
    if (p.hilo.guesses) hiloCashOut(s);
    else hiloEnd(s, p.hilo.stake, 'Round cancelled: stake returned.');
  }
  if (p.bj) {
    while (p.bj.state.phase === 'player') useRng(s, (r) => bjAct(p.bj!.state, 'stand', () => r.next()));
    bjFinish(s);
  }
  if (p.kite) kiteCashOut(s, 0);
  if (p.scratch) revealScratch(s);
}
