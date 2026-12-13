import { X, Plus } from 'lucide-react';
import { useOS, PANEL_H, TASKBAR_H, type Win } from '../store/os';
import { useGame } from '../store/game';
import { appRegistry } from '../apps/registry';
import { AppIcon } from '../ui/AppIcon';
import { windowRect } from './Window';
import { Wallpaper } from '../ui/Wallpaper';
import { sfx } from './sound';

export function overviewLayout(wins: Win[]) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const area = { x: 50, y: 54, w: vw - 100, h: vh - 54 - TASKBAR_H - 190 };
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
  const wins = os.wins.filter((w) => w.ws === os.ws);
  const layout = overviewLayout(wins);

  return (
    <div className="anim-fade absolute inset-0 z-[6]" style={{ bottom: TASKBAR_H }} onMouseDown={(e) => { if (e.target === e.currentTarget) os.toggleOverview(false); }}>
      <div className="pointer-events-none absolute inset-0 bg-[rgba(10,16,28,0.6)] backdrop-blur-[3px]" />
      <div className="pointer-events-none absolute left-0 right-0 top-4 z-[9100] text-center text-[13px] text-white/80" style={{ textShadow: '0 1px 2px rgba(0,0,0,0.8)' }}>
        {wins.length ? 'Pick a window, or switch desktop below' : `Desktop ${os.ws + 1} has no open windows`}
      </div>
      {wins.map((w) => {
        const l = layout[w.id];
        if (!l) return null;
        const a = appRegistry[w.app];
        return (
          <div key={w.id} className="absolute flex items-center justify-center gap-1.5" style={{ left: l.label.x, top: l.label.y, width: l.label.w, zIndex: 7 }}>
            {a && <AppIcon glyph={a.glyph} size={18} />}
            <span className="truncate text-[12px] text-white" style={{ textShadow: '0 1px 2px rgba(0,0,0,0.9)' }}>{w.title}</span>
            <button className="rounded-[3px] bg-black/50 p-0.5 text-white hover:bg-[#d9363e]" title="Close" aria-label={`Close ${w.title}`} onMouseDown={(e) => e.stopPropagation()} onClick={() => os.close(w.id)}><X size={12} /></button>
          </div>
        );
      })}
      <div className="absolute inset-x-0 bottom-0 z-[9100] flex justify-center gap-4 border-t border-white/10 bg-black/30 px-4 pb-4 pt-3" onMouseDown={(e) => e.stopPropagation()}>
        {Array.from({ length: os.wsCount }, (_, i) => (
          <div key={i} className="flex flex-col items-center gap-1.5">
            <WorkspaceThumb index={i} active={i === os.ws} wins={os.wins.filter((w) => w.ws === i)} onClick={() => os.setWs(i)} wallpaper={game?.settings.wallpaper ?? 'glasswave'} />
            <span className="text-[11.5px] text-white/90">Desktop {i + 1}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function WorkspaceThumb({ index, active, wins, onClick, wallpaper }: { index: number; active: boolean; wins: Win[]; onClick: () => void; wallpaper: string }) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const W = 160;
  const H = Math.round((W * vh) / vw);
  const s = W / vw;
  return (
    <button onClick={onClick} className={`group relative overflow-hidden rounded-[4px] transition ${active ? 'ring-2 ring-[var(--accent)]' : 'opacity-85 ring-1 ring-white/30 hover:opacity-100'}`} style={{ width: W, height: H }}>
      <Wallpaper id={wallpaper} />
      <div className="absolute inset-0 bg-black/10" />
      {wins.filter((w) => !w.min).map((w) => {
        const r = windowRect(w);
        const a = appRegistry[w.app];
        return (
          <div key={w.id} className="absolute flex items-center justify-center rounded-[3px] border border-white/30 bg-[var(--win-bg)]/90 shadow" style={{ left: r.x * s, top: (r.y - PANEL_H) * s + 4, width: r.w * s, height: r.h * s }}>
            {a && <AppIcon glyph={a.glyph} size={Math.max(10, Math.min(22, r.h * s * 0.4))} />}
          </div>
        );
      })}
      <div className="absolute bottom-1 left-1.5 text-[10px] font-semibold text-white/90 drop-shadow">{index + 1}</div>
      {wins.length === 0 && <Plus size={18} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-white/60" />}
    </button>
  );
}
