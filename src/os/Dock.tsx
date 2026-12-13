import { useEffect, useState } from 'react';
import { LayoutGrid } from 'lucide-react';
import { useOS, DOCK_H } from '../store/os';
import { useGame } from '../store/game';
import { appRegistry, appAvailable } from '../apps/registry';
import { AppIcon } from '../ui/AppIcon';
import { windowRect } from './Window';
import { unreadCount } from '../engine/mail';
import { useShallow } from 'zustand/react/shallow';
import { sfx } from './sound';

export function useBadges() {
  return useGame(useShallow((s) => {
    const g = s.game;
    if (!g) return {} as Record<string, number>;
    const msgs = g.threads.reduce((t, x) => t + x.unread, 0);
    const goals = g.goals.filter((x) => x.done && !x.claimed).length;
    const offers = g.offers.filter((o) => o.status === 'open').length;
    return { mail: unreadCount(g), messages: msgs, goals, work: g.job && g.flags.lastShiftDay !== g.time.day ? 0 : 0, resume: g.resumes.length === 0 ? 1 : 0, _offers: offers } as Record<string, number>;
  }));
}

export function Dock() {
  const os = useOS();
  const game = useGame((s) => s.game);
  const badges = useBadges();
  const [menu, setMenu] = useState<{ app: string; x: number } | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);

  const running = Array.from(new Set(os.wins.map((w) => w.app)));
  const items = [...os.pinned.filter((a) => appRegistry[a] && appAvailable(appRegistry[a], game)), ...running.filter((a) => !os.pinned.includes(a) && appRegistry[a])];

  // intellihide: hide when a window on this workspace overlaps the dock area
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
  const overlapped = os.wins.some((w) => w.ws === os.ws && !w.min && windowRect(w).y + windowRect(w).h > vh - DOCK_H + 6);
  const hidden = overlapped && !revealed && !os.overview && !os.appGrid && !menu;

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (e.clientY > window.innerHeight - 6) setRevealed(true);
      else if (e.clientY < window.innerHeight - DOCK_H - 10) setRevealed(false);
    };
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  const clickApp = (app: string) => {
    sfx('click');
    const wins = os.wins.filter((w) => w.app === app).sort((a, b) => b.z - a.z);
    if (!wins.length) {
      os.open(app);
      sfx('open');
      return;
    }
    const top = wins[0];
    if (os.focus === top.id && !top.min && top.ws === os.ws) {
      if (wins.length > 1) os.focusWin(wins[wins.length - 1].id);
      else os.minimize(top.id);
    } else os.focusWin(top.id);
  };

  return (
    <>
      <div
        className="absolute bottom-0 left-1/2 z-[8999] transition-transform duration-300"
        style={{ transform: `translateX(-50%) translateY(${hidden ? DOCK_H + 10 : 0}px)` }}
        onMouseLeave={() => setHover(null)}
      >
        <div className="glass mb-2 flex items-end gap-1.5 rounded-[22px] border border-white/10 px-2.5 py-2 shadow-2xl" style={{ background: 'var(--dock)' }}>
          {items.map((id, i) => {
            const a = appRegistry[id];
            const count = os.wins.filter((w) => w.app === id).length;
            const sep = i === os.pinned.filter((x) => appRegistry[x] && appAvailable(appRegistry[x], game)).length && i > 0;
            return (
              <div key={id} className="flex items-end">
                {sep && <div className="mx-1 mb-2 h-9 w-px bg-white/15" />}
                <div className="relative flex flex-col items-center" onMouseEnter={() => setHover(id)}>
                  {hover === id && !menu && (
                    <div className="anim-pop pointer-events-none absolute -top-9 whitespace-nowrap rounded-lg bg-black/80 px-2.5 py-1 text-[12px] font-medium text-white shadow">{a.name}</div>
                  )}
                  <button
                    data-dock={id}
                    aria-label={a.name}
                    onClick={() => clickApp(id)}
                    onContextMenu={(e) => { e.preventDefault(); setMenu({ app: id, x: (e.currentTarget as HTMLElement).getBoundingClientRect().left }); }}
                    className="rounded-[14px] p-1 transition-transform duration-150 hover:-translate-y-1 hover:scale-110 active:scale-95"
                  >
                    <AppIcon icon={a.icon} colors={a.colors} size={46} badge={badges[id]} />
                  </button>
                  <div className="flex h-1.5 items-center gap-0.5">
                    {Array.from({ length: Math.min(3, count) }, (_, k) => <span key={k} className="h-1 w-1 rounded-full bg-white/85" />)}
                  </div>
                </div>
              </div>
            );
          })}
          <div className="mx-1 mb-2 h-9 w-px bg-white/15" />
          <div className="flex flex-col items-center">
            <button onClick={() => { os.toggleAppGrid(); sfx('click'); }} className="flex h-[54px] w-[54px] items-center justify-center rounded-[14px] text-fg/80 transition hover:bg-hover" aria-label="Show apps" title="Show apps">
              <LayoutGrid size={26} />
            </button>
            <div className="h-1.5" />
          </div>
        </div>
      </div>
      {menu && (
        <>
          <div className="fixed inset-0 z-[9590]" onMouseDown={() => setMenu(null)} />
          <div className="anim-pop absolute bottom-[86px] z-[9600] w-52 rounded-xl border border-line bg-base p-1.5 text-fg shadow-2xl" style={{ left: Math.max(8, menu.x - 70) }}>
            <div className="px-3 py-1.5 text-[12px] font-semibold text-muted">{appRegistry[menu.app].name}</div>
            {os.wins.filter((w) => w.app === menu.app).map((w) => (
              <button key={w.id} className="block w-full truncate rounded-lg px-3 py-1.5 text-left text-[13px] hover:bg-hover" onClick={() => { os.focusWin(w.id); setMenu(null); }}>{w.title}{w.ws !== os.ws ? ` (workspace ${w.ws + 1})` : ''}</button>
            ))}
            {!appRegistry[menu.app].single && <button className="block w-full rounded-lg px-3 py-1.5 text-left text-[13px] hover:bg-hover" onClick={() => { os.open(menu.app, undefined, { single: false }); setMenu(null); }}>New window</button>}
            <button className="block w-full rounded-lg px-3 py-1.5 text-left text-[13px] hover:bg-hover" onClick={() => { os.pin(menu.app, !os.pinned.includes(menu.app)); setMenu(null); }}>{os.pinned.includes(menu.app) ? 'Unpin from dock' : 'Pin to dock'}</button>
            {os.wins.some((w) => w.app === menu.app) && <button className="block w-full rounded-lg px-3 py-1.5 text-left text-[13px] text-danger hover:bg-hover" onClick={() => { os.wins.filter((w) => w.app === menu.app).forEach((w) => os.close(w.id)); setMenu(null); }}>Quit</button>}
          </div>
        </>
      )}
    </>
  );
}
