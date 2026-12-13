import type { GameState, Notice } from './types';
import { Rng } from './rng';

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const round2 = (v: number) => Math.round(v * 100) / 100;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Run a function with the game's RNG and persist the advanced state. */
export function rngOf(s: GameState): Rng {
  return new Rng(s.rng);
}
export function useRng<T>(s: GameState, fn: (r: Rng) => T): T {
  const r = new Rng(s.rng);
  const out = fn(r);
  s.rng = r.state;
  return out;
}
export function uid(s: GameState, prefix: string): string {
  return useRng(s, (r) => r.id(prefix));
}

export function log(s: GameState, text: string, kind = 'info') {
  s.log.push({ day: s.time.day, text, kind });
  if (s.log.length > 400) s.log.splice(0, s.log.length - 400);
}

export function notify(s: GameState, title: string, body: string, kind: Notice['kind'] = 'info', app?: string, arg?: string) {
  s.notices.push({ id: uid(s, 'n'), title, body, kind, app, arg, day: s.time.day, minute: s.time.minute });
  if (s.notices.length > 60) s.notices.splice(0, s.notices.length - 60);
}

export const flag = (s: GameState, k: string) => s.flags[k];
export const setFlag = (s: GameState, k: string, v: number | string | boolean = true) => {
  s.flags[k] = v;
};
