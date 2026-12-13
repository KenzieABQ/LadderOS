import { create } from 'zustand';
import type { Speed } from '../engine/types';
import { storage } from './storage';

export interface Win {
  id: string;
  app: string;
  title: string;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  min: boolean;
  max: boolean;
  snap: 'left' | 'right' | null;
  ws: number;
  arg?: string;
  argSeq: number;
  prev?: { x: number; y: number; w: number; h: number };
  opened: number;
}

export type Popover = 'start' | 'calendar' | 'quick' | 'appmenu' | 'power' | null;

interface OSStore {
  wins: Win[];
  focus: string | null;
  ws: number;
  wsCount: number;
  overview: boolean;
  appGrid: boolean;
  speed: Speed;
  popover: Popover;
  z: number;
  dragging: boolean;
  pinned: string[];
  snapPreview: 'left' | 'right' | 'max' | null;
  open: (app: string, arg?: string, opts?: { title?: string; w?: number; h?: number; single?: boolean }) => string;
  close: (id: string) => void;
  focusWin: (id: string) => void;
  minimize: (id: string) => void;
  toggleMax: (id: string) => void;
  update: (id: string, patch: Partial<Win>) => void;
  snapTo: (id: string, side: 'left' | 'right' | 'max' | null) => void;
  setWs: (n: number) => void;
  moveToWs: (id: string, n: number) => void;
  toggleOverview: (v?: boolean) => void;
  toggleAppGrid: (v?: boolean) => void;
  setSpeed: (s: Speed) => void;
  setPopover: (p: Popover) => void;
  setTitle: (id: string, title: string) => void;
  reset: () => void;
  persist: (slot: string) => void;
  restore: (slot: string) => void;
  pin: (app: string, on: boolean) => void;
  setDragging: (v: boolean) => void;
  setSnapPreview: (v: 'left' | 'right' | 'max' | null) => void;
}

/** Space reserved at the top of the screen (none: Windoes 12 has a single taskbar at the bottom). */
export const PANEL_H = 0;
/** Height of the taskbar along the bottom edge. */
export const TASKBAR_H = 46;

const DEFAULT_PINNED = ['files', 'browser', 'mail', 'messages', 'work', 'resume', 'goals', 'calendar', 'terminal'];

let seq = 0;
const nid = () => 'w' + Date.now().toString(36) + (seq++).toString(36);

/** Registry of app sizes/single-instance flags, filled by apps/registry to avoid an import cycle. */
export const appMeta: Record<string, { name: string; w: number; h: number; single: boolean }> = {};

export const useOS = create<OSStore>((set, get) => ({
  wins: [],
  focus: null,
  ws: 0,
  wsCount: 4,
  overview: false,
  appGrid: false,
  speed: 1,
  popover: null,
  z: 10,
  dragging: false,
  pinned: DEFAULT_PINNED,
  snapPreview: null,
  open: (app, arg, opts) => {
    const st = get();
    const meta = appMeta[app];
    if (!meta) return '';
    const single = opts?.single ?? meta.single;
    if (single) {
      const existing = st.wins.find((w) => w.app === app);
      if (existing) {
        const z = st.z + 1;
        set({
          z,
          focus: existing.id,
          ws: existing.ws,
          overview: false,
          appGrid: false,
          wins: st.wins.map((w) => (w.id === existing.id ? { ...w, min: false, z, arg: arg ?? w.arg, argSeq: arg !== undefined ? w.argSeq + 1 : w.argSeq } : w)),
        });
        return existing.id;
      }
    }
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1400;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
    const w = Math.min(opts?.w ?? meta.w, vw - 40);
    const h = Math.min(opts?.h ?? meta.h, vh - TASKBAR_H - 24);
    const count = st.wins.filter((x) => x.ws === st.ws && !x.min).length;
    const x = Math.max(10, Math.round((vw - w) / 2 + (count % 6) * 28 - 60));
    const y = Math.max(8, Math.round((vh - TASKBAR_H - h) / 2 + (count % 6) * 24 - 30));
    const z = st.z + 1;
    const id = nid();
    const win: Win = { id, app, title: opts?.title ?? meta.name, x, y, w, h, z, min: false, max: vw < 900, snap: null, ws: st.ws, arg, argSeq: 0, opened: Date.now() };
    set({ wins: [...st.wins, win], focus: id, z, overview: false, appGrid: false, popover: null });
    return id;
  },
  close: (id) => {
    const st = get();
    const wins = st.wins.filter((w) => w.id !== id);
    const top = wins.filter((w) => w.ws === st.ws && !w.min).sort((a, b) => b.z - a.z)[0];
    set({ wins, focus: st.focus === id ? top?.id ?? null : st.focus });
  },
  focusWin: (id) => {
    const st = get();
    const w = st.wins.find((x) => x.id === id);
    if (!w) return;
    const z = st.z + 1;
    set({ z, focus: id, ws: w.ws, wins: st.wins.map((x) => (x.id === id ? { ...x, z, min: false } : x)) });
  },
  minimize: (id) => {
    const st = get();
    const wins = st.wins.map((w) => (w.id === id ? { ...w, min: true } : w));
    const top = wins.filter((w) => w.ws === st.ws && !w.min).sort((a, b) => b.z - a.z)[0];
    set({ wins, focus: top?.id ?? null });
  },
  toggleMax: (id) => {
    set({ wins: get().wins.map((w) => (w.id === id ? (w.max || w.snap ? { ...w, max: false, snap: null, ...(w.prev ?? {}) } : { ...w, max: true, prev: { x: w.x, y: w.y, w: w.w, h: w.h } }) : w)) });
  },
  update: (id, patch) => set({ wins: get().wins.map((w) => (w.id === id ? { ...w, ...patch } : w)) }),
  snapTo: (id, side) => {
    set({
      wins: get().wins.map((w) => {
        if (w.id !== id) return w;
        const prev = w.max || w.snap ? w.prev : { x: w.x, y: w.y, w: w.w, h: w.h };
        if (side === 'max') return { ...w, max: true, snap: null, prev };
        if (side === null) return { ...w, max: false, snap: null };
        return { ...w, max: false, snap: side, prev };
      }),
    });
  },
  setWs: (n) => {
    const st = get();
    const ws = Math.max(0, Math.min(st.wsCount - 1, n));
    const top = st.wins.filter((w) => w.ws === ws && !w.min).sort((a, b) => b.z - a.z)[0];
    set({ ws, focus: top?.id ?? null });
  },
  moveToWs: (id, n) => set({ wins: get().wins.map((w) => (w.id === id ? { ...w, ws: n } : w)) }),
  toggleOverview: (v) => set({ overview: v ?? !get().overview, appGrid: false, popover: null }),
  toggleAppGrid: (v) => set({ appGrid: false, overview: false, popover: v === false ? null : 'start' }),
  setSpeed: (speed) => set({ speed }),
  setPopover: (p) => set({ popover: get().popover === p ? null : p }),
  setTitle: (id, title) => {
    const w = get().wins.find((x) => x.id === id);
    if (w && w.title !== title) set({ wins: get().wins.map((x) => (x.id === id ? { ...x, title } : x)) });
  },
  reset: () => set({ wins: [], focus: null, ws: 0, overview: false, appGrid: false, popover: null }),
  persist: (slot) => {
    const st = get();
    storage.setPref('os:' + slot, JSON.stringify({ wins: st.wins.map((w) => ({ ...w })), ws: st.ws, speed: st.speed, pinned: st.pinned }));
  },
  restore: (slot) => {
    try {
      const raw = storage.getPref('os:' + slot);
      if (!raw) {
        set({ wins: [], ws: 0, speed: 1, pinned: DEFAULT_PINNED });
        return;
      }
      const d = JSON.parse(raw);
      const wins: Win[] = (d.wins ?? []).filter((w: Win) => appMeta[w.app]);
      const z = wins.reduce((m, w) => Math.max(m, w.z), 10);
      set({ wins, ws: d.ws ?? 0, speed: d.speed ?? 1, z, pinned: d.pinned ?? DEFAULT_PINNED, focus: wins.sort((a, b) => b.z - a.z)[0]?.id ?? null });
    } catch {
      set({ wins: [] });
    }
  },
  pin: (app, on) => {
    const p = get().pinned.filter((x) => x !== app);
    set({ pinned: on ? [...p, app] : p });
  },
  setDragging: (v) => set({ dragging: v }),
  setSnapPreview: (v) => set({ snapPreview: v }),
}));
