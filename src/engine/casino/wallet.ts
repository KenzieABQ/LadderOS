// Casino wallets. Play money only: deposits come from the in-game bank and withdrawals go back to it.
// Gambling winnings never count toward milestones, goals or founding a company (see earnedNetWorth).
import { GAMBLING_LIMITS, WITHDRAW_DAYS, BONUS_MAX, BONUS_WAGER_MULT, BREAK_DAYS } from '../../config/casino';
import type { GameState, ActionResult, CasinoAccount } from '../types';
import { ok, fail } from '../types';
import { round2, useRng, notify } from '../util';
import { spend, deposit } from '../bank';
import { currentStage, playerStage } from '../jobs';
import { fmtDate } from '../calendar';

export function limits(s: GameState) {
  return GAMBLING_LIMITS[Math.max(currentStage(s), playerStage(s))] ?? GAMBLING_LIMITS[1];
}

export function casinoAccount(s: GameState, site: string): CasinoAccount | undefined {
  return s.casino[site];
}

export function onBreak(s: GameState): number {
  const until = Number(s.flags.casinoBreakUntil || 0);
  return until > s.time.day ? until : 0;
}

export function register(s: GameState, site: string, username: string): ActionResult {
  if (s.settings.hideGambling) return fail('Gambling content is hidden in Control Panel.');
  if (s.casino[site]) return fail('You already have an account.');
  if (!username.trim()) return fail('Choose a username.');
  s.casino[site] = { username: username.trim(), wallet: 0, bonus: 0, wagerLeft: 0, pending: [], history: [], deposited: 0, withdrawn: 0 };
  return ok('Account created. Play money only: deposits come from your in-game bank.');
}

export function depositTo(s: GameState, site: string, amount: number, takeBonus: boolean): ActionResult {
  const a = s.casino[site];
  if (!a) return fail('Register first.');
  if (s.settings.hideGambling) return fail('Gambling content is hidden in Control Panel.');
  const brk = onBreak(s);
  if (brk) return fail(`You are taking a break until ${fmtDate(brk)}. Deposits are closed until then.`);
  amount = round2(amount);
  if (!(amount >= 5)) return fail('Minimum deposit is $5.');
  if (!spend(s, amount, `Deposit: ${site}`, 'gambling')) return fail('Not enough money in your bank account.');
  a.wallet = round2(a.wallet + amount);
  a.deposited = round2(a.deposited + amount);
  if (takeBonus && !s.flags['bonus_' + site]) {
    const bonus = Math.min(BONUS_MAX, amount);
    a.bonus = round2(a.bonus + bonus);
    a.wagerLeft = round2(a.wagerLeft + bonus * BONUS_WAGER_MULT);
    s.flags['bonus_' + site] = true;
    return ok(`Deposited $${amount}. Bonus $${bonus} added: you must wager $${bonus * BONUS_WAGER_MULT} before you can withdraw anything.`);
  }
  return ok(`Deposited $${amount}.`);
}

export function withdrawFrom(s: GameState, site: string, amount: number): ActionResult {
  const a = s.casino[site];
  if (!a) return fail('No account.');
  amount = round2(amount);
  if (a.wagerLeft > 0) return fail(`Wagering requirement not met: $${a.wagerLeft.toFixed(2)} left to wager. (See terms.)`);
  if (!(amount > 0) || amount > a.wallet) return fail('Not enough in your casino wallet.');
  a.wallet = round2(a.wallet - amount);
  const days = useRng(s, (r) => r.int(WITHDRAW_DAYS[0], WITHDRAW_DAYS[1]));
  a.pending.push({ amount, day: s.time.day + days });
  return ok(`Withdrawal of $${amount} requested. Arrives in ${days} day${days > 1 ? 's' : ''}.`);
}

/** Terms §14.3: a bonus can be cancelled at any time. Bonus money and its winnings are removed. */
export function cancelBonus(s: GameState, site: string): ActionResult {
  const a = s.casino[site];
  if (!a) return fail('No account.');
  if (a.wagerLeft <= 0 && a.bonus <= 0) return fail('You have no active bonus.');
  const lost = a.bonus;
  a.bonus = 0;
  a.wagerLeft = 0;
  return ok(`Bonus cancelled. $${lost.toFixed(2)} of bonus money removed; your own balance can be withdrawn now.`);
}

export function takeBreak(s: GameState, days: number): ActionResult {
  if (!BREAK_DAYS.includes(days)) return fail('Choose 1, 7 or 30 days.');
  const until = Math.max(onBreak(s), s.time.day + days);
  s.flags.casinoBreakUntil = until;
  return ok(`Break set. Every casino in Port Halden will refuse your stakes and deposits until ${fmtDate(until)}. This cannot be shortened.`);
}

export function acknowledgeRealityCheck(s: GameState) {
  s.stats.roundsSinceCheck = 0;
}

/** Can the player put `stake` at risk right now? `midRound` skips the win limit (doubling a hand already in play). */
export function canStake(s: GameState, site: string, stake: number, midRound = false): ActionResult {
  if (s.settings.hideGambling) return fail('Gambling content is hidden in Control Panel.');
  const a = s.casino[site];
  if (!a) return fail('Register first.');
  const brk = onBreak(s);
  if (brk) return fail(`You are taking a break until ${fmtDate(brk)}.`);
  if (!(stake > 0)) return fail('Enter a stake.');
  if (stake > a.wallet + a.bonus + 1e-9) return fail('Not enough in your casino wallet. Deposit from your bank.');
  const l = limits(s);
  if (s.stats.stakedToday + stake > l.stake + 1e-9) return fail(`Daily stake limit reached ($${l.stake} at your career stage; $${Math.max(0, l.stake - s.stats.stakedToday).toFixed(2)} left today).`);
  if (!midRound && s.stats.gamblingNetToday >= l.win) return fail(`Daily win limit reached ($${l.win}). Come back tomorrow.`);
  return ok('ok');
}

/** Take a stake out of the wallet (bonus money first). Returns how much came from the bonus. */
export function stakeIn(s: GameState, site: string, stake: number): number {
  const a = s.casino[site]!;
  const fromBonus = Math.min(a.bonus, stake);
  a.bonus = round2(a.bonus - fromBonus);
  a.wallet = round2(a.wallet - (stake - fromBonus));
  if (a.wagerLeft > 0) a.wagerLeft = round2(Math.max(0, a.wagerLeft - stake));
  s.stats.wagered = round2(s.stats.wagered + stake);
  s.stats.stakedToday = round2(s.stats.stakedToday + stake);
  s.stats.gamblingNet = round2(s.stats.gamblingNet - stake);
  s.stats.gamblingNetToday = round2(s.stats.gamblingNetToday - stake);
  return fromBonus;
}

/** Pay a finished round. Winnings from bonus money stay locked as bonus until wagering is done. */
export function payOut(s: GameState, site: string, game: string, stake: number, payout: number, fromBonus: number) {
  const a = s.casino[site]!;
  const bonusShare = stake > 0 ? fromBonus / stake : 0;
  const toBonus = a.wagerLeft > 0 ? round2(payout * bonusShare) : 0;
  a.bonus = round2(a.bonus + toBonus);
  a.wallet = round2(a.wallet + payout - toBonus);
  if (a.wagerLeft <= 0 && a.bonus > 0) {
    a.wallet = round2(a.wallet + a.bonus);
    a.bonus = 0;
  }
  a.history.push({ day: s.time.day, game, stake: round2(stake), payout: round2(payout) });
  if (a.history.length > 200) a.history.shift();
  s.stats.gamblingNet = round2(s.stats.gamblingNet + payout);
  s.stats.gamblingNetToday = round2(s.stats.gamblingNetToday + payout);
  s.stats.casinoRounds = (s.stats.casinoRounds ?? 0) + 1;
  s.stats.roundsSinceCheck = (s.stats.roundsSinceCheck ?? 0) + 1;
}

/** A one-click round: stake in, payout out. */
export function settle(s: GameState, site: string, game: string, stake: number, payout: number) {
  const fromBonus = stakeIn(s, site, stake);
  payOut(s, site, game, stake, payout, fromBonus);
}

/** Lifetime result at one casino: what came back out (or is still there) minus what went in. */
export function siteNet(a: CasinoAccount): number {
  return round2(a.withdrawn + a.wallet + a.bonus + a.pending.reduce((t, p) => t + p.amount, 0) - a.deposited);
}

export function dailyCasino(s: GameState) {
  for (const [site, a] of Object.entries(s.casino)) {
    const due = a.pending.filter((p) => p.day <= s.time.day);
    if (!due.length) continue;
    a.pending = a.pending.filter((p) => p.day > s.time.day);
    const total = round2(due.reduce((t, p) => t + p.amount, 0));
    deposit(s, total, `Withdrawal from ${site}`, 'gambling');
    a.withdrawn = round2(a.withdrawn + total);
    notify(s, 'Casino withdrawal', `$${total} from ${site} arrived in your bank.`, 'money');
  }
  s.stats.stakedToday = 0;
  s.stats.gamblingNetToday = 0;
}
