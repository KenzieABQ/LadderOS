// Gambling limits and odds rules. Play money only.
export const RTP_MIN = 0.92;
export const RTP_MAX = 0.97;

/** Daily stake and win limits by career stage (index = stage). */
export const GAMBLING_LIMITS: Record<number, { stake: number; win: number }> = {
  1: { stake: 40, win: 150 },
  2: { stake: 120, win: 400 },
  3: { stake: 350, win: 1200 },
  4: { stake: 1000, win: 3500 },
  5: { stake: 3000, win: 10000 },
  6: { stake: 8000, win: 25000 },
  7: { stake: 20000, win: 60000 },
};

export const WITHDRAW_DAYS = [1, 3]; // min/max game days
export const MIN_AGE = 18;

/** Show a reality check after this many rounds since the last one. */
export const REALITY_CHECK_ROUNDS = 50;
/** Self-exclusion choices in game days. */
export const BREAK_DAYS = [1, 7, 30];
export const BONUS_WAGER_MULT = 30;
export const BONUS_MAX = 100;

// ---------------------------------------------------------------- Gilded Gull: Harbour Reels
// Three reels share one 32-stop strip. Five lines (three rows and two diagonals); stake is split across them.
export type SlotSymbol = 'gull' | 'seven' | 'bell' | 'anchor' | 'lemon' | 'cherry';
export const SLOT_STRIP: SlotSymbol[] = [
  'cherry', 'lemon', 'anchor', 'cherry', 'bell', 'lemon', 'cherry', 'seven', 'lemon', 'cherry', 'anchor', 'lemon', 'cherry', 'gull', 'cherry', 'lemon',
  'anchor', 'cherry', 'bell', 'lemon', 'cherry', 'lemon', 'anchor', 'cherry', 'seven', 'cherry', 'lemon', 'bell', 'cherry', 'anchor', 'lemon', 'cherry',
];
/** Pay for three of a kind on a line, as a multiple of the line stake (stake back included). */
export const SLOT_PAYS: Record<SlotSymbol, number> = { gull: 500, seven: 150, bell: 50, anchor: 22, lemon: 7, cherry: 4 };
/** Cherries counted from the left reel: one pays 1×, two pay 2× (three use SLOT_PAYS). */
export const SLOT_CHERRY_PARTIAL = { one: 1, two: 2 };
export const SLOT_LINES: [number, number, number][] = [
  [1, 1, 1], // middle row
  [0, 0, 0], // top row
  [2, 2, 2], // bottom row
  [0, 1, 2], // diagonal down
  [2, 1, 0], // diagonal up
];

// ---------------------------------------------------------------- Gilded Gull: Gull 21 (blackjack)
// Continuous shuffler (every card is drawn from a fresh shoe), dealer stands on all 17s,
// blackjack pays 2 to 1, but a dealer total of exactly 22 pushes every standing hand.
export const BJ_RULES = { blackjackPays: 2, dealerStandsSoft17: true, push22: true, maxSplits: 1 };

// ---------------------------------------------------------------- Gilded Gull: Double-Zero Wheel
export const ROULETTE_POCKETS = 38; // 0, 00 and 1-36
export const ROULETTE_RED = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];

// ---------------------------------------------------------------- Gilded Gull: Scratch Gulls
// Each row: [prize as a multiple of the ticket price, probability]. Match three amounts to win.
export const SCRATCH_TICKETS = {
  penny: { name: 'Penny Gull', price: 2, color: '#d4af37', table: [[1, 0.27], [2, 0.12], [5, 0.05], [20, 0.006], [100, 0.0006]] as [number, number][] },
  gold: { name: 'Gold Gull', price: 5, color: '#e0b84f', table: [[1, 0.22], [2, 0.12], [5, 0.05], [25, 0.006], [200, 0.0004]] as [number, number][] },
  treasure: { name: 'Treasure Gull', price: 20, color: '#f4d77a', table: [[1, 0.2], [2, 0.12], [5, 0.05], [25, 0.008], [500, 0.0001]] as [number, number][] },
};
export type ScratchKind = keyof typeof SCRATCH_TICKETS;

// ---------------------------------------------------------------- Tallwind: Kite (crash)
/** P(kite still flying at x) = KITE_EDGE / x, so every cash-out target returns KITE_EDGE on average. */
export const KITE_EDGE = 0.95;
export const KITE_MAX = 1000;
/** Animation speed: multiplier = e^(KITE_GROWTH × seconds). */
export const KITE_GROWTH = 0.12;

// ---------------------------------------------------------------- Tallwind: Dice
export const DICE_EDGE = 0.96;
export const DICE_CHANCE = { min: 2, max: 95 };

// ---------------------------------------------------------------- Tallwind: Pegfall
export const PEG_ROWS = 12;
/** Multipliers for bins 0..12 (symmetric). */
export const PEG_MULTS = {
  low: [10, 3, 1.6, 1.4, 1.1, 0.9, 0.5, 0.9, 1.1, 1.4, 1.6, 3, 10],
  medium: [33, 11, 4, 2.1, 1, 0.6, 0.2, 0.6, 1, 2.1, 4, 11, 33],
  high: [150, 24, 7, 2, 0.7, 0.2, 0.2, 0.2, 0.7, 2, 7, 24, 150],
};
export type PegRisk = keyof typeof PEG_MULTS;

// ---------------------------------------------------------------- Tallwind: Mines
// A 5×5 field. Each safe tile multiplies the win by (tiles left ÷ safe tiles left); the edge is taken once.
export const MINES_EDGE = 0.96;
export const MINES_TILES = 25;
export const MINES_MAX = 1000;

// ---------------------------------------------------------------- Tallwind: Limbo
/** P(result ≥ target) = LIMBO_EDGE / target. */
export const LIMBO_EDGE = 0.96;
export const LIMBO_MAX = 1000;

// ---------------------------------------------------------------- Tallwind: Hi-Lo
/** Each guess multiplies the win by 1 ÷ its chance; the edge is taken once per round. */
export const HILO_EDGE = 0.96;
export const HILO_MAX = 1000;

// ---------------------------------------------------------------- Gilded Gull: Harbour Keno
// Pick 1 to 10 numbers from 40; ten are drawn. KENO_PAYS[picks][hits] is the multiple of the stake paid (stake included).
export const KENO_NUMBERS = 40;
export const KENO_DRAWN = 10;
export const KENO_PAYS: Record<number, number[]> = {
  1: [0, 3.8],
  2: [0, 1, 9.8],
  3: [0, 0, 2.6, 48],
  4: [0, 0, 1.8, 8.5, 96],
  5: [0, 0, 1.4, 4, 14, 300],
  6: [0, 0, 1, 2.5, 8, 45, 630],
  7: [0, 0, 0.5, 2, 5, 22, 130, 870],
  8: [0, 0, 0, 1.8, 3.5, 14, 55, 370, 1800],
  9: [0, 0, 0, 1.3, 2.5, 7.5, 34, 130, 840, 4200],
  10: [0, 0, 0, 1.1, 1.9, 4.5, 16, 78, 390, 2000, 7800],
};

// ---------------------------------------------------------------- Gilded Gull: Captain's Wheel
// Thirty equal segments, in the order they sit on the wheel.
const MED = [1.5, 2, 1.5, 2, 3, 1.5, 2, 1.5, 2, 1.5, 3, 2, 1.5, 2, 1.5];
export const WHEEL_SEGMENTS = {
  low: [...Array(5)].flatMap(() => [1.5, 0, 1.5, 1.25, 1.5, 0]),
  medium: MED.flatMap((m) => [m, 0]),
  high: [28.5, ...Array(29).fill(0)] as number[],
};
export type WheelRisk = keyof typeof WHEEL_SEGMENTS;

// ---------------------------------------------------------------- Gilded Gull: Gull Baccarat
// Punto banco from a fresh shoe each hand. Totals returned, stake included. A tie returns player and banker bets.
export const BACCARAT_PAYS = { player: 1.95, banker: 1.9, tie: 10 };
export type BaccaratSide = keyof typeof BACCARAT_PAYS;
