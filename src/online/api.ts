// Talks to the match server (api/online.ts). Shapes are repeated here because that file is
// compiled on its own by the host and cannot share imports with the game.
import { rawStorage } from '../store/storage';
import { SUPABASE } from './config';

export type MatchMode = 'ffa' | 'teams';
export interface RoomMeta { code: string; name: string; seed: number; mode: MatchMode; endDay: number; difficulty: 'relaxed' | 'realistic' | 'hardcore'; teams: string[]; hostId: string; created: number }
export interface PublicPlayer {
  id: string; name: string; team: string | null; day: number; score: number; netWorth: number; stage: number; title: string;
  company: string | null; companyId: string | null; lastSeen: number; finished: boolean; final: number | null; atCommon: number; chart: [number, number][];
}
export interface ChatMsg { seq: number; at: number; from: string; name: string; team: string | null; text: string; link?: string; kind: 'chat' | 'system' }
export interface InboxItem { id: number; kind: 'gift' | 'referral'; at: number; from: string; name: string; amount?: number; companyId?: string; company?: string; note?: string }
export interface RoomView { room: RoomMeta; players: PublicPlayer[]; commonDay: number; teams: { name: string; score: number; members: number }[]; chat: ChatMsg[]; seq: number; finished: boolean }
export type Joined = RoomView & { me: { id: string; token: string } };
export type Synced = RoomView & { inbox: InboxItem[]; stored: number };

/** Fallback when Supabase is switched off: the game's own server on the same origin. */
export const API_URL = '/api/online';

export class MatchError extends Error {
  constructor(message: string, public status = 0, public setup = false) { super(message); }
}

export async function callMatch<T>(body: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  return SUPABASE ? callSupabase<T>(body, signal) : callServer<T>(body, signal);
}

/** Supabase: POST /rest/v1/rpc/ladder_online. Works from any host, even a copy opened from a file. */
async function callSupabase<T>(body: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  const { url, key } = SUPABASE!;
  let r: Response;
  try {
    r = await fetch(`${url}/rest/v1/rpc/ladder_online`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', apikey: key, Authorization: `Bearer ${key}` },
      body: JSON.stringify({ body }),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new MatchError('Could not reach the match server. Check your connection.');
  }
  const j = (await r.json().catch(() => null)) as (T & { error?: string; status?: number; code?: string; message?: string }) | null;
  if (!r.ok) {
    const missing = r.status === 404 || j?.code === 'PGRST202' || j?.code === '42883' || j?.code === '3F000';
    if (missing) throw new MatchError('The match database is not set up yet. Run supabase/ladder_online.sql in the Supabase SQL Editor.', r.status, true);
    if (r.status === 401 || r.status === 403) throw new MatchError('The match server refused this game\'s key. Check VITE_SUPABASE_ANON_KEY.', r.status, true);
    throw new MatchError(r.status >= 500 ? 'The match server had a problem. Try again in a moment.' : (j?.message ?? `The match server answered ${r.status}.`), r.status);
  }
  if (!j) throw new MatchError('The match server sent an answer the game could not read.', r.status);
  if (typeof j.error === 'string') throw new MatchError(j.error, Number(j.status) || 400);
  return j;
}

/** The game's own server (api/online.ts on Vercel, or the dev server). */
async function callServer<T>(body: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  if (typeof location !== 'undefined' && !/^https?:$/.test(location.protocol)) {
    throw new MatchError('Online matches need the hosted game (a web address that starts with http). This copy runs from a file.');
  }
  let r: Response;
  try {
    r = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new MatchError('Could not reach the match server. Check your connection.');
  }
  const j = (await r.json().catch(() => null)) as (T & { error?: string; setup?: boolean }) | null;
  if (!j) throw new MatchError(r.status === 404 ? 'This copy of the game has no match server. Run it with npm run dev, or deploy it to Vercel.' : 'The match server sent an answer the game could not read.', r.status);
  if (!r.ok || j.error) throw new MatchError(j.error ?? `The match server answered ${r.status}.`, r.status, !!j.setup);
  return j;
}

// A player's token proves which browser owns a seat. It stays outside the save so an exported save can be shared safely.
const tokenKey = (code: string, id: string) => `ladderbound:match:${code}:${id}`;
export const matchToken = (code: string, id: string) => rawStorage.read(tokenKey(code, id));
export function rememberToken(code: string, id: string, token: string) {
  try { rawStorage.write(tokenKey(code, id), token); } catch { /* storage full: the seat lasts until the tab closes */ }
}
export const forgetToken = (code: string, id: string) => rawStorage.drop(tokenKey(code, id));

export const matchCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export const DAY_CHOICES = [60, 90, 180, 365] as const;
