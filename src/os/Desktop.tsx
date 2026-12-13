import { useEffect, useRef, useState } from 'react';
import { Home, Trash2, FileText, Terminal as TermIcon, Image as ImageIcon, StickyNote, RefreshCw } from 'lucide-react';
import { useOS, PANEL_H } from '../store/os';
import { useGame, useG } from '../store/game';
import { appRegistry } from '../apps/registry';
import { Window } from './Window';
import { TopPanel } from './TopPanel';
import { Dock } from './Dock';
import { Overview, AppGrid, overviewLayout } from './Overview';
import { Toasts } from './Toasts';
import { Wallpaper } from '../ui/Wallpaper';
import { Boundary } from '../ui/Boundary';
import { TIME } from '../config/economy';
import { configureSound, sfx } from './sound';
import { TutorialCoach } from './Tutorial';

function useClock() {
  const speed = useOS((s) => s.speed);
  const tick = useGame((s) => s.tick);
  const acc = useRef(0);
  useEffect(() => {
    if (speed === 0) return;
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      const dt = Math.min(1, (now - last) / 1000);
      last = now;
      if (document.visibilityState !== 'visible') return;
      acc.current += dt * speed * TIME.minutesPerRealSecond;
      if (acc.current >= 1) {
        const m = Math.floor(acc.current);
        acc.current -= m;
        tick(m);
      }
    }, 250);
    return () => clearInterval(id);
  }, [speed, tick]);
}

function useShortcuts() {
  useEffect(() => {
    let metaAlone = false;
    const down = (e: KeyboardEvent) => {
      const os = useOS.getState();
      if (e.key === 'Meta') metaAlone = true;
      else metaAlone = false;
      if ((e.altKey && e.code === 'Space') || (e.ctrlKey && e.altKey && e.key === 'ArrowUp')) {
        e.preventDefault();
        os.toggleOverview();
      } else if (e.ctrlKey && e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        const n = os.ws + (e.key === 'ArrowLeft' ? -1 : 1);
        if (e.shiftKey && os.focus) os.moveToWs(os.focus, Math.max(0, Math.min(os.wsCount - 1, n)));
        os.setWs(n);
      } else if (e.ctrlKey && e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        os.open('terminal');
      } else if (e.altKey && e.key.toLowerCase() === 'w' && os.focus) {
        e.preventDefault();
        os.close(os.focus);
      } else if (e.key === 'Escape') {
        if (os.overview) os.toggleOverview(false);
        if (os.appGrid) os.toggleAppGrid(false);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'Meta' && metaAlone) useOS.getState().toggleOverview();
      metaAlone = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);
}

export function Desktop({ onLogout }: { onLogout: () => void }) {
  const os = useOS();
  const slot = useGame((s) => s.slot);
  const settings = useG((g) => g.settings);
  const [, force] = useState(0);
  useClock();
  useShortcuts();
  useEffect(() => { configureSound(settings.sound, settings.volume); }, [settings.sound, settings.volume]);
  // persist window layout
  useEffect(() => {
    if (!slot) return;
    const t = setTimeout(() => useOS.getState().persist(slot), 600);
    return () => clearTimeout(t);
  }, [os.wins, os.ws, os.speed, os.pinned, slot]);
  useEffect(() => {
    const onResize = () => force((x) => x + 1);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  // keep z-indices bounded
  useEffect(() => {
    if (os.z > 5000) {
      const sorted = [...os.wins].sort((a, b) => a.z - b.z);
      useOS.setState({ wins: os.wins.map((w) => ({ ...w, z: 10 + sorted.indexOf(w) })), z: 10 + sorted.length });
    }
  }, [os.z, os.wins]);

  const layout = os.overview ? overviewLayout(os.wins.filter((w) => w.ws === os.ws)) : {};

  return (
    <div data-theme={settings.theme} data-accent={settings.accent} data-motion={settings.reduceMotion ? 'reduce' : undefined} className="fixed inset-0 overflow-hidden" onContextMenu={(e) => e.preventDefault()}>
      <Wallpaper id={settings.wallpaper} />
      <DesktopIcons />
      {os.overview && <Overview />}
      {os.snapPreview && <SnapPreview side={os.snapPreview} />}
      {os.wins.map((w) => {
        const app = appRegistry[w.app];
        if (!app) return null;
        const visible = w.ws === os.ws && (!w.min || os.overview);
        const C = app.component;
        return (
          <div key={w.id} style={{ display: visible ? undefined : 'none' }}>
            <Window win={w} overviewTransform={os.overview ? layout[w.id]?.transform : undefined} onOverviewClick={() => { os.focusWin(w.id); os.toggleOverview(false); }}>
              <Boundary label={app.name}>
                <C win={w} />
              </Boundary>
            </Window>
          </div>
        );
      })}
      <TopPanel onLogout={onLogout} />
      <Dock />
      {os.appGrid && <AppGrid />}
      <Toasts />
      <TutorialCoach />
    </div>
  );
}

function SnapPreview({ side }: { side: 'left' | 'right' | 'max' }) {
  const style = side === 'max' ? { left: 8, right: 8, top: PANEL_H + 8, bottom: 8 } : side === 'left' ? { left: 8, width: 'calc(50% - 12px)', top: PANEL_H + 8, bottom: 8 } : { right: 8, width: 'calc(50% - 12px)', top: PANEL_H + 8, bottom: 8 };
  return <div className="anim-fade pointer-events-none absolute z-[5] rounded-2xl border-2 border-white/40 bg-white/10 backdrop-blur-sm" style={style} />;
}

function DesktopIcons() {
  const os = useOS();
  const act = useGame((s) => s.act);
  const trashCount = useG((g) => g.files.filter((f) => f.parent === 'trash').length);
  const [sel, setSel] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const icons = [
    { id: 'home', label: 'Home', icon: Home, color: '#5b9bff', open: () => os.open('files', 'home', { single: false }) },
    { id: 'trash', label: trashCount ? 'Trash (full)' : 'Trash', icon: Trash2, color: '#8e94a3', open: () => os.open('files', 'trash', { single: false }) },
    { id: 'welcome', label: 'Welcome.txt', icon: FileText, color: '#c8ccd6', open: () => os.open('textview', 'f_welcome') },
  ];
  return (
    <>
      <div
        className="absolute inset-0 z-[1]"
        style={{ top: PANEL_H }}
        onMouseDown={() => { setSel(null); setMenu(null); }}
        onContextMenu={(e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY }); }}
      >
        <div className="absolute left-4 top-4 flex flex-col gap-2">
          {icons.map((ic) => (
            <button
              key={ic.id}
              onMouseDown={(e) => { e.stopPropagation(); setSel(ic.id); }}
              onDoubleClick={() => { ic.open(); sfx('open'); }}
              className={`flex w-[86px] flex-col items-center gap-1 rounded-xl p-2 text-white ${sel === ic.id ? 'bg-white/20 ring-1 ring-white/30' : 'hover:bg-white/10'}`}
            >
              <ic.icon size={38} color={ic.color} fill={ic.id === 'home' ? ic.color + '55' : 'none'} strokeWidth={1.6} style={{ filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.4))' }} />
              <span className="rounded-md bg-black/35 px-1.5 py-px text-center text-[12px] font-medium leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">{ic.label}</span>
            </button>
          ))}
        </div>
      </div>
      {menu && (
        <>
          <div className="fixed inset-0 z-[9590]" onMouseDown={() => setMenu(null)} />
          <div className="anim-pop absolute z-[9600] w-56 rounded-xl border border-line bg-base p-1.5 text-fg shadow-2xl" style={{ left: Math.min(menu.x, window.innerWidth - 230), top: Math.min(menu.y, window.innerHeight - 220) }}>
            {[
              { label: 'Open Terminal here', icon: TermIcon, fn: () => os.open('terminal') },
              { label: 'New note', icon: StickyNote, fn: () => os.open('notes') },
              { label: 'Change background…', icon: ImageIcon, fn: () => os.open('settings', 'appearance') },
              { label: 'Arrange windows (overview)', icon: RefreshCw, fn: () => os.toggleOverview(true) },
            ].map((m) => (
              <button key={m.label} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-left text-[13px] hover:bg-hover" onClick={() => { m.fn(); setMenu(null); }}>
                <m.icon size={14} className="text-muted" /> {m.label}
              </button>
            ))}
            <div className="my-1 border-t border-line" />
            <button className="flex w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-left text-[13px] hover:bg-hover" onClick={() => { act((s) => { s.settings.theme = ['daylight', 'gold'].includes(s.settings.theme) ? 'graphite' : 'daylight'; }, { quiet: true }); setMenu(null); }}>
              <span className="w-[14px]" /> Toggle light / dark style
            </button>
          </div>
        </>
      )}
    </>
  );
}
