import { describe, expect, it } from 'vitest';
import { handleOnline, memoryStore, OnlineError, type RoomView, type InboxItem } from '../api/online';

type Joined = RoomView & { me: { id: string; token: string } };

async function room(mode: 'ffa' | 'teams' = 'ffa') {
  const st = memoryStore();
  const host = (await handleOnline(st, { action: 'create', name: 'Ana', mode, endDay: 60, teams: ['Red', 'Blue'] }, 1000)) as Joined;
  return { st, host, code: host.room.code };
}

describe('online matches', () => {
  it('creates a room with a 6-character code, a seed and the host in it', async () => {
    const { host } = await room();
    expect(host.room.code).toMatch(/^[A-Z2-9]{6}$/);
    expect(host.room.seed).toBeGreaterThan(0);
    expect(host.players).toHaveLength(1);
    expect(host.players[0].name).toBe('Ana');
    expect(host.me.token.length).toBeGreaterThan(10);
    // the token is never shown to other players
    expect(JSON.stringify(host.players)).not.toContain(host.me.token);
  });

  it('lets others join, refuses duplicate names and unknown codes', async () => {
    const { st, code } = await room();
    const b = (await handleOnline(st, { action: 'join', code, name: 'Ben' }, 2000)) as Joined;
    expect(b.players.map((p) => p.name)).toEqual(['Ana', 'Ben']);
    await expect(handleOnline(st, { action: 'join', code, name: 'ana' })).rejects.toThrow(/already uses/);
    await expect(handleOnline(st, { action: 'join', code: 'ZZZZZZ', name: 'Cy' })).rejects.toBeInstanceOf(OnlineError);
    await expect(handleOnline(st, { action: 'sync', code, id: b.me.id, token: 'wrong' })).rejects.toThrow(/another browser/);
  });

  it('ranks players on the latest day everyone has reached', async () => {
    const { st, host, code } = await room();
    const b = (await handleOnline(st, { action: 'join', code, name: 'Ben' })) as Joined;
    const sync = (who: Joined, day: number, score: number) =>
      handleOnline(st, { action: 'sync', code, id: who.me.id, token: who.me.token, stats: { day, score, netWorth: score, stage: 2, title: 'Clerk' } }) as Promise<RoomView>;
    await sync(host, 5, 500);
    await sync(host, 20, 4000);
    const v = await sync(b, 10, 900);
    expect(v.commonDay).toBe(10);
    const ana = v.players.find((p) => p.name === 'Ana')!;
    const ben = v.players.find((p) => p.name === 'Ben')!;
    // Ana is further ahead in time, but on day 10 she had only her day-5 score
    expect(ana.score).toBe(4000);
    expect(ana.atCommon).toBe(500);
    expect(ben.atCommon).toBe(900);
    expect(ana.chart.at(-1)).toEqual([20, 4000]);
  });

  it('freezes the final score at the end of the last day', async () => {
    const { st, host, code } = await room();
    const auth = { code, id: host.me.id, token: host.me.token };
    let v = (await handleOnline(st, { action: 'sync', ...auth, stats: { day: 60, score: 8000, days: [[58, 7000], [59, 7600]] } })) as RoomView;
    expect(v.players[0].finished).toBe(false); // day 60 is still being played
    v = (await handleOnline(st, { action: 'sync', ...auth, stats: { day: 61, score: 9000, days: [[60, 8500]] } })) as RoomView;
    expect(v.players[0].finished).toBe(true);
    expect(v.players[0].final).toBe(8500);
    // later days and attempts to rewrite old days change nothing
    await handleOnline(st, { action: 'sync', ...auth, stats: { day: 80, score: 12000, days: [[59, 99999], [60, 99999]] } });
    const again = (await handleOnline(st, { action: 'view', code })) as RoomView;
    expect(again.finished).toBe(true);
    expect(again.players[0].final).toBe(8500);
    expect(again.players[0].chart.find(([d]) => d === 58)?.[1]).toBe(7000);
  });

  it('carries chat and lets players read only new messages', async () => {
    const { st, host, code } = await room();
    await handleOnline(st, { action: 'chat', code, id: host.me.id, token: host.me.token, text: 'Good luck  all', link: 'rungs.work/jobs' }, 5000);
    await expect(handleOnline(st, { action: 'chat', code, id: host.me.id, token: host.me.token, text: 'again' }, 5200)).rejects.toThrow(/Slow down/);
    const v = (await handleOnline(st, { action: 'view', code, since: 0 })) as RoomView;
    const mine = v.chat.find((m) => m.kind === 'chat')!;
    expect(mine.text).toBe('Good luck all');
    expect(mine.link).toBe('rungs.work/jobs');
    const later = (await handleOnline(st, { action: 'view', code, since: v.seq })) as RoomView;
    expect(later.chat).toHaveLength(0);
  });

  it('only lets teammates send money, within limits, and delivers it once', async () => {
    const { st, host, code } = await room('teams');
    const mate = (await handleOnline(st, { action: 'join', code, name: 'Ben', team: 'Red' })) as Joined;
    const rival = (await handleOnline(st, { action: 'join', code, name: 'Cy', team: 'Blue' })) as Joined;
    const auth = { code, id: host.me.id, token: host.me.token };
    await expect(handleOnline(st, { action: 'gift', ...auth, to: rival.me.id, amount: 50 })).rejects.toThrow(/teammates/);
    await expect(handleOnline(st, { action: 'gift', ...auth, to: mate.me.id, amount: 50000 })).resolves.toEqual({ ok: true }); // capped
    const v = (await handleOnline(st, { action: 'sync', code, id: mate.me.id, token: mate.me.token, stats: { day: 1, score: 0 } })) as RoomView & { inbox: InboxItem[] };
    expect(v.inbox).toHaveLength(1);
    expect(v.inbox[0]).toMatchObject({ kind: 'gift', amount: 10000, name: 'Ana' });
    expect(v.inbox[0].id).toBeGreaterThan(0);
    await handleOnline(st, { action: 'ack', code, id: mate.me.id, token: mate.me.token, n: 1 });
    const v2 = (await handleOnline(st, { action: 'sync', code, id: mate.me.id, token: mate.me.token, stats: { day: 1, score: 0 } })) as { inbox: InboxItem[] };
    expect(v2.inbox).toHaveLength(0);
  });

  it('needs a job before referring someone', async () => {
    const { st, host, code } = await room();
    const b = (await handleOnline(st, { action: 'join', code, name: 'Ben' })) as Joined;
    const auth = { code, id: host.me.id, token: host.me.token };
    await expect(handleOnline(st, { action: 'refer', ...auth, to: b.me.id })).rejects.toThrow(/once you have a job/);
    await handleOnline(st, { action: 'sync', ...auth, stats: { day: 3, score: 100, companyId: 'harbourline', company: 'Harbourline Logistics' } });
    await handleOnline(st, { action: 'refer', ...auth, to: b.me.id });
    const v = (await handleOnline(st, { action: 'sync', code, id: b.me.id, token: b.me.token, stats: { day: 1, score: 0 } })) as { inbox: InboxItem[] };
    expect(v.inbox[0]).toMatchObject({ kind: 'referral', companyId: 'harbourline', company: 'Harbourline Logistics' });
  });

  it('splits teams and totals their scores', async () => {
    const { st, code } = await room('teams');
    await handleOnline(st, { action: 'join', code, name: 'Ben' });
    await handleOnline(st, { action: 'join', code, name: 'Cy' });
    const v = (await handleOnline(st, { action: 'view', code })) as RoomView;
    expect(v.teams.map((t) => t.members).sort()).toEqual([1, 2]);
  });
});

// ---------------------------------------------------------------- the save's side of a match
import { newGame } from '../src/engine/state';
import type { GameState } from '../src/engine/types';
import { matchScore, recordMatchDay, takeGift, refundGift, receiveFromPlayer, unsentDays, playerReferral } from '../src/engine/online';
import { earnedNetWorth } from '../src/engine/progression';
import { advanceDay } from '../src/engine/time';
import { interviewChance, makeListing, titleOf } from '../src/engine/jobs';
import { cashTotal } from '../src/engine/bank';

const linked = (mode: 'ffa' | 'teams' = 'teams'): GameState => {
  const s = newGame({ name: 'Online Player', age: 22, education: 'highschool', strength: 'people', seed: 4242, skipTutorial: true });
  s.online = { code: 'ABC234', playerId: 'p1', name: 'Ana', roomName: 'Test', mode, team: mode === 'teams' ? 'Red' : null, endDay: 60, scores: [], sent: 1, applied: [] };
  return s;
};

describe('match score in the save', () => {
  it('gifts move cash but not the score of either player', () => {
    const a = linked();
    const b = linked();
    const before = [matchScore(a), matchScore(b)];
    const cashA = cashTotal(a);
    expect(takeGift(a, 'Ben', 40)).toBeNull();
    expect(cashTotal(a)).toBeCloseTo(cashA - 40, 2);
    expect(receiveFromPlayer(b, { id: 7, kind: 'gift', name: 'Ana', amount: 40 })).toBe(true);
    expect(matchScore(a)).toBeCloseTo(before[0], 2);
    expect(matchScore(b)).toBeCloseTo(before[1], 2);
    // a gift never unlocks milestones or stages for the receiver
    expect(earnedNetWorth(b)).toBeCloseTo(before[1], 2);
    // the same delivery twice pays once
    expect(receiveFromPlayer(b, { id: 7, kind: 'gift', name: 'Ana', amount: 40 })).toBe(false);
    expect(b.mail.filter((m) => m.subject.includes('sent you')).length).toBe(1);
  });

  it('refunds a gift the server could not deliver, and refuses gifts outside team matches', () => {
    const a = linked();
    const cash = cashTotal(a);
    takeGift(a, 'Ben', 30);
    refundGift(a, 'Ben', 30);
    expect(cashTotal(a)).toBeCloseTo(cash, 2);
    expect(a.stats.giftsNet).toBe(0);
    expect(takeGift(linked('ffa'), 'Ben', 10)).toMatch(/team matches/);
    expect(takeGift(a, 'Ben', 1e9)).toMatch(/between/);
  });

  it('keeps one score per day and lists the days the server has not seen', () => {
    const s = linked();
    advanceDay(s);
    advanceDay(s);
    expect(s.time.day).toBe(3);
    expect(s.online!.scores).toHaveLength(3);
    expect(unsentDays(s).map(([d]) => d)).toEqual([1, 2, 3]);
    s.online!.sent = 3;
    expect(unsentDays(s).map(([d]) => d)).toEqual([3]);
    recordMatchDay(s);
    expect(s.online!.scores[2]).toBe(matchScore(s));
  });

  it('a referral from another player raises interview odds at that company for 30 days', () => {
    const s = linked();
    const l = s.listings.find((x) => !x.referral && !x.headhunter) ?? makeListing(s, titleOf(s.listings[0]?.titleId ?? 'barista'), s.companies[0]);
    const app = { tailoring: 0.5 };
    const base = interviewChance(s, l, app);
    receiveFromPlayer(s, { id: 9, kind: 'referral', name: 'Ben', companyId: l.companyId, company: 'Somewhere' });
    expect(playerReferral(s, l.companyId)).toBe(true);
    expect(interviewChance(s, l, app)).toBeGreaterThan(base);
    s.time.day += 31;
    expect(playerReferral(s, l.companyId)).toBe(false);
  });
});
