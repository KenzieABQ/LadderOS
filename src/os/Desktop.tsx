import { useEffect, useRef, useState } from 'react';
import { Terminal as TermIcon, Image as ImageIcon, StickyNote, RefreshCw, LayoutGrid, Settings as Cog } from 'lucide-react';
import { useOS, PANEL_H, TASKBAR_H } from '../store/os';
import { useGame, useG } from '../store/game';
import { appRegistry } from '../apps/registry';
import { Window } from './Window';
import { Taskbar } from './Taskbar';
import { Overview, overviewLayout } from './Overview';
import { Glossy, type IconName } from '../ui/icons';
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
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'Meta' && metaAlone) useOS.getState().setPopover('start');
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
      <Taskbar onLogout={onLogout} />
      <Toasts />
      <TutorialCoach />
    </div>
  );
}

function SnapPreview({ side }: { side: 'left' | 'right' | 'max' }) {
  const b = TASKBAR_H + 8;
  const style = side === 'max' ? { left: 8, right: 8, top: PANEL_H + 8, bottom: b } : side === 'left' ? { left: 8, width: 'calc(50% - 12px)', top: PANEL_H + 8, bottom: b } : { right: 8, width: 'calc(50% - 12px)', top: PANEL_H + 8, bottom: b };
  return <div className="anim-fade pointer-events-none absolute z-[5] rounded-[6px] border border-white/60 bg-[rgba(120,170,255,0.25)] backdrop-blur-sm" style={style} />;
}

function DesktopIcons() {
  const os = useOS();
  const act = useGame((s) => s.act);
  const trashCount = useG((g) => g.files.filter((f) => f.parent === 'trash').length);
  const [sel, setSel] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const icons: { id: string; label: string; glyph: IconName; open: () => void }[] = [
    { id: 'home', label: 'Home', glyph: 'home', open: () => os.open('files', 'home', { single: false }) },
    { id: 'browser', label: 'Browser', glyph: 'browser', open: () => os.open('browser') },
    { id: 'mail', label: 'Mail', glyph: 'mail', open: () => os.open('mail') },
    { id: 'software', label: 'Software Center', glyph: 'software', open: () => os.open('software') },
    { id: 'settings', label: 'Control Panel', glyph: 'settings', open: () => os.open('settings') },
    { id: 'help', label: 'Help & Tips', glyph: 'help', open: () => os.open('help') },
    { id: 'trash', label: 'Trash', glyph: trashCount ? 'trashFull' : 'trash', open: () => os.open('files', 'trash', { single: false }) },
    { id: 'welcome', label: 'Welcome.txt', glyph: 'fileText', open: () => os.open('textview', 'f_welcome') },
  ];
  const rows = Math.max(1, Math.floor((window.innerHeight - TASKBAR_H - 16) / 101));
  return (
    <>
      <div
        className="absolute inset-0 z-[1]"
        style={{ top: PANEL_H, bottom: TASKBAR_H }}
        onMouseDown={() => { setSel(null); setMenu(null); }}
        onContextMenu={(e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY }); }}
      >
        <div className="absolute left-2 top-2 grid gap-x-1 gap-y-1" style={{ gridTemplateRows: `repeat(${rows}, 100px)`, gridAutoFlow: 'column', gridAutoColumns: '84px' }}>
          {icons.map((ic) => (
            <button
              key={ic.id}
              data-desk={ic.id}
              onMouseDown={(e) => { e.stopPropagation(); setSel(ic.id); }}
              onDoubleClick={() => { ic.open(); sfx('open'); }}
              onKeyDown={(e) => { if (e.key === 'Enter') { ic.open(); sfx('open'); } }}
              className="flex flex-col items-center justify-start gap-1 rounded-[3px] border p-1.5 pt-2 text-white"
              style={sel === ic.id ? { background: 'rgba(90,150,255,0.32)', borderColor: 'rgba(160,200,255,0.65)' } : { borderColor: 'transparent' }}
              onMouseEnter={(e) => { if (sel !== ic.id) e.currentTarget.style.background = 'rgba(255,255,255,0.1)'; }}
              onMouseLeave={(e) => { if (sel !== ic.id) e.currentTarget.style.background = ''; }}
            >
              <Glossy name={ic.glyph} size={48} />
              <span className="line-clamp-2 text-center text-[11.5px] leading-[1.25]" style={{ textShadow: '0 1px 2px rgba(0,0,0,0.95), 0 0 6px rgba(0,0,0,0.6)' }}>{ic.label}</span>
            </button>
          ))}
        </div>
      </div>
      {menu && (
        <>
          <div className="fixed inset-0 z-[9590]" onMouseDown={() => setMenu(null)} onContextMenu={(e) => { e.preventDefault(); setMenu(null); }} />
          <div className="anim-pop absolute z-[9600] w-60 overflow-hidden rounded-[6px] border border-line bg-base py-1 text-fg shadow-2xl" style={{ left: Math.min(menu.x, window.innerWidth - 250), top: Math.min(menu.y, window.innerHeight - TASKBAR_H - 230) }}>
            {[
              { label: 'Open Terminal here', icon: TermIcon, fn: () => os.open('terminal') },
              { label: 'New note', icon: StickyNote, fn: () => os.open('notes') },
              { label: 'Task View', icon: LayoutGrid, fn: () => os.toggleOverview(true) },
              { label: 'Refresh', icon: RefreshCw, fn: () => setSel(null) },
            ].map((m) => (
              <button key={m.label} className="flex w-full items-center gap-2.5 px-3 py-[6px] text-left text-[12px] hover:bg-hover" onClick={() => { m.fn(); setMenu(null); }}>
                <m.icon size={14} className="text-muted" /> {m.label}
              </button>
            ))}
            <div className="my-1 border-t border-line" />
            <button className="flex w-full items-center gap-2.5 px-3 py-[6px] text-left text-[12px] hover:bg-hover" onClick={() => { os.open('settings', 'appearance'); setMenu(null); }}>
              <ImageIcon size={14} className="text-muted" /> Personalise (background, theme)
            </button>
            <button className="flex w-full items-center gap-2.5 px-3 py-[6px] text-left text-[12px] hover:bg-hover" onClick={() => { act((s) => { s.settings.theme = ['daylight', 'gold'].includes(s.settings.theme) ? 'graphite' : 'daylight'; }, { quiet: true }); setMenu(null); }}>
              <span className="w-[14px]" /> Switch light / dark windows
            </button>
            <button className="flex w-full items-center gap-2.5 px-3 py-[6px] text-left text-[12px] hover:bg-hover" onClick={() => { os.open('settings'); setMenu(null); }}>
              <Cog size={14} className="text-muted" /> Control Panel
            </button>
          </div>
        </>
      )}
    </>
  );
}
