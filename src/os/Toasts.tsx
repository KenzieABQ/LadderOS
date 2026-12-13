import { useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { Mail, Info, CheckCircle2, AlertTriangle, DollarSign, Star, X } from 'lucide-react';
import { useGame } from '../store/game';
import { useOS } from '../store/os';
import type { Notice } from '../engine/types';
import { sfx } from './sound';

interface NotifHistory {
  items: Notice[];
  unseen: number;
  push: (n: Notice) => void;
  clear: () => void;
  remove: (id: string) => void;
  markSeen: () => void;
}

export const useNotifHistory = create<NotifHistory>((set, get) => ({
  items: [],
  unseen: 0,
  push: (n) => set({ items: [...get().items, n].slice(-40), unseen: get().unseen + 1 }),
  clear: () => set({ items: [], unseen: 0 }),
  remove: (id) => set({ items: get().items.filter((x) => x.id !== id) }),
  markSeen: () => set({ unseen: 0 }),
}));

const ICONS = { mail: Mail, info: Info, good: CheckCircle2, bad: AlertTriangle, money: DollarSign, level: Star };
const COLORS = { mail: '#ff8f52', info: '#4a8bff', good: '#2fb873', bad: '#ef4f5f', money: '#2fb873', level: '#c074ff' };
/** Most toasts on screen at once; the rest wait in the notification list behind the clock. */
const MAX_SHOWN = 3;
const LIFETIME = 5200;

const NO_NOTICES: Notice[] = [];

export function Toasts() {
  const notices = useGame((s) => s.game?.notices ?? NO_NOTICES);
  const dismiss = useGame((s) => s.dismissNotice);
  const open = useOS((s) => s.open);
  const setPopover = useOS((s) => s.setPopover);
  const [stack, setStack] = useState<{ list: Notice[]; overflow: number }>({ list: [], overflow: 0 });
  const shown = stack.list;
  const overflow = stack.overflow;
  const [hover, setHover] = useState(false);
  const seen = useRef(new Set<string>());

  useEffect(() => {
    const fresh = notices.filter((n) => !seen.current.has(n.id));
    if (!fresh.length) return;
    for (const n of fresh) {
      seen.current.add(n.id);
      useNotifHistory.getState().push(n);
      dismiss(n.id);
    }
    const last = fresh[fresh.length - 1];
    sfx(last.kind === 'mail' ? 'mail' : last.kind === 'level' ? 'level' : last.kind === 'bad' ? 'bad' : last.kind === 'money' ? 'coin' : 'notify');
    setStack((cur) => {
      const all = [...cur.list, ...fresh];
      return { list: all.slice(-MAX_SHOWN), overflow: cur.overflow + Math.max(0, all.length - MAX_SHOWN) };
    });
  }, [notices, dismiss]);

  // The oldest toast leaves after a few seconds; hovering the stack holds it so it can be read.
  useEffect(() => {
    if (hover || (!shown.length && !overflow)) return;
    const t = setTimeout(() => {
      setStack((cur) => (cur.list.length ? { ...cur, list: cur.list.slice(1) } : { list: [], overflow: 0 }));
    }, LIFETIME);
    return () => clearTimeout(t);
  }, [shown, overflow, hover]);

  useEffect(() => { if (!shown.length && !overflow) setHover(false); }, [shown.length, overflow]);

  const close = (id: string) => setStack((cur) => ({ ...cur, list: cur.list.filter((x) => x.id !== id) }));

  return (
    <div
      className="pointer-events-none absolute bottom-[56px] right-3 z-[9700] flex w-[350px] flex-col gap-2"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      {overflow > 0 && (
        <button
          className="glass pointer-events-auto self-end rounded-[6px] border border-line px-3 py-1 text-[11.5px] font-semibold text-fg shadow-lg hover:brightness-110"
          style={{ background: 'color-mix(in srgb, var(--win-bg) 88%, transparent)' }}
          onClick={() => { setPopover('calendar'); setStack((cur) => ({ ...cur, overflow: 0 })); }}
        >
          {overflow} earlier {overflow === 1 ? 'notification' : 'notifications'} · show all
        </button>
      )}
      {shown.map((n) => {
        const Icon = ICONS[n.kind] ?? Info;
        return (
          <div
            key={n.id}
            role="status"
            className="anim-toast glass pointer-events-auto flex cursor-default gap-3 rounded-[8px] border border-line p-3 text-fg shadow-[0_10px_32px_rgba(0,0,0,0.4)]"
            style={{ background: 'color-mix(in srgb, var(--win-bg) 88%, transparent)', cursor: n.app ? 'pointer' : 'default' }}
            onClick={() => {
              if (n.app) open(n.app, n.arg);
              close(n.id);
            }}
          >
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full" style={{ background: COLORS[n.kind] + '22', color: COLORS[n.kind] }}>
              <Icon size={16} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold">{n.title}</div>
              <div className="line-clamp-2 text-[12px] text-muted">{n.body}</div>
            </div>
            <button aria-label="Dismiss" className="h-5 w-5 shrink-0 rounded text-muted hover:bg-hover" onClick={(e) => { e.stopPropagation(); close(n.id); }}><X size={13} className="mx-auto" /></button>
          </div>
        );
      })}
    </div>
  );
}
