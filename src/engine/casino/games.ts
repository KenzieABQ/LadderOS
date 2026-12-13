// Pure casino game logic. Every function takes a random source `rand` returning [0, 1),
// so the RTP tests can run millions of rounds without touching game state.
// Play money only: nothing here can be bought with or exchanged for anything real.
import {
  SLOT_STRIP, SLOT_PAYS, SLOT_CHERRY_PARTIAL, SLOT_LINES, type SlotSymbol,
  BJ_RULES, ROULETTE_POCKETS, ROULETTE_RED,
  SCRATCH_TICKETS, type ScratchKind,
  KITE_EDGE, KITE_MAX, DICE_EDGE, DICE_CHANCE, PEG_ROWS, PEG_MULTS, type PegRisk,
} from '../../config/casino';

export type Rand = () => number;
const r2 = (n: number) => Math.round(n * 100) / 100;

// ================================================================ Harbour Reels (slots)
export interface SlotSpin {
  stops: number[];
  /** grid[row][reel] */
  grid: SlotSymbol[][];
  wins: { line: number; symbol: SlotSymbol; count: number; pay: number }[];
  payout: number;
}

function linePay(a: SlotSymbol, b: SlotSymbol, c: SlotSymbol): { symbol: SlotSymbol; count: number; mult: number } | null {
  if (a === b && b === c) return { symbol: a, count: 3, mult: SLOT_PAYS[a] };
  if (a === 'cherry' && b === 'cherry') return { symbol: 'cherry', count: 2, mult: SLOT_CHERRY_PARTIAL.two };
  if (a === 'cherry') return { symbol: 'cherry', count: 1, mult: SLOT_CHERRY_PARTIAL.one };
  return null;
}

export function spinSlots(rand: Rand, stake: number): SlotSpin {
  const n = SLOT_STRIP.length;
  const stops = [0, 1, 2].map(() => Math.floor(rand() * n));
  const grid = [0, 1, 2].map((row) => stops.map((st) => SLOT_STRIP[(st + row) % n]));
  const lineStake = stake / SLOT_LINES.length;
  const wins: SlotSpin['wins'] = [];
  SLOT_LINES.forEach((rows, i) => {
    const w = linePay(grid[rows[0]][0], grid[rows[1]][1], grid[rows[2]][2]);
    if (w) wins.push({ line: i, symbol: w.symbol, count: w.count, pay: r2(lineStake * w.mult) });
  });
  return { stops, grid, wins, payout: r2(wins.reduce((t, w) => t + w.pay, 0)) };
}

/** Exact return to player: every line sees three independent stops, so one line's RTP is the game's RTP. */
export function slotsExactRTP(): number {
  const n = SLOT_STRIP.length;
  let total = 0;
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) for (let c = 0; c < n; c++) {
    const w = linePay(SLOT_STRIP[a], SLOT_STRIP[b], SLOT_STRIP[c]);
    if (w) total += w.mult;
  }
  return total / n ** 3;
}

// ================================================================ Gull 21 (blackjack)
export interface Card { rank: number; suit: number } // rank 1 (ace) to 13 (king)
export interface BJHand { cards: Card[]; stake: number; doubled: boolean; done: boolean; split: boolean }
export type BJOutcome = 'blackjack' | 'win' | 'push' | 'lose' | 'bust' | 'push22';
export interface BJState {
  dealer: Card[];
  hands: BJHand[];
  active: number;
  phase: 'player' | 'done';
  results: { outcome: BJOutcome; payout: number }[];
  payout: number;
}

export const cardValue = (c: Card) => (c.rank === 1 ? 11 : Math.min(10, c.rank));
export const drawCard = (rand: Rand): Card => ({ rank: 1 + Math.floor(rand() * 13), suit: Math.floor(rand() * 4) });

export function handValue(cards: Card[]): { total: number; soft: boolean } {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    total += cardValue(c);
    if (c.rank === 1) aces++;
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return { total, soft: aces > 0 };
}
const isBlackjack = (cards: Card[], split = false) => !split && cards.length === 2 && handValue(cards).total === 21;

export function bjDeal(rand: Rand, stake: number): BJState {
  const p1 = drawCard(rand), d1 = drawCard(rand), p2 = drawCard(rand), d2 = drawCard(rand);
  const st: BJState = { dealer: [d1, d2], hands: [{ cards: [p1, p2], stake, doubled: false, done: false, split: false }], active: 0, phase: 'player', results: [], payout: 0 };
  const playerBJ = isBlackjack(st.hands[0].cards);
  const dealerBJ = isBlackjack(st.dealer); // the dealer peeks, so a dealer blackjack ends the hand at once
  if (playerBJ || dealerBJ) {
    st.hands[0].done = true;
    finish(st, rand, false);
  }
  return st;
}

export function bjCanSplit(st: BJState): boolean {
  const h = st.hands[st.active];
  return st.phase === 'player' && !!h && h.cards.length === 2 && st.hands.length <= BJ_RULES.maxSplits && Math.min(10, h.cards[0].rank) === Math.min(10, h.cards[1].rank);
}
export function bjCanDouble(st: BJState): boolean {
  const h = st.hands[st.active];
  return st.phase === 'player' && !!h && h.cards.length === 2 && !h.done;
}
/** Extra stake an action needs (double and split put up one more base stake). */
export function bjExtraStake(st: BJState, action: 'hit' | 'stand' | 'double' | 'split'): number {
  return action === 'double' || action === 'split' ? st.hands[st.active].stake : 0;
}

export function bjAct(st: BJState, action: 'hit' | 'stand' | 'double' | 'split', rand: Rand): BJState {
  if (st.phase !== 'player') return st;
  const h = st.hands[st.active];
  if (action === 'hit') {
    h.cards.push(drawCard(rand));
    if (handValue(h.cards).total >= 21) h.done = true;
  } else if (action === 'stand') {
    h.done = true;
  } else if (action === 'double') {
    if (!bjCanDouble(st)) return st;
    h.stake *= 2;
    h.doubled = true;
    h.cards.push(drawCard(rand));
    h.done = true;
  } else if (action === 'split') {
    if (!bjCanSplit(st)) return st;
    const second: BJHand = { cards: [h.cards[1], drawCard(rand)], stake: h.stake, doubled: false, done: false, split: true };
    h.cards = [h.cards[0], drawCard(rand)];
    h.split = true;
    st.hands.splice(st.active + 1, 0, second);
    if (h.cards[0].rank === 1) {
      // split aces take one card each
      h.done = true;
      second.done = true;
    }
  }
  advance(st, rand);
  return st;
}

function advance(st: BJState, rand: Rand) {
  while (st.active < st.hands.length && st.hands[st.active].done) st.active++;
  if (st.active < st.hands.length) {
    const h = st.hands[st.active];
    if (handValue(h.cards).total >= 21) {
      h.done = true;
      advance(st, rand);
    }
    return;
  }
  finish(st, rand, true);
}

function finish(st: BJState, rand: Rand, dealerPlays: boolean) {
  st.phase = 'done';
  st.active = Math.min(st.active, st.hands.length - 1);
  const live = st.hands.some((h) => handValue(h.cards).total <= 21);
  if (dealerPlays && live) {
    for (;;) {
      const v = handValue(st.dealer);
      if (v.total > 17 || (v.total === 17 && (BJ_RULES.dealerStandsSoft17 || !v.soft))) break;
      st.dealer.push(drawCard(rand));
    }
  }
  const dv = handValue(st.dealer).total;
  const dealerBJ = isBlackjack(st.dealer);
  st.results = st.hands.map((h) => {
    const pv = handValue(h.cards).total;
    const playerBJ = isBlackjack(h.cards, h.split);
    if (playerBJ && dealerBJ) return { outcome: 'push', payout: h.stake };
    if (playerBJ) return { outcome: 'blackjack', payout: r2(h.stake * (1 + BJ_RULES.blackjackPays)) };
    if (dealerBJ) return { outcome: 'lose', payout: 0 };
    if (pv > 21) return { outcome: 'bust', payout: 0 };
    if (BJ_RULES.push22 && dv === 22) return { outcome: 'push22', payout: h.stake };
    if (dv > 21 || pv > dv) return { outcome: 'win', payout: h.stake * 2 };
    if (pv === dv) return { outcome: 'push', payout: h.stake };
    return { outcome: 'lose', payout: 0 };
  });
  st.payout = r2(st.results.reduce((t, x) => t + x.payout, 0));
}

/** Standard basic strategy (used by the RTP test, the balance bot and the in-game hint). */
export function bjBasicStrategy(st: BJState): 'hit' | 'stand' | 'double' | 'split' {
  const h = st.hands[st.active];
  const up = Math.min(10, st.dealer[0].rank === 1 ? 11 : st.dealer[0].rank);
  const v = handValue(h.cards);
  const canDouble = bjCanDouble(st);
  if (bjCanSplit(st)) {
    const r = Math.min(10, h.cards[0].rank);
    const split =
      r === 1 || r === 8 ? true
      : r === 9 ? up <= 9 && up !== 7
      : r === 7 ? up <= 7
      : r === 6 ? up <= 6
      : r === 4 ? up === 5 || up === 6
      : r === 3 || r === 2 ? up <= 7
      : false;
    if (split) return 'split';
  }
  if (v.soft && h.cards.length >= 2) {
    const t = v.total;
    if (t >= 19) return 'stand';
    if (t === 18) {
      if (up >= 3 && up <= 6 && canDouble) return 'double';
      return up >= 9 ? 'hit' : 'stand';
    }
    if (t === 17) return up >= 3 && up <= 6 && canDouble ? 'double' : 'hit';
    if (t === 16 || t === 15) return up >= 4 && up <= 6 && canDouble ? 'double' : 'hit';
    return up >= 5 && up <= 6 && canDouble ? 'double' : 'hit';
  }
  const t = v.total;
  if (t >= 17) return 'stand';
  if (t >= 13) return up <= 6 ? 'stand' : 'hit';
  if (t === 12) return up >= 4 && up <= 6 ? 'stand' : 'hit';
  if (t === 11) return canDouble && up <= 10 ? 'double' : 'hit';
  if (t === 10) return canDouble && up <= 9 ? 'double' : 'hit';
  if (t === 9) return canDouble && up >= 3 && up <= 6 ? 'double' : 'hit';
  return 'hit';
}

/** Play one full hand with basic strategy; returns [total staked, payout]. */
export function bjPlayBasic(rand: Rand, stake: number): [number, number] {
  const st = bjDeal(rand, stake);
  while (st.phase === 'player') bjAct(st, bjBasicStrategy(st), rand);
  return [st.hands.reduce((t, h) => t + h.stake, 0), st.payout];
}

// ================================================================ Double-Zero Wheel (roulette)
export type RouletteBet =
  | { kind: 'number'; n: number; amount: number } // 0-36, 37 = "00"
  | { kind: 'red' | 'black' | 'odd' | 'even' | 'low' | 'high'; amount: number }
  | { kind: 'dozen' | 'column'; n: 1 | 2 | 3; amount: number };

export const pocketLabel = (n: number) => (n === 37 ? '00' : String(n));
export const pocketColor = (n: number): 'green' | 'red' | 'black' => (n === 0 || n === 37 ? 'green' : ROULETTE_RED.includes(n) ? 'red' : 'black');

/** Gross multiple paid on a winning bet (stake included). */
export function betMultiple(kind: RouletteBet['kind']): number {
  return kind === 'number' ? 36 : kind === 'dozen' || kind === 'column' ? 3 : 2;
}

export function betWins(b: RouletteBet, n: number): boolean {
  const zero = n === 0 || n === 37;
  switch (b.kind) {
    case 'number': return b.n === n;
    case 'red': return !zero && ROULETTE_RED.includes(n);
    case 'black': return !zero && !ROULETTE_RED.includes(n);
    case 'odd': return !zero && n % 2 === 1;
    case 'even': return !zero && n % 2 === 0;
    case 'low': return !zero && n <= 18;
    case 'high': return !zero && n >= 19;
    case 'dozen': return !zero && Math.ceil(n / 12) === b.n;
    case 'column': return !zero && ((n - 1) % 3) + 1 === b.n;
  }
}

export function spinRoulette(rand: Rand, bets: RouletteBet[]): { pocket: number; payout: number; winners: number[] } {
  const pocket = Math.floor(rand() * ROULETTE_POCKETS);
  const winners: number[] = [];
  let payout = 0;
  bets.forEach((b, i) => {
    if (betWins(b, pocket)) {
      winners.push(i);
      payout += b.amount * betMultiple(b.kind);
    }
  });
  return { pocket, payout: r2(payout), winners };
}

/** Every bet on the wheel returns 36/38 (single numbers, even money, dozens, columns alike). */
export const rouletteExactRTP = () => 36 / ROULETTE_POCKETS;

// ================================================================ Scratch Gulls
export interface ScratchTicket { kind: ScratchKind; cells: number[]; prize: number }

export function scratchExactRTP(kind: ScratchKind): number {
  return SCRATCH_TICKETS[kind].table.reduce((t, [mult, p]) => t + mult * p, 0);
}

/** Nine amounts; exactly three match when the ticket wins, and no amount appears three times when it loses. */
export function buyScratch(rand: Rand, kind: ScratchKind): ScratchTicket {
  const t = SCRATCH_TICKETS[kind];
  let roll = rand();
  let mult = 0;
  for (const [m, p] of t.table) {
    if (roll < p) { mult = m; break; }
    roll -= p;
  }
  const amounts = t.table.map(([m]) => m * t.price);
  const prize = mult * t.price;
  const cells: number[] = [];
  if (prize) cells.push(prize, prize, prize);
  // fill the rest with other amounts, at most twice each
  const others = amounts.filter((a) => a !== prize);
  const counts = new Map<number, number>();
  while (cells.length < 9) {
    const a = others[Math.floor(rand() * others.length)];
    if ((counts.get(a) ?? 0) >= 2) continue;
    counts.set(a, (counts.get(a) ?? 0) + 1);
    cells.push(a);
  }
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  return { kind, cells, prize };
}

// ================================================================ Kite (crash)
/** Where the kite falls: P(still flying at x) = KITE_EDGE / x for every x ≥ 1.01. */
export function kiteFall(rand: Rand): number {
  const raw = KITE_EDGE / (1 - rand());
  return Math.min(KITE_MAX, Math.max(1, Math.floor(raw * 100) / 100));
}
export function kitePayout(stake: number, fall: number, cashOut: number): number {
  return cashOut >= 1.01 && cashOut <= fall ? r2(stake * cashOut) : 0;
}

// ================================================================ Dice
/** Payout multiple for a given win chance (percent): edge × 100 / chance, rounded down to 0.0001. */
export function diceMultiple(chance: number): number {
  const c = Math.max(DICE_CHANCE.min, Math.min(DICE_CHANCE.max, chance));
  return Math.floor((DICE_EDGE * 100 * 10000) / c) / 10000;
}
/** Roll 0.00-99.99. "under": win if roll < chance. "over": win if roll ≥ 100 − chance. */
export function rollDice(rand: Rand, stake: number, chance: number, dir: 'under' | 'over'): { roll: number; win: boolean; payout: number } {
  const roll = Math.floor(rand() * 10000) / 100;
  const win = dir === 'under' ? roll < chance : roll >= 100 - chance;
  return { roll, win, payout: win ? r2(stake * diceMultiple(chance)) : 0 };
}
export const diceExactRTP = (chance: number) => (chance / 100) * diceMultiple(chance);

// ================================================================ Pegfall
/** The ball takes PEG_ROWS left/right bounces; `path` lists them (1 = right). */
export function dropPeg(rand: Rand, stake: number, risk: PegRisk): { path: number[]; bin: number; mult: number; payout: number } {
  const path: number[] = [];
  for (let i = 0; i < PEG_ROWS; i++) path.push(rand() < 0.5 ? 0 : 1);
  const bin = path.reduce((t, x) => t + x, 0);
  const mult = PEG_MULTS[risk][bin];
  return { path, bin, mult, payout: r2(stake * mult) };
}
export function pegExactRTP(risk: PegRisk): number {
  let total = 0;
  let c = 1; // C(rows, k)
  for (let k = 0; k <= PEG_ROWS; k++) {
    total += c * PEG_MULTS[risk][k];
    c = (c * (PEG_ROWS - k)) / (k + 1);
  }
  return total / 2 ** PEG_ROWS;
}
export function pegBinChance(k: number): number {
  let c = 1;
  for (let i = 0; i < k; i++) c = (c * (PEG_ROWS - i)) / (i + 1);
  return c / 2 ** PEG_ROWS;
}
