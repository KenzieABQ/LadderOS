// Pure casino game logic. Every function takes a random source `rand` returning [0, 1),
// so the RTP tests can run millions of rounds without touching game state.
// Play money only: nothing here can be bought with or exchanged for anything real.
import {
  SLOT_STRIP, SLOT_PAYS, SLOT_CHERRY_PARTIAL, SLOT_LINES, type SlotSymbol,
  BJ_RULES, ROULETTE_POCKETS, ROULETTE_RED,
  SCRATCH_TICKETS, type ScratchKind,
  KITE_EDGE, KITE_MAX, DICE_EDGE, DICE_CHANCE, PEG_ROWS, PEG_MULTS, type PegRisk,
  MINES_EDGE, MINES_TILES, MINES_MAX, LIMBO_EDGE, LIMBO_MAX, HILO_EDGE, HILO_MAX,
  KENO_NUMBERS, KENO_DRAWN, KENO_PAYS, WHEEL_SEGMENTS, type WheelRisk, BACCARAT_PAYS, type BaccaratSide,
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

// ================================================================ Mines
/** Raw (unrounded) multiplier after `safe` safe tiles with `mines` mines on the field. */
export function minesRaw(mines: number, safe: number): number {
  let m = MINES_EDGE;
  for (let i = 0; i < safe; i++) m *= (MINES_TILES - i) / (MINES_TILES - mines - i);
  return m;
}
/** Multiplier paid when cashing out after `safe` safe tiles, rounded down to the cent and capped. */
export function minesMultiplier(mines: number, safe: number): number {
  return Math.min(MINES_MAX, Math.floor(minesRaw(mines, safe) * 100 + 1e-9) / 100);
}
/** Chance of finding `safe` safe tiles in a row. */
export function minesSurvive(mines: number, safe: number): number {
  let p = 1;
  for (let i = 0; i < safe; i++) p *= (MINES_TILES - mines - i) / (MINES_TILES - i);
  return p;
}
/** The mine positions (0-24), decided when the round starts. */
export function placeMines(rand: Rand, mines: number): number[] {
  const tiles = [...Array(MINES_TILES).keys()];
  for (let i = 0; i < mines; i++) {
    const j = i + Math.floor(rand() * (MINES_TILES - i));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  return tiles.slice(0, mines).sort((a, b) => a - b);
}
/** Return of the strategy "open `safe` tiles, then cash out". */
export const minesExactRTP = (mines: number, safe: number) => minesSurvive(mines, safe) * minesMultiplier(mines, safe);
/** One whole round for the simulator: the mines are placed at random, so opening tiles 0, 1, 2… is as good as any order. */
export function minesPlay(rand: Rand, stake: number, mines: number, target: number): number {
  const field = placeMines(rand, mines);
  for (let k = 0; k < target; k++) if (field.includes(k)) return 0;
  return r2(stake * minesMultiplier(mines, target));
}

// ================================================================ Limbo
/** The result: P(result ≥ x) = LIMBO_EDGE / x. */
export function limboResult(rand: Rand): number {
  const raw = LIMBO_EDGE / (1 - rand());
  return Math.min(LIMBO_MAX, Math.max(1, Math.floor(raw * 100) / 100));
}
export function playLimboRound(rand: Rand, stake: number, target: number): { result: number; win: boolean; payout: number } {
  const result = limboResult(rand);
  const win = result >= target;
  return { result, win, payout: win ? r2(stake * target) : 0 };
}

// ================================================================ Hi-Lo
export type HiloGuess = 'higher' | 'lower';
/** Chance the next card is "higher or same" / "lower or same" than `rank` (ace low, fresh deck each card). */
export const hiloChance = (rank: number, guess: HiloGuess) => (guess === 'higher' ? (14 - rank) / 13 : rank / 13);
export const hiloStart = () => HILO_EDGE;
/** The multiplier after a correct guess. */
export const hiloNext = (mult: number, rank: number, guess: HiloGuess) => Math.min(HILO_MAX, mult / hiloChance(rank, guess));
export const hiloPayout = (stake: number, mult: number) => r2(stake * Math.floor(Math.min(HILO_MAX, mult) * 100 + 1e-9) / 100);
export const hiloWins = (from: number, to: number, guess: HiloGuess) => (guess === 'higher' ? to >= from : to <= from);
/** One whole round for the simulator: always take the likelier side, cash out after `steps` guesses that move the multiplier. */
export function hiloPlay(rand: Rand, stake: number, steps: number): number {
  let card = drawCard(rand).rank;
  let mult = hiloStart();
  let made = 0;
  while (made < steps) {
    const guess: HiloGuess = hiloChance(card, 'higher') >= hiloChance(card, 'lower') ? 'higher' : 'lower';
    const next = drawCard(rand).rank;
    if (!hiloWins(card, next, guess)) return 0;
    if (hiloChance(card, guess) < 1) made++;
    mult = hiloNext(mult, card, guess);
    card = next;
    if (mult >= HILO_MAX) break;
  }
  return hiloPayout(stake, mult);
}

// ================================================================ Harbour Keno
export function kenoDraw(rand: Rand): number[] {
  const balls = [...Array(KENO_NUMBERS)].map((_, i) => i + 1);
  for (let i = 0; i < KENO_DRAWN; i++) {
    const j = i + Math.floor(rand() * (KENO_NUMBERS - i));
    [balls[i], balls[j]] = [balls[j], balls[i]];
  }
  return balls.slice(0, KENO_DRAWN);
}
export function kenoRound(rand: Rand, stake: number, picks: number[]): { drawn: number[]; hits: number; mult: number; payout: number } {
  const drawn = kenoDraw(rand);
  const hits = picks.filter((n) => drawn.includes(n)).length;
  const mult = KENO_PAYS[picks.length]?.[hits] ?? 0;
  return { drawn, hits, mult, payout: r2(stake * mult) };
}
const choose = (n: number, k: number) => { let c = 1; for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1); return c; };
/** Chance of exactly `hits` hits with `picks` numbers chosen. */
export const kenoHitChance = (picks: number, hits: number) => (choose(KENO_DRAWN, hits) * choose(KENO_NUMBERS - KENO_DRAWN, picks - hits)) / choose(KENO_NUMBERS, picks);
export const kenoExactRTP = (picks: number) => KENO_PAYS[picks].reduce((t, m, h) => t + m * kenoHitChance(picks, h), 0);

// ================================================================ Captain's Wheel
export function spinWheelRound(rand: Rand, stake: number, risk: WheelRisk): { index: number; mult: number; payout: number } {
  const segs = WHEEL_SEGMENTS[risk];
  const index = Math.floor(rand() * segs.length);
  return { index, mult: segs[index], payout: r2(stake * segs[index]) };
}
export const wheelExactRTP = (risk: WheelRisk) => WHEEL_SEGMENTS[risk].reduce((t, m) => t + m, 0) / WHEEL_SEGMENTS[risk].length;

// ================================================================ Gull Baccarat
export const bacValue = (c: Card) => (c.rank >= 10 ? 0 : c.rank);
const bacTotal = (cs: Card[]) => cs.reduce((t, c) => t + bacValue(c), 0) % 10;
/** Does the banker draw a third card, given the banker total and the player's third card value (null if none)? */
export function bankerDraws(total: number, third: number | null): boolean {
  if (third === null) return total <= 5;
  if (total <= 2) return true;
  if (total === 3) return third !== 8;
  if (total === 4) return third >= 2 && third <= 7;
  if (total === 5) return third >= 4 && third <= 7;
  if (total === 6) return third === 6 || third === 7;
  return false;
}
export interface BaccaratHand { player: Card[]; banker: Card[]; playerTotal: number; bankerTotal: number; winner: BaccaratSide }
export function dealBaccarat(rand: Rand): BaccaratHand {
  const player = [drawCard(rand), drawCard(rand)];
  const banker = [drawCard(rand), drawCard(rand)];
  let pt = bacTotal(player);
  let bt = bacTotal(banker);
  if (pt < 8 && bt < 8) {
    let third: number | null = null;
    if (pt <= 5) {
      const c = drawCard(rand);
      player.push(c);
      third = bacValue(c);
      pt = bacTotal(player);
    }
    if (bankerDraws(bt, third)) {
      banker.push(drawCard(rand));
      bt = bacTotal(banker);
    }
  }
  return { player, banker, playerTotal: pt, bankerTotal: bt, winner: pt > bt ? 'player' : bt > pt ? 'banker' : 'tie' };
}
export function baccaratPayout(bets: Partial<Record<BaccaratSide, number>>, winner: BaccaratSide): number {
  let paid = 0;
  for (const [side, amt] of Object.entries(bets) as [BaccaratSide, number][]) {
    if (!amt) continue;
    if (side === winner) paid += amt * BACCARAT_PAYS[side];
    else if (winner === 'tie') paid += amt; // player and banker bets push on a tie
  }
  return r2(paid);
}
let bacOdds: Record<BaccaratSide, number> | null = null;
/** Exact chances of each outcome, by enumerating every card value (fresh shoe each card). */
export function baccaratOdds(): Record<BaccaratSide, number> {
  if (bacOdds) return bacOdds;
  const pv = [4 / 13, ...Array(9).fill(1 / 13)] as number[]; // value 0 (10, J, Q, K) and 1-9
  const res = { player: 0, banker: 0, tie: 0 };
  const add = (pt: number, bt: number, q: number) => { res[pt > bt ? 'player' : bt > pt ? 'banker' : 'tie'] += q; };
  for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) for (let c = 0; c < 10; c++) for (let d = 0; d < 10; d++) {
    const q = pv[a] * pv[b] * pv[c] * pv[d];
    const pt = (a + b) % 10;
    const bt = (c + d) % 10;
    if (pt >= 8 || bt >= 8) { add(pt, bt, q); continue; }
    if (pt <= 5) {
      for (let e = 0; e < 10; e++) {
        const pt3 = (pt + e) % 10;
        if (bankerDraws(bt, e)) for (let f = 0; f < 10; f++) add(pt3, (bt + f) % 10, q * pv[e] * pv[f]);
        else add(pt3, bt, q * pv[e]);
      }
    } else if (bankerDraws(bt, null)) for (let f = 0; f < 10; f++) add(pt, (bt + f) % 10, q * pv[f]);
    else add(pt, bt, q);
  }
  return (bacOdds = res);
}
export function baccaratExactRTP(side: BaccaratSide): number {
  const o = baccaratOdds();
  return o[side] * BACCARAT_PAYS[side] + (side === 'tie' ? 0 : o.tie);
}
