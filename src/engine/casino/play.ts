// State-changing casino actions. All randomness goes through the game's seeded RNG.
import type { GameState, ActionResult } from '../types';
import { ok, fail } from '../types';
import { useRng, round2 } from '../util';
import { canStake, stakeIn, payOut, settle } from './wallet';
import {
  spinSlots, spinRoulette, betMultiple, buyScratch, bjDeal, bjAct, bjExtraStake, bjCanDouble, bjCanSplit,
  kiteFall, kitePayout, rollDice, dropPeg, type RouletteBet, type BJState,
} from './games';
import { SCRATCH_TICKETS, DICE_CHANCE, KITE_MAX, type ScratchKind, type PegRisk } from '../../config/casino';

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

/** At night, rounds left open finish: hands stand, kites use their auto cash-out, tickets are scratched. */
export function resolvePendingRounds(s: GameState) {
  const p = s.casinoPending;
  if (!p) return;
  if (p.bj) {
    while (p.bj.state.phase === 'player') useRng(s, (r) => bjAct(p.bj!.state, 'stand', () => r.next()));
    bjFinish(s);
  }
  if (p.kite) kiteCashOut(s, 0);
  if (p.scratch) revealScratch(s);
}
