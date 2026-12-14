// The game's half of an online match. The server (api/online.ts) only stores what players report;
// everything that changes the save happens here so it stays testable and deterministic.
import type { GameState } from './types';
import { netWorth } from './progression';
import { deposit, spend, spendable } from './bank';
import { sendMail } from './mail';
import { notify, round2, log } from './util';

/** Gifts land in the inbox with this sender so they are easy to tell apart from real mail. */
export const LEAGUE_DOMAIN = 'ladderleague.live';
export const GIFT_MAX = 10000;
/** A referral from another player lasts this many in-game days. */
export const REFERRAL_DAYS = 30;

/**
 * The number an online match ranks you by: net worth without gambling profit, inheritance
 * or money other players sent you. Money you send away does not lower it either, so gifts
 * move cash between teammates without moving the standings.
 */
export function matchScore(s: GameState): number {
  return round2(netWorth(s) - Math.max(0, s.stats.gamblingNet) - (s.stats.inherited ?? 0) - (s.stats.giftsNet ?? 0));
}

/** Store today's score; called after every day change and before each upload. */
export function recordMatchDay(s: GameState) {
  const o = s.online;
  if (!o) return;
  const d = s.time.day;
  if (d > o.endDay) return;
  const last = o.scores.length ? o.scores[o.scores.length - 1] : 0;
  while (o.scores.length < d - 1) o.scores.push(last);
  o.scores[d - 1] = matchScore(s);
}

export function matchOver(s: GameState): boolean {
  return !!s.online && s.time.day > s.online.endDay;
}

/** Day d's entries that the server has not confirmed yet, as [day, score] pairs. */
export function unsentDays(s: GameState): [number, number][] {
  const o = s.online;
  if (!o) return [];
  recordMatchDay(s);
  const out: [number, number][] = [];
  for (let d = Math.max(1, o.sent); d <= o.scores.length; d++) out.push([d, o.scores[d - 1]]);
  return out;
}

export function currentEmployer(s: GameState): { id: string; name: string } | null {
  if (!s.job) return null;
  const c = s.companies.find((x) => x.id === s.job!.companyId);
  return c ? { id: c.id, name: c.name } : null;
}

// ---------------------------------------------------------------- team money
/** Take money out before the server is asked to deliver it; undo with refundGift if that fails. */
export function takeGift(s: GameState, to: string, amount: number): string | null {
  if (!s.online) return 'You are not in an online match.';
  if (s.online.mode !== 'teams') return 'Money can only be sent in team matches.';
  if (matchOver(s)) return 'This match has finished.';
  const a = round2(amount);
  if (!(a >= 1) || a > GIFT_MAX) return `Send between $1 and $${GIFT_MAX.toLocaleString('en-US')}.`;
  if (spendable(s) < a) return 'Your current account does not have that much.';
  if (!spend(s, a, `Sent to ${to} (team match)`, 'transfer')) return 'Your current account does not have that much.';
  s.stats.giftsNet = round2((s.stats.giftsNet ?? 0) - a);
  return null;
}

export function refundGift(s: GameState, to: string, amount: number) {
  const a = round2(amount);
  deposit(s, a, `Returned: transfer to ${to} did not go through`, 'transfer');
  s.stats.giftsNet = round2((s.stats.giftsNet ?? 0) + a);
}

export interface InboxEntry { id: number; kind: 'gift' | 'referral'; name: string; amount?: number; companyId?: string; company?: string; note?: string }

/** Apply something another player sent. Returns false when it was already applied. */
export function receiveFromPlayer(s: GameState, e: InboxEntry): boolean {
  const o = s.online;
  if (!o || o.applied.includes(e.id)) return false;
  o.applied.push(e.id);
  if (o.applied.length > 80) o.applied.splice(0, o.applied.length - 80);
  const note = e.note ? `\n\nTheir note: "${e.note}"` : '';
  if (e.kind === 'gift' && e.amount && e.amount > 0) {
    const a = Math.min(GIFT_MAX, round2(e.amount));
    deposit(s, a, `From ${e.name} (team match)`, 'transfer');
    s.stats.giftsNet = round2((s.stats.giftsNet ?? 0) + a);
    sendMail(s, {
      from: `match@${LEAGUE_DOMAIN}`, fromName: 'Ladder League', category: 'social', silent: true,
      subject: `${e.name} sent you $${a.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      body: `Your teammate ${e.name} sent you $${a.toLocaleString('en-US', { minimumFractionDigits: 2 })}. It is in your current account now.\n\nMoney from other players never counts toward your match score, so use it for whatever helps most: rent, a course, a deposit on a car or the first shares of a portfolio.${note}`,
      actions: [{ id: 'open', label: 'Open match page', kind: 'open_url', payload: `${LEAGUE_DOMAIN}/match`, tone: 'primary' }],
    });
    notify(s, `${e.name} sent you money`, `$${a.toLocaleString('en-US')} arrived in your current account.`, 'money', 'bank');
    log(s, `${e.name} sent $${a.toLocaleString('en-US')} (team match).`, 'money');
    return true;
  }
  if (e.kind === 'referral' && e.companyId) {
    const known = s.companies.find((c) => c.id === e.companyId);
    const company = known?.name ?? e.company ?? 'their employer';
    s.flags['ref:' + e.companyId] = s.time.day + REFERRAL_DAYS;
    sendMail(s, {
      from: `match@${LEAGUE_DOMAIN}`, fromName: 'Ladder League', category: 'job', silent: true,
      subject: `${e.name} referred you to ${company}`,
      body: `${e.name} works at ${company} and put your name forward.\n\nFor the next ${REFERRAL_DAYS} days, applications you send to ${company} go in as referrals: they are much more likely to lead to an interview, and a little more likely to end in an offer. You still need the skills the job asks for.${note}`,
      actions: [{ id: 'jobs', label: `Search jobs at ${company}`, kind: 'open_url', payload: `rungs.jobs/jobs?q=${encodeURIComponent(company)}`, tone: 'primary' }],
    });
    notify(s, 'Referral received', `${e.name} referred you to ${company}.`, 'info', 'mail');
    return true;
  }
  return true;
}

/** An application to this company counts as a referral (another player in your match works there). */
export function playerReferral(s: GameState, companyId: string): boolean {
  return Number(s.flags['ref:' + companyId] ?? 0) >= s.time.day;
}

/** First mail and bookmark of a save that plays in an online match. */
export function welcomeToMatch(s: GameState) {
  const o = s.online;
  if (!o) return;
  if (!s.browser.bookmarks.some((b) => b.url.startsWith(LEAGUE_DOMAIN))) s.browser.bookmarks.unshift({ url: `${LEAGUE_DOMAIN}/match`, title: 'Ladder League' });
  const teams = o.mode === 'teams';
  const lines = [
    `Welcome to the match, ${o.name}.`,
    '',
    `Everyone in this match lives in the same Port Halden: the same companies, the same start date and the same difficulty. The race ends on day ${o.endDay}. Whoever has the highest score at the end of that day wins${teams ? `, and the team with the highest total takes the team title. You play for ${o.team}` : ''}.`,
    '',
    'How the score works',
    '• It is your net worth: cash, savings, investments, home, car and business, minus debts.',
    '• Casino winnings, inheritance and money other players send you do not count. Casino losses do.',
    '• Standings compare everyone on the latest day all players have reached, so racing through days does not win by itself.',
    '',
    'Working together',
    `• Refer a player to the company you work for: their applications there count as referrals for ${REFERRAL_DAYS} days.`,
    ...(teams ? [`• Send teammates up to $${GIFT_MAX.toLocaleString('en-US')} at a time when rent is due or a deal needs cash. Gifts never change anyone's score.`] : []),
    '• Chat with everyone on the match page.',
    '',
    `Share the code ${o.code} with anyone who wants to join. Friends who do not play can follow the race on the public standings page.`,
  ];
  sendMail(s, {
    from: `match@${LEAGUE_DOMAIN}`, fromName: 'Ladder League', category: 'system', silent: true,
    subject: `You are in "${o.roomName}" (match ${o.code})`,
    body: lines.join('\n'),
    actions: [{ id: 'open', label: 'Open the match page', kind: 'open_url', payload: `${LEAGUE_DOMAIN}/match`, tone: 'primary' }],
  });
}
