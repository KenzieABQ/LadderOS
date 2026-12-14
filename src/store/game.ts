import { create } from 'zustand';
import { produce, setAutoFreeze } from 'immer';
import type { GameState, ActionResult } from '../engine/types';
import { newGame as engineNewGame, type NewGameOptions, SAVE_VERSION } from '../engine/state';
import { afterAction, tick as engineTick } from '../engine/time';
import { netWorth } from '../engine/progression';
import { storage, rawStorage, type SaveMeta } from './storage';
import { JOB_BY_ID } from '../config/careers';
import { migrate } from './migrate';
import { heirOptions, canStartHeir, type HeirChoice } from '../engine/legacy';

setAutoFreeze(false);

interface GameStore {
  game: GameState | null;
  slot: string | null;
  lastSaved: number;
  saveError: string | null;
  /** Run an engine function on a draft of the state. Returns its result. */
  act: <T = ActionResult>(fn: (s: GameState) => T, opts?: { quiet?: boolean }) => T;
  tick: (minutes: number) => void;
  start: (o: NewGameOptions) => Promise<void>;
  /** From a retired save: start the heir's life in a new save. */
  startHeir: (c: HeirChoice) => Promise<ActionResult>;
  load: (slot: string) => Promise<boolean>;
  save: () => Promise<void>;
  quit: () => void;
  importSave: (json: string) => Promise<string>;
  exportSave: () => string | null;
  dismissNotice: (id: string) => void;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;

function metaFor(slot: string, g: GameState): SaveMeta {
  return {
    slot,
    name: g.character.name,
    day: g.time.day,
    netWorth: netWorth(g),
    difficulty: g.difficulty,
    updated: Date.now(),
    generation: g.generation,
    title: g.retired ? 'Retired' : g.job ? JOB_BY_ID[g.job.titleId].title : g.businesses.length ? `Founder, ${g.businesses[0].name}` : 'Looking for work',
    ...(g.online ? { match: g.online.code } : {}),
  };
}

export const useGame = create<GameStore>((set, get) => ({
  game: null,
  slot: null,
  lastSaved: 0,
  saveError: null,
  act: (fn, opts) => {
    const g = get().game;
    if (!g) return { ok: false, message: 'No game loaded.' } as never;
    let result: any;
    const next = produce(g, (draft: GameState) => {
      result = fn(draft);
      if (!opts?.quiet) afterAction(draft);
    });
    set({ game: next });
    scheduleSave(opts?.quiet ? 4000 : 800);
    return result;
  },
  tick: (minutes) => {
    const g = get().game;
    if (!g) return;
    const day = g.time.day;
    const next = produce(g, (draft: GameState) => engineTick(draft, minutes));
    set({ game: next });
    scheduleSave(next.time.day !== day ? 300 : 6000);
  },
  start: async (o) => {
    const g = engineNewGame(o);
    const slot = 'slot_' + Date.now().toString(36);
    if (g.difficulty === 'hardcore') {
      // hardcore: one save only, replaces older hardcore runs
      const list = await storage.list();
      for (const m of list.filter((x) => x.difficulty === 'hardcore')) await storage.remove(m.slot);
    }
    set({ game: g, slot });
    storage.setPref('lastSlot', slot);
    await get().save();
  },
  startHeir: async (c) => {
    const old = get().game;
    const oldSlot = get().slot;
    if (!old || !oldSlot) return { ok: false, message: 'No game loaded.' };
    const chk = canStartHeir(old, c);
    if (!chk.ok) return chk;
    const g = engineNewGame(heirOptions(old, c));
    const slot = 'slot_' + Date.now().toString(36);
    const marked = produce(old, (d: GameState) => { d.flags.heirSlot = slot; });
    await storage.save(oldSlot, JSON.stringify(marked), metaFor(oldSlot, marked));
    set({ game: g, slot });
    storage.setPref('lastSlot', slot);
    await get().save();
    return { ok: true, message: `${g.character.name}'s life begins.` };
  },
  load: async (slot) => {
    const raw = await storage.load(slot);
    if (!raw) return false;
    try {
      const g = migrate(JSON.parse(raw));
      set({ game: g, slot });
      storage.setPref('lastSlot', slot);
      return true;
    } catch (e) {
      console.error(e);
      return false;
    }
  },
  save: async () => {
    const { game, slot } = get();
    if (!game || !slot) return;
    try {
      await storage.save(slot, JSON.stringify(game), metaFor(slot, game));
      set({ lastSaved: Date.now(), saveError: null });
    } catch (e) {
      set({ saveError: (e as Error).message });
    }
  },
  quit: () => {
    get().save();
    set({ game: null, slot: null });
  },
  exportSave: () => {
    const g = get().game;
    return g ? JSON.stringify({ ladderbound: SAVE_VERSION, exported: Date.now(), state: g }) : null;
  },
  importSave: async (json) => {
    let parsed;
    try {
      parsed = JSON.parse(json);
    } catch {
      throw new Error('This is not a Ladderbound save: it may be cut off or from another program.');
    }
    const state = parsed?.state ?? parsed;
    if (!state || typeof state !== 'object' || !state.character || !state.time) throw new Error('This is not a Ladderbound save.');
    const g = migrate(state);
    const slot = 'slot_' + Date.now().toString(36);
    await storage.save(slot, JSON.stringify(g), metaFor(slot, g));
    return slot;
  },
  dismissNotice: (id) => {
    const g = get().game;
    if (!g) return;
    set({ game: produce(g, (d: GameState) => { d.notices = d.notices.filter((n) => n.id !== id); }) });
  },
}));

function scheduleSave(delay: number) {
  if (saveTimer) {
    // keep the earlier deadline if it's sooner
    return;
  }
  saveTimer = setTimeout(() => {
    saveTimer = null;
    useGame.getState().save();
  }, delay);
}

if (typeof window !== 'undefined') {
  const flush = () => {
    const { game, slot } = useGame.getState();
    if (game && slot) {
      try {
        rawStorage.write('ladderbound:save:' + slot, JSON.stringify(game));
      } catch {
        /* ignore */
      }
    }
  };
  window.addEventListener('beforeunload', flush);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush();
  });
}

/** Convenience hook: select a slice of the game state. */
export function useG<T>(sel: (g: GameState) => T): T {
  return useGame((st) => sel(st.game as GameState));
}
