import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, Plus, FileText } from 'lucide-react';
import { useOS, PANEL_H, type Win } from '../store/os';
import { useGame } from '../store/game';
import { appList, appRegistry, appAvailable } from '../apps/registry';
import { AppIcon } from '../ui/AppIcon';
import { windowRect } from './Window';
import { Wallpaper } from '../ui/Wallpaper';
import { sfx } from './sound';

export function overviewLayout(wins: Win[]) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const area = { x: 60, y: 170, w: vw - 120, h: vh - 170 - 110 };
  const n = wins.length;
  const out: Record<string, { transform: string; label: { x: number; y: number; w: number } }> = {};
  if (!n) return out;
  const cols = Math.ceil(Math.sqrt(n * (area.w / area.h) * 0.75));
  const rows = Math.ceil(n / cols);
  const cw = area.w / cols;
  const ch = area.h / rows;
  wins.forEach((w, i) => {
    const r = windowRect(w);
    const col = i % cols;
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? n - row * cols : cols;
    const offset = ((cols - inRow) * cw) / 2;
    const s = Math.min((cw - 36) / r.w, (ch - 44) / r.h, 0.75);
    const cx = area.x + offset + col * cw + cw / 2;
    const cy = area.y + row * ch + ch / 2 - 12;
    const sx = cx - (r.w * s) / 2;
    const sy = cy - (r.h * s) / 2;
    out[w.id] = { transform: `translate(${sx - r.x}px, ${sy - r.y}px) scale(${s})`, label: { x: sx, y: sy + r.h * s + 8, w: r.w * s } };
  });
  return out;
}

export function Overview() {
  const os = useOS();
  const game = useGame((s) => s.game);
  const [q, setQ] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const wins = os.wins.filter((w) => w.ws === os.ws);
  const layout = overviewLayout(wins);
  useEffect(() => { input.current?.focus(); }, []);

  const results = useMemo(() => {
    if (!q.trim()) return null;
    const t = q.toLowerCase();
    const apps = appList.filter((a) => !a.hidden && appAvailable(a, game) && (a.name.toLowerCase().includes(t) || a.keywords?.includes(t) || a.desc.toLowerCase().includes(t)));
    const files = (game?.files ?? []).filter((f) => f.kind !== 'folder' && f.parent !== 'trash' && !f.name.startsWith('.') && f.name.toLowerCase().includes(t)).slice(0, 6);
    return { apps, files };
  }, [q, game]);

  const launch = (id: string, arg?: string) => {
    os.open(id, arg);
    sfx('open');
  };

  return (
    <div className="anim-fade absolute inset-0 z-[6]" onMouseDown={(e) => { if (e.target === e.currentTarget) os.toggleOverview(false); }}>
      <div className="pointer-events-none absolute inset-0 bg-black/45 backdrop-blur-[2px]" />
      {/* search + workspaces live above windows */}
      <div className="absolute inset-x-0 top-[48px] z-[9100] flex flex-col items-center gap-4" onMouseDown={(e) => e.stopPropagation()}>
        <div className="glass flex h-10 w-[440px] items-center gap-2 rounded-full border border-white/15 bg-black/35 px-4 text-white shadow-lg">
          <Search size={16} className="opacity-70" />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && results) {
                if (results.apps[0]) launch(results.apps[0].id);
                else if (results.files[0]) launch(results.files[0].kind === 'image' ? 'photos' : 'textview', results.files[0].id);
              }
              if (e.key === 'Escape') (q ? setQ('') : os.toggleOverview(false));
            }}
            placeholder="Type to search apps and files"
            className="flex-1 bg-transparent text-[14px] text-white placeholder-white/55 outline-none"
          />
          {q && <button onClick={() => setQ('')}><X size={15} /></button>}
        </div>
        {!results && (
          <div className="flex gap-3">
            {Array.from({ length: os.wsCount }, (_, i) => (
              <WorkspaceThumb key={i} index={i} active={i === os.ws} wins={os.wins.filter((w) => w.ws === i)} onClick={() => os.setWs(i)} wallpaper={game?.settings.wallpaper ?? 'dunes'} />
            ))}
          </div>
        )}
      </div>
      {results ? (
        <div className="absolute inset-x-0 top-[120px] z-[9100] mx-auto max-w-[760px] px-6" onMouseDown={(e) => e.stopPropagation()}>
          {results.apps.length > 0 && (
            <div className="grid grid-cols-6 gap-2">
              {results.apps.map((a) => (
                <button key={a.id} onClick={() => launch(a.id)} className="flex flex-col items-center gap-2 rounded-2xl p-3 text-white hover:bg-white/10">
                  <AppIcon icon={a.icon} colors={a.colors} size={56} />
                  <span className="text-[12.5px] font-medium">{a.name}</span>
                </button>
              ))}
            </div>
          )}
          {results.files.length > 0 && (
            <div className="mt-4 rounded-2xl bg-black/35 p-2">
              <div className="px-2 py-1 text-[12px] font-semibold text-white/70">Files</div>
              {results.files.map((f) => (
                <button key={f.id} onClick={() => launch(f.kind === 'image' ? 'photos' : 'textview', f.id)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] text-white hover:bg-white/10">
                  <FileText size={15} className="opacity-70" /> {f.name}
                </button>
              ))}
            </div>
          )}
          {!results.apps.length && !results.files.length && <div className="mt-10 text-center text-[14px] text-white/70">No results for “{q}”</div>}
        </div>
      ) : (
        <>
          {wins.length === 0 && <div className="pointer-events-none absolute inset-x-0 top-[45%] text-center text-[15px] text-white/70">No windows on this workspace</div>}
          {wins.map((w) => {
            const l = layout[w.id];
            if (!l) return null;
            const a = appRegistry[w.app];
            return (
              <div key={w.id} className="absolute flex items-center justify-center gap-1.5" style={{ left: l.label.x, top: l.label.y, width: l.label.w, zIndex: 7 }}>
                {a && <AppIcon icon={a.icon} colors={a.colors} size={18} />}
                <span className="truncate rounded-md bg-black/50 px-2 py-0.5 text-[12px] font-medium text-white">{w.title}</span>
                <button className="rounded-full bg-black/50 p-0.5 text-white hover:bg-[#e5484d]" title="Close" onMouseDown={(e) => e.stopPropagation()} onClick={() => os.close(w.id)}><X size={12} /></button>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}

function WorkspaceThumb({ index, active, wins, onClick, wallpaper }: { index: number; active: boolean; wins: Win[]; onClick: () => void; wallpaper: string }) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const W = 150;
  const H = Math.round((W * vh) / vw);
  const s = W / vw;
  return (
    <button onClick={onClick} className={`group relative overflow-hidden rounded-xl transition ${active ? 'ring-2 ring-white' : 'opacity-80 ring-1 ring-white/25 hover:opacity-100'}`} style={{ width: W, height: H }}>
      <Wallpaper id={wallpaper} />
      <div className="absolute inset-0 bg-black/10" />
      {wins.filter((w) => !w.min).map((w) => {
        const r = windowRect(w);
        const a = appRegistry[w.app];
        return (
          <div key={w.id} className="absolute flex items-center justify-center rounded-[3px] border border-white/30 bg-[var(--win-bg)]/90 shadow" style={{ left: r.x * s, top: (r.y - PANEL_H) * s + 4, width: r.w * s, height: r.h * s }}>
            {a && <AppIcon icon={a.icon} colors={a.colors} size={Math.max(10, Math.min(22, r.h * s * 0.4))} />}
          </div>
        );
      })}
      <div className="absolute bottom-1 left-1.5 text-[10px] font-semibold text-white/90 drop-shadow">{index + 1}</div>
      {wins.length === 0 && <Plus size={18} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-white/60" />}
    </button>
  );
}

export function AppGrid() {
  const os = useOS();
  const game = useGame((s) => s.game);
  const [q, setQ] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);
  const apps = appList.filter((a) => !a.hidden && appAvailable(a, game) && (!q || a.name.toLowerCase().includes(q.toLowerCase()) || a.keywords?.includes(q.toLowerCase())));
  return (
    <div className="anim-overview glass absolute inset-0 z-[8990] flex flex-col items-center bg-black/55 pt-[56px]" onMouseDown={(e) => { if (e.target === e.currentTarget) os.toggleAppGrid(false); }}>
      <div className="flex h-10 w-[420px] items-center gap-2 rounded-full border border-white/15 bg-black/35 px-4 text-white">
        <Search size={16} className="opacity-70" />
        <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && apps[0]) os.open(apps[0].id); if (e.key === 'Escape') os.toggleAppGrid(false); }} placeholder="Search apps" className="flex-1 bg-transparent text-[14px] text-white placeholder-white/55 outline-none" />
      </div>
      <div className="mt-8 grid max-w-[900px] grid-cols-6 gap-3 px-8" onMouseDown={(e) => e.stopPropagation()}>
        {apps.map((a) => (
          <button key={a.id} onClick={() => { os.open(a.id); sfx('open'); }} className="flex w-[124px] flex-col items-center gap-2 rounded-2xl p-3 text-white transition hover:bg-white/10" title={a.desc}>
            <AppIcon icon={a.icon} colors={a.colors} size={64} />
            <span className="text-center text-[12.5px] font-medium leading-tight">{a.name}</span>
          </button>
        ))}
      </div>
      <div className="mt-auto mb-24 text-[12px] text-white/60">More apps unlock in the Software Center as your career grows.</div>
    </div>
  );
}
