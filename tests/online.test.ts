import { describe, expect, it } from 'vitest';
import { handleOnline, memoryStore, OnlineError, type RoomView, type InboxItem } from '../api/online';

type Joined = RoomView & { me: { id: string; token: string } };
type Call = (body: Record<string, unknown>, now?: number) => Promise<unknown>;

// The same rules run in two places: api/online.ts (dev server and Vercel) and supabase/ladder_online.sql
// (the hosted game on Supabase). Every room test runs against both. The SQL side needs a local Postgres with
// that file and tests/sql/ladder_test_hooks.sql loaded, served by PostgREST at LADDER_PGRST_URL (see README).
const PGRST = process.env.LADDER_PGRST_URL;
const BACKENDS: { name: string; fresh: () => Call }[] = [
  { name: 'api/online.ts', fresh: () => { const st = memoryStore(); return (b, now) => handleOnline(st, b, now); } },
  ...(PGRST ? [{
    name: 'supabase/ladder_online.sql',
    fresh: (): Call => async (body, now) => {
      const r = await fetch(`${PGRST}/rpc/ladder_online_test`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body, now_ms: now ?? null }) });
      const j = (await r.json()) as Record<string, unknown>;
      if (!r.ok) throw new Error(`PostgREST ${r.status}: ${JSON.stringify(j)}`);
      if (j && typeof j.error === 'string') throw new OnlineError(Number(j.status) || 400, j.error);
      return j;
    },
  }] : []),
];

describe.each(BACKENDS)('online matches ($name)', ({ fresh }) => {
  async function room(mode: 'ffa' | 'teams' = 'ffa') {
    const call = fresh();
    const host = (await call({ action: 'create', name: 'Ana', mode, endDay: 60, teams: ['Red', 'Blue'] }, 1000)) as Joined;
    return { call, host, code: host.room.code };
  }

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
    const { call, code } = await room();
    const b = (await call({ action: 'join', code, name: 'Ben' }, 2000)) as Joined;
    expect(b.players.map((p) => p.name)).toEqual(['Ana', 'Ben']);
    await expect(call({ action: 'join', code, name: 'ana' })).rejects.toThrow(/already uses/);
    await expect(call({ action: 'join', code: 'ZZZZZZ', name: 'Cy' })).rejects.toBeInstanceOf(OnlineError);
    await expect(call({ action: 'sync', code, id: b.me.id, token: 'wrong' })).rejects.toThrow(/another browser/);
  });

  it('ranks players on the latest day everyone has reached', async () => {
    const { call, host, code } = await room();
    const b = (await call({ action: 'join', code, name: 'Ben' })) as Joined;
    const sync = (who: Joined, day: number, score: number) =>
      call({ action: 'sync', code, id: who.me.id, token: who.me.token, stats: { day, score, netWorth: score, stage: 2, title: 'Clerk' } }) as Promise<RoomView>;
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
    const { call, host, code } = await room();
    const auth = { code, id: host.me.id, token: host.me.token };
    let v = (await call({ action: 'sync', ...auth, stats: { day: 60, score: 8000, days: [[58, 7000], [59, 7600]] } })) as RoomView;
    expect(v.players[0].finished).toBe(false); // day 60 is still being played
    v = (await call({ action: 'sync', ...auth, stats: { day: 61, score: 9000, days: [[60, 8500]] } })) as RoomView;
    expect(v.players[0].finished).toBe(true);
    expect(v.players[0].final).toBe(8500);
    // later days and attempts to rewrite old days change nothing
    await call({ action: 'sync', ...auth, stats: { day: 80, score: 12000, days: [[59, 99999], [60, 99999]] } });
    const again = (await call({ action: 'view', code })) as RoomView;
    expect(again.finished).toBe(true);
    expect(again.players[0].final).toBe(8500);
    expect(again.players[0].chart.find(([d]) => d === 58)?.[1]).toBe(7000);
  });

  it('carries chat and lets players read only new messages', async () => {
    const { call, host, code } = await room();
    await call({ action: 'chat', code, id: host.me.id, token: host.me.token, text: 'Good luck  all', link: 'rungs.work/jobs' }, 5000);
    await expect(call({ action: 'chat', code, id: host.me.id, token: host.me.token, text: 'again' }, 5200)).rejects.toThrow(/Slow down/);
    const v = (await call({ action: 'view', code, since: 0 })) as RoomView;
    const mine = v.chat.find((m) => m.kind === 'chat')!;
    expect(mine.text).toBe('Good luck all');
    expect(mine.link).toBe('rungs.work/jobs');
    const later = (await call({ action: 'view', code, since: v.seq })) as RoomView;
    expect(later.chat).toHaveLength(0);
  });

  it('only lets teammates send money, within limits, and delivers it once', async () => {
    const { call, host, code } = await room('teams');
    const mate = (await call({ action: 'join', code, name: 'Ben', team: 'Red' })) as Joined;
    const rival = (await call({ action: 'join', code, name: 'Cy', team: 'Blue' })) as Joined;
    const auth = { code, id: host.me.id, token: host.me.token };
    await expect(call({ action: 'gift', ...auth, to: rival.me.id, amount: 50 })).rejects.toThrow(/teammates/);
    await expect(call({ action: 'gift', ...auth, to: mate.me.id, amount: 50000 })).resolves.toEqual({ ok: true }); // capped
    const v = (await call({ action: 'sync', code, id: mate.me.id, token: mate.me.token, stats: { day: 1, score: 0 } })) as RoomView & { inbox: InboxItem[] };
    expect(v.inbox).toHaveLength(1);
    expect(v.inbox[0]).toMatchObject({ kind: 'gift', amount: 10000, name: 'Ana' });
    expect(v.inbox[0].id).toBeGreaterThan(0);
    await call({ action: 'ack', code, id: mate.me.id, token: mate.me.token, n: 1 });
    const v2 = (await call({ action: 'sync', code, id: mate.me.id, token: mate.me.token, stats: { day: 1, score: 0 } })) as { inbox: InboxItem[] };
    expect(v2.inbox).toHaveLength(0);
  });

  it('needs a job before referring someone', async () => {
    const { call, host, code } = await room();
    const b = (await call({ action: 'join', code, name: 'Ben' })) as Joined;
    const auth = { code, id: host.me.id, token: host.me.token };
    await expect(call({ action: 'refer', ...auth, to: b.me.id })).rejects.toThrow(/once you have a job/);
    await call({ action: 'sync', ...auth, stats: { day: 3, score: 100, companyId: 'harbourline', company: 'Harbourline Logistics' } });
    await call({ action: 'refer', ...auth, to: b.me.id });
    const v = (await call({ action: 'sync', code, id: b.me.id, token: b.me.token, stats: { day: 1, score: 0 } })) as { inbox: InboxItem[] };
    expect(v.inbox[0]).toMatchObject({ kind: 'referral', companyId: 'harbourline', company: 'Harbourline Logistics' });
  });

  it('caps a match at 12 players, balances teams and lets players leave', async () => {
    const { call, host, code } = await room('teams');
    const joined: Joined[] = [];
    for (let i = 1; i < 12; i++) joined.push((await call({ action: 'join', code, name: `Player ${i}` })) as Joined);
    await expect(call({ action: 'join', code, name: 'One too many' })).rejects.toThrow(/full/);
    const v = (await call({ action: 'view', code })) as RoomView;
    expect(v.teams.map((t) => t.members)).toEqual([6, 6]);
    await call({ action: 'leave', code, id: joined[0].me.id, token: joined[0].me.token });
    await expect(call({ action: 'sync', code, id: joined[0].me.id, token: joined[0].me.token })).rejects.toThrow(/not in this match/);
    const after = (await call({ action: 'view', code, since: v.seq })) as RoomView;
    expect(after.players).toHaveLength(11);
    expect(after.chat.at(-1)?.text).toBe('Player 1 left the match.');
    expect(host.room.hostId).toBe(host.me.id);
  });

  it('changes nothing when a request is refused', async () => {
    const { call, host, code } = await room('teams');
    const rival = (await call({ action: 'join', code, name: 'Cy', team: 'Blue' })) as Joined;
    const before = (await call({ action: 'view', code })) as RoomView;
    await expect(call({ action: 'gift', code, id: host.me.id, token: host.me.token, to: rival.me.id, amount: 20 })).rejects.toThrow(/teammates/);
    await expect(call({ action: 'gift', code, id: host.me.id, token: host.me.token, to: host.me.id, amount: 20 })).rejects.toThrow(/another player/);
    await expect(call({ action: 'chat', code, id: host.me.id, token: host.me.token, text: '   ' })).rejects.toThrow(/Write a message/);
    await expect(call({ action: 'dance', code, id: host.me.id, token: host.me.token })).rejects.toThrow(/Unknown action/);
    const after = (await call({ action: 'view', code })) as RoomView;
    expect(after.seq).toBe(before.seq);
  });

  it('splits teams and totals their scores', async () => {
    const { call, code } = await room('teams');
    await call({ action: 'join', code, name: 'Ben' });
    await call({ action: 'join', code, name: 'Cy' });
    const v = (await call({ action: 'view', code })) as RoomView;
    expect(v.teams.map((t) => t.members).sort()).toEqual([1, 2]);
  });
});

// Both servers must give the game the same answers. Ids, tokens and codes are random, so they are
// replaced by names before comparing.
describe.runIf(PGRST)('api/online.ts and supabase/ladder_online.sql agree', () => {
  it('returns the same views for the same match', async () => {
    const runs = await Promise.all(BACKENDS.map(async ({ fresh }) => {
      const call = fresh();
      const out: unknown[] = [];
      const a = (await call({ action: 'create', name: '  Ana\t', roomName: 'Friday race', mode: 'teams', endDay: 90, teams: ['Red', '', 'Blue', 'Green'], team: 'Blue', difficulty: 'hardcore' }, 1000)) as Joined;
      const code = a.room.code;
      const b = (await call({ action: 'join', code, name: 'Ben' }, 2000)) as Joined;
      const c = (await call({ action: 'join', code, name: 'Cy', team: 'Blue' }, 3000)) as Joined;
      const ids: Record<string, string> = { [a.me.id]: 'A', [b.me.id]: 'B', [c.me.id]: 'C' };
      const sync = (who: Joined, stats: Record<string, unknown>, now: number) => call({ action: 'sync', code, id: who.me.id, token: who.me.token, stats, since: 0 }, now);
      out.push(await sync(a, { day: 4, score: 1234.567, netWorth: 1500.111, stage: 2, title: 'Barista', company: 'Copperleaf', companyId: 'co_1', days: [[1, 10], [2, 20.5], [3, 30]] }, 4000));
      out.push(await sync(b, { day: 2, score: -40, days: [[1, '5']] }, 5000));
      out.push(await sync(c, { day: 95, score: 9000, days: [[90, 8000], [91, 1]] }, 6000));
      out.push(await call({ action: 'chat', code, id: a.me.id, token: a.me.token, text: 'hello   team', link: 'rungs.work/x' }, 7000));
      out.push(await call({ action: 'gift', code, id: a.me.id, token: a.me.token, to: c.me.id, amount: 1234.5, note: 'rent' }, 8000));
      out.push(await call({ action: 'refer', code, id: a.me.id, token: a.me.token, to: b.me.id }, 9000));
      out.push(await sync(c, { day: 96, score: 9100 }, 10000));
      out.push(await call({ action: 'ack', code, id: c.me.id, token: c.me.token, n: 1 }, 11000));
      out.push(await call({ action: 'view', code, since: 2 }, 12000));
      const json = JSON.stringify(out).replace(/"[a-z0-9]{10}"/g, (m) => JSON.stringify(ids[m.slice(1, -1)] ?? m)).split(code).join('CODE');
      return JSON.parse(json, (k, v) => (k === 'seed' || k === 'token' || k === 'lastSeen' ? 0 : v)) as unknown;
    }));
    expect(runs[1]).toEqual(runs[0]);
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
