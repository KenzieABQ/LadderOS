import { useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { Mail, Info, CheckCircle2, AlertTriangle, DollarSign, Star, X } from 'lucide-react';
import { useGame } from '../store/game';
import { useOS } from '../store/os';
import type { Notice } from '../engine/types';
import { sfx } from './sound';
import { Glossy } from '../ui/icons';
import { appRegistry } from '../apps/registry';
import { NOTE_ICON } from './shell';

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
  const flyoutOpen = useOS((s) => !!s.popover);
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
      className="pointer-events-none absolute bottom-[50px] right-2 z-[9700] flex w-[350px] flex-col gap-2"
      style={{ display: flyoutOpen ? 'none' : undefined }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      {overflow > 0 && (
        <button
          className="btn btn-sm pointer-events-auto self-end"
          onClick={() => { setPopover('calendar'); setStack((cur) => ({ ...cur, overflow: 0 })); }}
        >
          {overflow} earlier {overflow === 1 ? 'notification' : 'notifications'} · show all
        </button>
      )}
      {shown.map((n) => {
        const app = n.app ? appRegistry[n.app] : undefined;
        return (
          <div
            key={n.id}
            role="status"
            className="anim-toast os-ui pointer-events-auto cursor-default overflow-hidden text-fg"
            style={{ background: 'var(--win-bg)', border: '1px solid color-mix(in srgb, var(--fg) 28%, transparent)', borderRadius: 'var(--win-radius)', boxShadow: 'var(--shadow)', cursor: n.app ? 'pointer' : 'default' }}
            onClick={() => {
              if (n.app) open(n.app, n.arg);
              close(n.id);
            }}
          >
            <div className="flex h-[24px] items-center gap-1.5 border-b border-line px-2.5 text-[10.5px] text-muted" style={{ background: 'var(--win-head)' }}>
              <Glossy name={app?.glyph ?? 'start'} size={13} />
              <span className="flex-1 truncate">{app?.name ?? 'Windoes 12'}</span>
              <button aria-label="Dismiss" className="-mr-1 flex h-[18px] w-[18px] items-center justify-center text-muted hover:bg-hover" style={{ borderRadius: 2 }} onClick={(e) => { e.stopPropagation(); close(n.id); }}><X size={12} /></button>
            </div>
            <div className="flex gap-3 p-3">
              <Glossy name={NOTE_ICON[n.kind] ?? 'info'} size={32} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12.5px] font-bold">{n.title}</div>
                <div className="line-clamp-2 text-[11.5px] leading-snug text-muted">{n.body}</div>
              </div>
            </div>
            <div className="h-[3px]" style={{ background: COLORS[n.kind] }} />
          </div>
        );
      })}
    </div>
  );
}
