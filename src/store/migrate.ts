import type { GameState } from '../engine/types';
import { SAVE_VERSION } from '../engine/state';

/** Bring older saves up to date. Fill any missing fields with safe defaults. */
export function migrate(g: any): GameState {
  g.version = g.version ?? 1;
  g.notices = g.notices ?? [];
  g.rivals = g.rivals ?? [];
  g.website = g.website ? { posts: [], revenue: 0, history: [], ...g.website, products: (g.website.products ?? []).map((p: any, i: number) => ({ id: 'pr' + i, kind: 'guide', quality: 0.5, sold: 0, created: 1, ...p })) } : null;
  g.taxYear = { income: 0, withheld: 0, gains: 0, filedYear: 0, owed: 0, history: [], ...(g.taxYear ?? {}) };
  g.settings = { theme: 'daylight', accent: 'blue', wallpaper: 'glasswave', hideGambling: false, sound: true, volume: 0.5, clock24: true, reduceMotion: false, ...(g.settings ?? {}) };
  // work autopilot was removed: every shift is played
  delete g.settings.autopilotWork;
  g.browser = { history: [], bookmarks: [], downloads: [], savedPasswords: {}, ...(g.browser ?? {}) };
  g.contracts = g.contracts ?? [];
  g.businesses = g.businesses ?? [];
  g.mastery = g.mastery ?? {};
  g.casino = g.casino ?? {};
  g.flags = g.flags ?? {};
  g.family = g.family ?? [];
  g.forum = { posts: [], threads: [], solved: {}, ...(g.forum ?? {}) };
  // the OS was renamed to Windoes 12: rename the welcome file in older saves
  const files: any[] = Array.isArray(g.files) ? g.files : Object.values(g.files ?? {});
  for (const f of files) if (f && f.id === 'f_welcome' && f.name === 'Welcome to Ladder OS.txt') f.name = 'Welcome to Windoes 12.txt';
  g.version = SAVE_VERSION;
  return g as GameState;
}
