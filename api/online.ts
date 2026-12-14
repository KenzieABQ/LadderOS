// Online matches: rooms, standings, chat, team gifts and job referrals.
//
// On Vercel this file is a serverless function at /api/online. It keeps rooms in Upstash Redis
// (add "Upstash for Redis" from the Vercel Marketplace: it sets KV_REST_API_URL and KV_REST_API_TOKEN).
// `npm run dev` serves the same handler from memory, so matches work locally without any setup.
//
// The file has no relative imports on purpose: Vercel compiles it on its own.
// Players only ever send a display name and their in-game numbers. No accounts, emails or real money.

// ================================================================ storage
export interface Store {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  del(key: string): Promise<void>;
  incr(key: string): Promise<number>;
  sadd(key: string, member: string): Promise<void>;
  srem(key: string, member: string): Promise<void>;
  smembers(key: string): Promise<string[]>;
  rpush(key: string, value: string): Promise<number>;
  lrange(key: string, start: number, stop: number): Promise<string[]>;
  ltrim(key: string, start: number, stop: number): Promise<void>;
  mget(keys: string[]): Promise<(string | null)[]>;
  expire(key: string, seconds: number): Promise<void>;
}

/** Everything in one process. Used by the dev server and the tests. */
export function memoryStore(): Store {
  const kv = new Map<string, string>();
  const sets = new Map<string, Set<string>>();
  const lists = new Map<string, string[]>();
  const list = (k: string) => { let l = lists.get(k); if (!l) lists.set(k, (l = [])); return l; };
  const norm = (n: number, len: number) => (n < 0 ? len + n : n);
  return {
    async get(k) { return kv.get(k) ?? null; },
    async set(k, v) { kv.set(k, v); },
    async del(k) { kv.delete(k); sets.delete(k); lists.delete(k); },
    async incr(k) { const n = Number(kv.get(k) ?? 0) + 1; kv.set(k, String(n)); return n; },
    async sadd(k, m) { let s = sets.get(k); if (!s) sets.set(k, (s = new Set())); s.add(m); },
    async srem(k, m) { sets.get(k)?.delete(m); },
    async smembers(k) { return [...(sets.get(k) ?? [])]; },
    async rpush(k, v) { return list(k).push(v); },
    async lrange(k, a, b) { const l = list(k); return l.slice(norm(a, l.length), norm(b, l.length) + 1); },
    async ltrim(k, a, b) { const l = list(k); lists.set(k, l.slice(norm(a, l.length), norm(b, l.length) + 1)); },
    async mget(keys) { return keys.map((k) => kv.get(k) ?? null); },
    async expire() { /* memory rooms live as long as the dev server */ },
  };
}

/** Upstash Redis over its REST API, so the function needs no extra packages. */
export function upstashStore(url: string, token: string): Store {
  const call = async (...args: (string | number)[]) => {
    const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
    const j = (await r.json()) as { result?: unknown; error?: string };
    if (!r.ok || j.error) throw new Error(`storage: ${j.error ?? r.status}`);
    return j.result;
  };
  return {
    async get(k) { return (await call('GET', k)) as string | null; },
    async set(k, v) { await call('SET', k, v); },
    async del(k) { await call('DEL', k); },
    async incr(k) { return Number(await call('INCR', k)); },
    async sadd(k, m) { await call('SADD', k, m); },
    async srem(k, m) { await call('SREM', k, m); },
    async smembers(k) { return ((await call('SMEMBERS', k)) as string[]) ?? []; },
    async rpush(k, v) { return Number(await call('RPUSH', k, v)); },
    async lrange(k, a, b) { return ((await call('LRANGE', k, a, b)) as string[]) ?? []; },
    async ltrim(k, a, b) { await call('LTRIM', k, a, b); },
    async mget(keys) { return keys.length ? ((await call('MGET', ...keys)) as (string | null)[]) : []; },
    async expire(k, s) { await call('EXPIRE', k, s); },
  };
}

// ================================================================ data
export type Mode = 'ffa' | 'teams';
export interface RoomMeta {
  code: string;
  name: string;
  seed: number;
  mode: Mode;
  /** The race ends on this in-game day. */
  endDay: number;
  difficulty: 'relaxed' | 'realistic' | 'hardcore';
  teams: string[];
  hostId: string;
  created: number;
}
export interface PlayerRec {
  id: string;
  token: string;
  name: string;
  team: string | null;
  joined: number;
  lastSeen: number;
  day: number;
  /** Earned net worth: gambling profit, inheritance and gifts from other players never count. */
  score: number;
  netWorth: number;
  stage: number;
  title: string;
  companyId: string | null;
  company: string | null;
  /** hist[d - 1] = score at the end of day d. */
  hist: number[];
  lastChat: number;
  /** When this player last refreshed the room's expiry (refreshing on every sync would waste storage calls). */
  touched?: number;
}
export interface PublicPlayer {
  id: string; name: string; team: string | null; day: number; score: number; netWorth: number; stage: number; title: string;
  company: string | null; companyId: string | null; lastSeen: number; finished: boolean; final: number | null; atCommon: number; chart: [number, number][];
}
export interface ChatMsg { seq: number; at: number; from: string; name: string; team: string | null; text: string; link?: string; kind: 'chat' | 'system' }
export interface InboxItem { id: number; kind: 'gift' | 'referral'; at: number; from: string; name: string; amount?: number; companyId?: string; company?: string; note?: string }
export interface RoomView {
  room: RoomMeta;
  players: PublicPlayer[];
  /** The latest in-game day every player has reached: standings compare scores on this day. */
  commonDay: number;
  teams: { name: string; score: number; members: number }[];
  chat: ChatMsg[];
  seq: number;
  finished: boolean;
}

const TTL = 60 * 60 * 24 * 45; // rooms are forgotten 45 days after the last activity
const MAX_PLAYERS = 12;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const k = {
  room: (c: string) => `lb:room:${c}`,
  players: (c: string) => `lb:room:${c}:players`,
  player: (c: string, id: string) => `lb:room:${c}:p:${id}`,
  chat: (c: string) => `lb:room:${c}:chat`,
  seq: (c: string) => `lb:room:${c}:seq`,
  inbox: (c: string, id: string) => `lb:room:${c}:inbox:${id}`,
};

export class OnlineError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
const bad = (msg: string, status = 400): never => { throw new OnlineError(status, msg); };

function randomId(len: number, chars = 'abcdefghijklmnopqrstuvwxyz0123456789'): string {
  const a = new Uint32Array(len);
  globalThis.crypto.getRandomValues(a);
  return [...a].map((x) => chars[x % chars.length]).join('');
}
const clean = (s: unknown, max: number) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const num = (x: unknown, lo: number, hi: number, dflt = 0) => { const n = Number(x); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt; };

function scoreAt(p: PlayerRec, day: number): number {
  if (day < 1 || !p.hist.length) return 0;
  return p.hist[Math.min(day, p.hist.length) - 1] ?? 0;
}

function publicPlayer(p: PlayerRec, room: RoomMeta, commonDay: number): PublicPlayer {
  const finished = p.day > room.endDay;
  const upto = Math.min(p.hist.length, room.endDay);
  const step = Math.max(1, Math.ceil(room.endDay / 60));
  const chart: [number, number][] = [];
  for (let d = 1; d <= upto; d += step) chart.push([d, p.hist[d - 1]]);
  if (upto && chart.at(-1)?.[0] !== upto) chart.push([upto, p.hist[upto - 1]]);
  return {
    id: p.id, name: p.name, team: p.team, day: p.day, score: p.score, netWorth: p.netWorth, stage: p.stage, title: p.title,
    company: p.company, companyId: p.companyId, lastSeen: p.lastSeen, finished, final: finished ? scoreAt(p, room.endDay) : null,
    atCommon: scoreAt(p, commonDay), chart,
  };
}

async function loadRoom(st: Store, code: string): Promise<RoomMeta> {
  const raw = await st.get(k.room(code));
  if (!raw) bad('No match with that code. Check it with the person who invited you.', 404);
  return JSON.parse(raw!) as RoomMeta;
}
async function loadPlayers(st: Store, code: string): Promise<PlayerRec[]> {
  const ids = await st.smembers(k.players(code));
  const raw = await st.mget(ids.map((id) => k.player(code, id)));
  return raw.filter((x): x is string => !!x).map((x) => JSON.parse(x) as PlayerRec).sort((a, b) => a.joined - b.joined);
}
async function auth(st: Store, code: string, id: unknown, token: unknown): Promise<PlayerRec> {
  const raw = await st.get(k.player(code, clean(id, 40)));
  if (!raw) bad('You are not in this match any more.', 403);
  const p = JSON.parse(raw!) as PlayerRec;
  if (p.token !== token) bad('This match belongs to another browser.', 403);
  return p;
}
async function touch(st: Store, code: string, ids: string[]) {
  await Promise.all([k.room(code), k.players(code), k.chat(code), k.seq(code), ...ids.map((id) => k.player(code, id))].map((x) => st.expire(x, TTL)));
}
async function system(st: Store, code: string, text: string, now: number) {
  const seq = await st.incr(k.seq(code));
  await st.rpush(k.chat(code), JSON.stringify({ seq, at: now, from: '', name: 'Match', team: null, text, kind: 'system' } satisfies ChatMsg));
  await st.ltrim(k.chat(code), -200, -1);
}

async function view(st: Store, room: RoomMeta, since: number): Promise<RoomView> {
  const players = await loadPlayers(st, room.code);
  const commonDay = players.length ? Math.min(room.endDay, ...players.map((p) => p.day)) : 1;
  const pub = players.map((p) => publicPlayer(p, room, commonDay));
  const seq = Number((await st.get(k.seq(room.code))) ?? 0);
  const chatRaw = seq > since ? await st.lrange(k.chat(room.code), -80, -1) : [];
  const chat = chatRaw.map((x) => JSON.parse(x) as ChatMsg).filter((m) => m.seq > since);
  const teams = room.mode === 'teams'
    ? room.teams.map((name) => { const ms = pub.filter((p) => p.team === name); return { name, members: ms.length, score: Math.round(ms.reduce((t, p) => t + p.atCommon, 0) * 100) / 100 }; })
    : [];
  return { room, players: pub, commonDay, teams, chat, seq, finished: pub.length > 0 && pub.every((p) => p.finished) };
}

function newPlayer(name: string, team: string | null, now: number): PlayerRec {
  return { id: randomId(10), token: randomId(24), name, team, joined: now, lastSeen: now, day: 1, score: 0, netWorth: 0, stage: 1, title: 'Looking for work', companyId: null, company: null, hist: [], lastChat: 0 };
}

// ================================================================ actions
export async function handleOnline(st: Store, body: Record<string, unknown>, now = Date.now()): Promise<unknown> {
  const action = String(body.action ?? '');
  const code = clean(body.code, 8).toUpperCase();

  if (action === 'create') {
    const name = clean(body.name, 24);
    if (name.length < 2) bad('Choose a display name of at least 2 characters.');
    const mode: Mode = body.mode === 'teams' ? 'teams' : 'ffa';
    const endDay = [60, 90, 180, 365].includes(Number(body.endDay)) ? Number(body.endDay) : 90;
    const difficulty = (['relaxed', 'realistic', 'hardcore'] as const).find((d) => d === body.difficulty) ?? 'realistic';
    const teams = mode === 'teams'
      ? (Array.isArray(body.teams) ? body.teams : []).map((t) => clean(t, 18)).filter(Boolean).slice(0, 4)
      : [];
    if (mode === 'teams' && teams.length < 2) teams.splice(0, teams.length, 'Harbour', 'Ridge');
    let c = '';
    for (let i = 0; i < 8 && !c; i++) { const x = randomId(6, CODE_CHARS); if (!(await st.get(k.room(x)))) c = x; }
    if (!c) bad('Could not find a free match code. Try again.', 503);
    const host = newPlayer(name, mode === 'teams' ? (teams.includes(clean(body.team, 18)) ? clean(body.team, 18) : teams[0]) : null, now);
    const seedArr = new Uint32Array(1);
    globalThis.crypto.getRandomValues(seedArr);
    const room: RoomMeta = { code: c, name: clean(body.roomName, 40) || `${name}'s match`, seed: seedArr[0] >>> 1, mode, endDay, difficulty, teams, hostId: host.id, created: now };
    await st.set(k.room(c), JSON.stringify(room));
    await st.set(k.player(c, host.id), JSON.stringify(host));
    await st.sadd(k.players(c), host.id);
    await system(st, c, `${name} opened the match. Race to day ${endDay}.`, now);
    await touch(st, c, [host.id]);
    return { ...(await view(st, room, 0)), me: { id: host.id, token: host.token } };
  }

  if (!/^[A-Z0-9]{6}$/.test(code)) bad('A match code has 6 letters and numbers.');
  const room = await loadRoom(st, code);

  if (action === 'view') return view(st, room, num(body.since, 0, 1e12));

  if (action === 'join') {
    const name = clean(body.name, 24);
    if (name.length < 2) bad('Choose a display name of at least 2 characters.');
    const players = await loadPlayers(st, code);
    if (players.length >= MAX_PLAYERS) bad(`This match is full (${MAX_PLAYERS} players).`, 409);
    if (players.some((p) => p.name.toLowerCase() === name.toLowerCase())) bad('Someone in this match already uses that name.', 409);
    let team: string | null = null;
    if (room.mode === 'teams') {
      const want = clean(body.team, 18);
      team = room.teams.includes(want) ? want : room.teams.map((t) => [t, players.filter((p) => p.team === t).length] as const).sort((a, b) => a[1] - b[1])[0][0];
    }
    const p = newPlayer(name, team, now);
    await st.set(k.player(code, p.id), JSON.stringify(p));
    await st.sadd(k.players(code), p.id);
    await system(st, code, `${name} joined${team ? ` team ${team}` : ''}.`, now);
    await touch(st, code, [p.id]);
    return { ...(await view(st, room, 0)), me: { id: p.id, token: p.token } };
  }

  const me = await auth(st, code, body.id, body.token);

  if (action === 'sync') {
    const s = (body.stats ?? {}) as Record<string, unknown>;
    const day = Math.floor(num(s.day, 1, 100000, me.day));
    const score = Math.round(num(s.score, -1e9, 1e12) * 100) / 100;
    if (day >= me.day) {
      // the save sends [day, score] for every day the server has not seen yet; days already stored never change
      const days = (Array.isArray(s.days) ? s.days : []).slice(-800)
        .filter((x): x is [number, number] => Array.isArray(x) && Number.isFinite(Number(x[0])) && Number.isFinite(Number(x[1])))
        .map(([d, v]) => [Math.floor(Number(d)), Math.round(num(v, -1e9, 1e12) * 100) / 100] as [number, number]);
      days.push([day, score]);
      days.sort((a, b) => a[0] - b[0]);
      const open = me.day; // the only stored day that may still change is the one the player was in the middle of
      for (const [d, v] of days) {
        if (d < 1 || d > room.endDay || d < me.hist.length || (d === me.hist.length && d < open)) continue;
        const last = me.hist.length ? me.hist[me.hist.length - 1] : 0;
        while (me.hist.length < d - 1) me.hist.push(last);
        me.hist[d - 1] = v;
      }
      me.day = day;
      me.score = score;
      me.netWorth = Math.round(num(s.netWorth, -1e9, 1e12) * 100) / 100;
      me.stage = Math.floor(num(s.stage, 1, 7, 1));
      me.title = clean(s.title, 60) || 'Looking for work';
      me.company = clean(s.company, 60) || null;
      me.companyId = clean(s.companyId, 40) || null;
    }
    me.lastSeen = now;
    const refresh = now - (me.touched ?? 0) > 6 * 3600_000;
    if (refresh) me.touched = now;
    await st.set(k.player(code, me.id), JSON.stringify(me));
    if (refresh) await touch(st, code, [me.id]);
    const inbox = (await st.lrange(k.inbox(code, me.id), 0, -1)).map((x) => JSON.parse(x) as InboxItem);
    return { ...(await view(st, room, num(body.since, 0, 1e12))), inbox, stored: me.hist.length };
  }

  if (action === 'ack') {
    const n = Math.floor(num(body.n, 0, 1000));
    if (n > 0) await st.ltrim(k.inbox(code, me.id), n, -1);
    return { ok: true };
  }

  if (action === 'chat') {
    const text = clean(body.text, 300);
    if (!text) bad('Write a message first.');
    if (now - me.lastChat < 1000) bad('Slow down a little.', 429);
    const link = clean(body.link, 120);
    me.lastChat = now;
    await st.set(k.player(code, me.id), JSON.stringify(me));
    const seq = await st.incr(k.seq(code));
    const msg: ChatMsg = { seq, at: now, from: me.id, name: me.name, team: me.team, text, kind: 'chat', ...(link && /^[a-z0-9.-]+\.[a-z]{2,}(\/[^\s]*)?$/i.test(link) ? { link } : {}) };
    await st.rpush(k.chat(code), JSON.stringify(msg));
    await st.ltrim(k.chat(code), -200, -1);
    return { ok: true, msg };
  }

  if (action === 'gift' || action === 'refer') {
    const to = clean(body.to, 40);
    const raw = await st.get(k.player(code, to));
    if (!raw || to === me.id) bad('Choose another player in this match.');
    const other = JSON.parse(raw!) as PlayerRec;
    let item: InboxItem;
    if (action === 'gift') {
      if (room.mode !== 'teams' || !me.team || other.team !== me.team) bad('You can only send money to your own teammates.', 403);
      const amount = Math.round(num(body.amount, 0, 10000) * 100) / 100;
      if (amount < 1) bad('Send between $1 and $10,000.');
      item = { id: await st.incr(k.seq(code)), kind: 'gift', at: now, from: me.id, name: me.name, amount, note: clean(body.note, 120) || undefined };
      await system(st, code, `${me.name} sent ${other.name} $${amount.toLocaleString('en-US')}.`, now);
    } else {
      if (!me.companyId || !me.company) bad('You can refer people to your employer once you have a job.');
      item = { id: await st.incr(k.seq(code)), kind: 'referral', at: now, from: me.id, name: me.name, companyId: me.companyId!, company: me.company!, note: clean(body.note, 120) || undefined };
      await system(st, code, `${me.name} referred ${other.name} to ${me.company}.`, now);
    }
    await st.rpush(k.inbox(code, other.id), JSON.stringify(item));
    await st.expire(k.inbox(code, other.id), TTL);
    return { ok: true };
  }

  if (action === 'leave') {
    await st.srem(k.players(code), me.id);
    await st.del(k.player(code, me.id));
    await system(st, code, `${me.name} left the match.`, now);
    return { ok: true };
  }

  return bad('Unknown action.');
}

// ================================================================ HTTP (Vercel and the dev server)
let cached: Store | null | undefined;
export function storeFromEnv(env: Record<string, string | undefined> = process.env): Store | null {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? upstashStore(url, token) : null;
}

const json = (status: number, data: unknown) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export async function respond(st: Store | null, body: Record<string, unknown>): Promise<Response> {
  if (!st) return json(503, { error: 'Online matches are not set up on this server yet. The host needs to add an Upstash Redis store to the Vercel project.', setup: true });
  try {
    return json(200, await handleOnline(st, body));
  } catch (e) {
    if (e instanceof OnlineError) return json(e.status, { error: e.message });
    return json(500, { error: 'The match server had a problem. Try again in a moment.' });
  }
}

export async function POST(request: Request): Promise<Response> {
  if (cached === undefined) cached = storeFromEnv();
  let body: Record<string, unknown>;
  try { body = (await request.json()) as Record<string, unknown>; } catch { return json(400, { error: 'Bad request.' }); }
  return respond(cached, body);
}

export async function GET(request: Request): Promise<Response> {
  if (cached === undefined) cached = storeFromEnv();
  const u = new URL(request.url);
  if (u.searchParams.get('health') !== null) return json(200, { ok: true, storage: !!cached });
  return respond(cached, { action: 'view', code: u.searchParams.get('code') ?? '', since: u.searchParams.get('since') ?? 0 });
}
