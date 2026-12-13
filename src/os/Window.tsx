import { useRef, type ReactNode, type PointerEvent as RPE } from 'react';
import { useOS, PANEL_H, TASKBAR_H, type Win } from '../store/os';
import { appRegistry } from '../apps/registry';
import { Glossy } from '../ui/icons';

type Edge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
const MIN_W = 360;
const MIN_H = 240;

export function windowRect(w: Win) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const fullH = vh - PANEL_H - TASKBAR_H;
  if (w.max) return { x: 0, y: PANEL_H, w: vw, h: fullH };
  if (w.snap === 'left') return { x: 0, y: PANEL_H, w: Math.floor(vw / 2), h: fullH };
  if (w.snap === 'right') return { x: Math.floor(vw / 2), y: PANEL_H, w: Math.ceil(vw / 2), h: fullH };
  return { x: w.x, y: w.y, w: w.w, h: w.h };
}

export function Window({ win, children, overviewTransform, onOverviewClick }: { win: Win; children: ReactNode; overviewTransform?: string; onOverviewClick?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const os = useOS;
  const focused = useOS((s) => s.focus === win.id);
  const app = appRegistry[win.app];
  const r = windowRect(win);
  const tiled = win.max || !!win.snap;

  const startDrag = (e: RPE) => {
    if (e.button !== 0 || overviewTransform) return;
    if ((e.target as HTMLElement).closest('button,input,[data-nodrag]')) return;
    e.preventDefault();
    os.getState().focusWin(win.id);
    const el = ref.current!;
    const startX = e.clientX;
    const startY = e.clientY;
    let base = { ...r };
    let unsnapped = !tiled;
    let moved = false;
    os.getState().setDragging(true);
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 4) return;
      moved = true;
      if (!unsnapped) {
        // pull a tiled window out: keep the cursor at the same relative spot
        const prev = win.prev ?? { x: 0, y: 0, w: Math.min(900, window.innerWidth - 80), h: Math.min(600, window.innerHeight - 120) };
        const rel = (startX - r.x) / r.w;
        base = { x: startX - prev.w * rel, y: PANEL_H, w: prev.w, h: prev.h };
        el.style.width = prev.w + 'px';
        el.style.height = prev.h + 'px';
        os.getState().update(win.id, { max: false, snap: null, w: prev.w, h: prev.h });
        unsnapped = true;
      }
      const nx = base.x + dx;
      const ny = Math.max(PANEL_H, base.y + dy);
      el.style.left = nx + 'px';
      el.style.top = ny + 'px';
      const prevw = ev.clientX < 6 ? 'left' : ev.clientX > window.innerWidth - 6 ? 'right' : ev.clientY < PANEL_H + 2 ? 'max' : null;
      if (os.getState().snapPreview !== prevw) os.getState().setSnapPreview(prevw);
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      os.getState().setDragging(false);
      const preview = os.getState().snapPreview;
      os.getState().setSnapPreview(null);
      if (!moved) return;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      const nx = Math.min(window.innerWidth - 80, Math.max(-base.w + 80, base.x + dx));
      const ny = Math.min(window.innerHeight - TASKBAR_H - 32, Math.max(PANEL_H, base.y + dy));
      if (preview) {
        os.getState().update(win.id, { x: nx, y: ny, prev: { x: nx, y: ny, w: base.w, h: base.h } });
        os.getState().snapTo(win.id, preview);
      } else os.getState().update(win.id, { x: nx, y: ny });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const startResize = (edge: Edge) => (e: RPE) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    os.getState().focusWin(win.id);
    const el = ref.current!;
    const sx = e.clientX;
    const sy = e.clientY;
    const b = { ...r };
    if (tiled) os.getState().update(win.id, { max: false, snap: null, x: b.x, y: b.y, w: b.w, h: b.h });
    const calc = (ev: PointerEvent) => {
      const dx = ev.clientX - sx;
      const dy = ev.clientY - sy;
      let { x, y, w, h } = b;
      if (edge.includes('e')) w = Math.max(MIN_W, b.w + dx);
      if (edge.includes('s')) h = Math.max(MIN_H, Math.min(window.innerHeight - TASKBAR_H - b.y, b.h + dy));
      if (edge.includes('w')) { w = Math.max(MIN_W, b.w - dx); x = b.x + (b.w - w); }
      if (edge.includes('n')) { h = Math.max(MIN_H, b.h - dy); y = Math.max(PANEL_H, b.y + (b.h - h)); if (y === PANEL_H) h = b.y + b.h - PANEL_H; }
      return { x, y, w, h };
    };
    const move = (ev: PointerEvent) => {
      const n = calc(ev);
      el.style.left = n.x + 'px';
      el.style.top = n.y + 'px';
      el.style.width = n.w + 'px';
      el.style.height = n.h + 'px';
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      os.getState().update(win.id, calc(ev));
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const edges: { e: Edge; cls: string; cur: string }[] = [
    { e: 'n', cls: 'top-0 left-2 right-2 h-1.5', cur: 'ns-resize' },
    { e: 's', cls: 'bottom-0 left-2 right-2 h-1.5', cur: 'ns-resize' },
    { e: 'e', cls: 'right-0 top-2 bottom-2 w-1.5', cur: 'ew-resize' },
    { e: 'w', cls: 'left-0 top-2 bottom-2 w-1.5', cur: 'ew-resize' },
    { e: 'ne', cls: 'right-0 top-0 h-3 w-3', cur: 'nesw-resize' },
    { e: 'nw', cls: 'left-0 top-0 h-3 w-3', cur: 'nwse-resize' },
    { e: 'se', cls: 'right-0 bottom-0 h-3 w-3', cur: 'nwse-resize' },
    { e: 'sw', cls: 'left-0 bottom-0 h-3 w-3', cur: 'nesw-resize' },
  ];

  return (
    <div
      ref={ref}
      data-win={win.app}
      className={`absolute flex flex-col overflow-hidden anim-win ${overviewTransform ? 'cursor-pointer' : ''}`}
      style={{
        left: r.x,
        top: r.y,
        width: r.w,
        height: r.h,
        zIndex: win.z,
        borderRadius: tiled ? 0 : 'var(--win-radius)',
        background: 'var(--win-bg)',
        border: tiled ? 'none' : `1px solid ${focused ? 'color-mix(in srgb, var(--fg) 26%, transparent)' : 'var(--line)'}`,
        boxShadow: tiled ? 'none' : focused ? '0 12px 38px rgba(0,0,0,0.38), 0 2px 6px rgba(0,0,0,0.25)' : '0 6px 18px rgba(0,0,0,0.22)',
        transform: overviewTransform,
        transformOrigin: '0 0',
        transition: overviewTransform !== undefined ? 'transform 0.25s cubic-bezier(0.2,0.8,0.2,1)' : 'box-shadow 0.15s',
      }}
      onPointerDownCapture={() => { if (!overviewTransform && !focused) os.getState().focusWin(win.id); }}
      onClickCapture={(e) => {
        if (overviewTransform && onOverviewClick) {
          e.stopPropagation();
          e.preventDefault();
          onOverviewClick();
        }
      }}
    >
      <div
        className="flex h-[32px] shrink-0 items-center border-b"
        style={{
          background: focused ? 'linear-gradient(var(--win-head), color-mix(in srgb, var(--win-head) 90%, black 10%))' : 'var(--win-head)',
          borderColor: 'var(--line)',
        }}
        onPointerDown={startDrag}
        onDoubleClick={(e) => { if (!(e.target as HTMLElement).closest('button')) os.getState().toggleMax(win.id); }}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2 pl-2.5">
          {app && <Glossy name={app.glyph} size={16} />}
          <div className={`truncate text-[12px] ${focused ? 'text-fg' : 'text-muted'}`}>{win.title}</div>
        </div>
        <div className="flex h-full items-stretch" data-nodrag>
          <WinBtn label="Minimize" onClick={() => os.getState().minimize(win.id)}>
            <path d="M1 5.5h9" />
          </WinBtn>
          <WinBtn label={tiled ? 'Restore' : 'Maximize'} onClick={() => os.getState().toggleMax(win.id)}>
            {tiled ? (
              <>
                <rect x="1" y="3" width="7" height="7" />
                <path d="M3 3V1h7v7H8" />
              </>
            ) : (
              <rect x="1" y="1" width="9" height="9" />
            )}
          </WinBtn>
          <WinBtn label="Close" danger onClick={() => os.getState().close(win.id)}>
            <path d="M1 1l9 9M10 1l-9 9" />
          </WinBtn>
        </div>
      </div>
      <div className={`relative min-h-0 flex-1 overflow-hidden text-fg ${overviewTransform ? 'pointer-events-none' : ''}`}>{children}</div>
      {!tiled && !overviewTransform && edges.map((x) => <div key={x.e} className={`absolute ${x.cls}`} style={{ cursor: x.cur }} onPointerDown={startResize(x.e)} />)}
    </div>
  );
}

function WinBtn({ children, onClick, label, danger }: { children: ReactNode; onClick: () => void; label: string; danger?: boolean }) {
  return (
    <button
      aria-label={label}
      title={label}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      className={`flex w-[44px] items-center justify-center text-fg transition-colors ${danger ? 'hover:bg-[#d9363e] hover:text-white active:bg-[#b52a31]' : 'hover:bg-[color-mix(in_srgb,var(--fg)_10%,transparent)] active:bg-[color-mix(in_srgb,var(--fg)_18%,transparent)]'}`}
    >
      <svg width="11" height="11" viewBox="0 0 11 11" fill="none" stroke="currentColor" strokeWidth="1.1" shapeRendering="crispEdges">{children}</svg>
    </button>
  );
}
