import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Undo2, Eraser, Brush, Save, FolderOpen, FilePlus2, Hammer } from 'lucide-react';
import { useGame } from '../../store/game';
import { useOS, type Win } from '../../store/os';
import { computerTier } from '../../engine/jobs';
import { ok, fail } from '../../engine/types';
import { addFile, writeFile } from '../../engine/files';
import { workOnProject, PROJECT_SESSIONS } from '../../engine/work';
import { ENERGY } from '../../config/economy';
import { fmtDate } from '../../engine/calendar';
import { Dialog, Progress } from '../../ui/common';
import { sfx } from '../../os/sound';
import { DRAW_W, DRAW_H, MAX_POINTS, parseDrawing, encodeDrawing, strokePath, type Stroke } from './drawing';
import { PhotoArt } from '../photos/PhotoArt';

const COLORS = ['#1f2328', '#ffffff', '#ef4f5f', '#f0a33a', '#f5d90a', '#2fb873', '#14b8a6', '#3aa6ff', '#3d5afe', '#8b5cf6', '#ff63a8', '#8d6e63'];
const SIZES = [3, 7, 14, 28];
/** A portfolio session needs real work on the canvas first. */
export const STROKES_FOR_SESSION = 20;

export function CanvasApp({ win }: { win: Win }) {
  const g = useGame((s) => s.game)!;
  const act = useGame((s) => s.act);
  const open = useOS((s) => s.open);
  const tier = computerTier(g);
  const initial = win.arg ? g.files.find((f) => f.id === win.arg) : undefined;
  const init = parseDrawing(initial?.content);
  const [strokes, setStrokes] = useState<Stroke[]>(init?.s ?? []);
  const [bg, setBg] = useState(init?.bg ?? '#ffffff');
  const [fileId, setFileId] = useState<string | null>(init ? initial!.id : null);
  const [name, setName] = useState(init ? initial!.name : 'Untitled drawing.png');
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(SIZES[1]);
  const [eraser, setEraser] = useState(false);
  const [dialog, setDialog] = useState<null | 'open' | 'save'>(null);
  const [saveName, setSaveName] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [sessionStrokes, setSessionStrokes] = useState(0);
  const drawing = useRef<Stroke | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [, force] = useState(0);
  const points = strokes.reduce((t, s) => t + s.p.length, 0);
  const drawings = g.files.filter((f) => f.kind === 'image' && f.parent !== 'trash' && f.content?.startsWith('drawing:'));
  const prog = Number(g.flags.projectProgress || 0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); setStrokes((s) => s.slice(0, -1)); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const pt = (e: PointerEvent) => {
    const r = svgRef.current!.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * DRAW_W), Math.round(((e.clientY - r.top) / r.height) * DRAW_H)];
  };
  const down = (e: PointerEvent) => {
    if (points >= MAX_POINTS) { setMsg({ ok: false, text: 'This drawing is full. Save it and start a new one.' }); return; }
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drawing.current = { c: eraser ? bg : color, w: size, p: pt(e) };
    force((n) => n + 1);
  };
  const move = (e: PointerEvent) => {
    const d = drawing.current;
    if (!d) return;
    const [x, y] = pt(e);
    const lx = d.p[d.p.length - 2];
    const ly = d.p[d.p.length - 1];
    if (Math.abs(x - lx) + Math.abs(y - ly) < 3) return;
    d.p.push(x, y);
    force((n) => n + 1);
  };
  const up = () => {
    const d = drawing.current;
    if (!d) return;
    drawing.current = null;
    setStrokes((s) => [...s, d]);
    setSessionStrokes((n) => n + 1);
  };

  const content = () => encodeDrawing({ w: DRAW_W, h: DRAW_H, bg, s: strokes });
  const save = (asName?: string) => {
    if (fileId && !asName) {
      act((s) => { writeFile(s, fileId, content()); return ok('Saved'); }, { quiet: true });
      setMsg({ ok: true, text: `Saved ${name}` });
      sfx('click');
      return;
    }
    const n = (asName ?? name).trim().replace(/\.png$/i, '') + '.png';
    const r = act((s) => { if (n.length < 5) return fail('Name the drawing.'); const f = addFile(s, n, 'pictures', 'image', content()); return ok('Saved', { id: f.id, name: f.name }); }, { quiet: true });
    if (r.ok) { setFileId(String(r.data!.id)); setName(String(r.data!.name)); setMsg({ ok: true, text: `Saved to Pictures as ${String(r.data!.name)}` }); setDialog(null); sfx('click'); }
    else setMsg({ ok: false, text: r.message });
  };
  const session = () => {
    if (sessionStrokes < STROKES_FOR_SESSION) { setMsg({ ok: false, text: `Draw a bit more first (${sessionStrokes}/${STROKES_FOR_SESSION} strokes this session).` }); sfx('bad'); return; }
    const r = act((s) => workOnProject(s, 'canvas'));
    setMsg({ ok: r.ok, text: r.message });
    sfx(r.ok ? 'good' : 'bad');
    if (r.ok) { setSessionStrokes(0); save(fileId ? undefined : `Portfolio sketch ${fmtDate(g.time.day).replace(/[^\w ]/g, '')}`); }
  };

  const live = drawing.current;
  return (
    <div className="flex h-full flex-col bg-base text-fg">
      <div className="flex flex-wrap items-center gap-1 border-b border-line px-2 py-1.5">
        <button className="btn btn-ghost btn-sm" onClick={() => { setStrokes([]); setFileId(null); setName('Untitled drawing.png'); setBg('#ffffff'); setMsg(null); }}><FilePlus2 size={14} /> New</button>
        <button className="btn btn-ghost btn-sm" onClick={() => setDialog('open')}><FolderOpen size={14} /> Open</button>
        <button className="btn btn-ghost btn-sm" onClick={() => (fileId ? save() : (setSaveName(name.replace(/\.png$/, '')), setDialog('save')))}><Save size={14} /> Save</button>
        <div className="mx-2 h-5 w-px bg-line" />
        <button className={`btn btn-sm ${!eraser ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setEraser(false)} aria-label="Brush"><Brush size={14} /></button>
        <button className={`btn btn-sm ${eraser ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setEraser(true)} aria-label="Eraser"><Eraser size={14} /></button>
        <button className="btn btn-ghost btn-sm" onClick={() => setStrokes((s) => s.slice(0, -1))} disabled={!strokes.length} aria-label="Undo"><Undo2 size={14} /></button>
        <div className="mx-2 h-5 w-px bg-line" />
        {SIZES.map((s) => <button key={s} aria-label={`Brush size ${s}`} onClick={() => setSize(s)} className={`grid h-7 w-7 place-items-center rounded ${size === s ? 'bg-accentsoft' : 'hover:bg-surface'}`}><span className="rounded-full bg-fg" style={{ width: Math.min(18, s * 0.7 + 2), height: Math.min(18, s * 0.7 + 2) }} /></button>)}
        <div className="mx-2 h-5 w-px bg-line" />
        {COLORS.map((c) => <button key={c} aria-label={`Colour ${c}`} onClick={() => { setColor(c); setEraser(false); }} className={`h-6 w-6 rounded-full border ${color === c && !eraser ? 'ring-2 ring-accent ring-offset-1 ring-offset-base' : ''}`} style={{ background: c, borderColor: 'var(--line)' }} />)}
        <label className="ml-2 flex items-center gap-1 text-[12px] text-muted">Paper <input aria-label="Paper colour" type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="h-6 w-8 cursor-pointer rounded border border-line bg-transparent" /></label>
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 items-center justify-center bg-surface/60 p-4">
          <svg ref={svgRef} viewBox={`0 0 ${DRAW_W} ${DRAW_H}`} className="max-h-full max-w-full touch-none rounded-md shadow-lg" style={{ aspectRatio: `${DRAW_W}/${DRAW_H}`, width: '100%', cursor: 'crosshair' }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} aria-label="Drawing canvas">
            <rect width={DRAW_W} height={DRAW_H} fill={bg} />
            {strokes.map((st, i) => <path key={i} d={strokePath(st)} stroke={st.c} strokeWidth={st.w} fill="none" strokeLinecap="round" strokeLinejoin="round" />)}
            {live && <path d={strokePath(live)} stroke={live.c} strokeWidth={live.w} fill="none" strokeLinecap="round" strokeLinejoin="round" />}
          </svg>
        </div>
        <div className="w-[220px] shrink-0 border-l border-line p-3 text-[12.5px]">
          <div className="truncate font-semibold">{name}</div>
          <div className="text-[11.5px] text-muted">{strokes.length} strokes · {Math.round((points / MAX_POINTS) * 100)}% of the page used</div>
          <div className="mt-4 flex items-center gap-1.5 font-semibold"><Hammer size={14} /> Portfolio project</div>
          <div className="mt-1 text-[11.5px] text-muted">Turn your practice into portfolio work. Each session needs {STROKES_FOR_SESSION} new strokes, takes 3 hours and {ENERGY.project} energy. Canvas Studio adds 25% XP.</div>
          <div className="mt-2"><Progress value={prog / PROJECT_SESSIONS} /></div>
          <div className="mt-1 text-[11.5px] text-muted">Session {prog}/{PROJECT_SESSIONS} · {g.projects} finished · {sessionStrokes}/{STROKES_FOR_SESSION} strokes now</div>
          {tier < 1 && <div className="mt-2 rounded-md border border-line p-2 text-[11.5px] text-muted">Portfolio sessions need a tier-1 computer or better.{' '}<button className="underline" onClick={() => open('browser', 'crateful.shop')}>Shop for one</button></div>}
          <button className="btn btn-primary btn-sm mt-2 w-full" disabled={tier < 1} onClick={session}>Work a session</button>
          {msg && <div className={`mt-3 ${msg.ok ? 'text-success' : 'text-danger'}`}>{msg.text}</div>}
        </div>
      </div>
      {dialog === 'open' && (
        <Dialog title="Open a drawing" onClose={() => setDialog(null)} width={520}>
          {drawings.length === 0 ? <div className="text-[13px] text-muted">No drawings saved yet. They are saved to Pictures.</div> : (
            <div className="grid max-h-[340px] grid-cols-3 gap-2 overflow-auto">
              {drawings.map((f) => (
                <button key={f.id} className="rounded-lg border border-line p-1 text-left hover:bg-surface" onClick={() => { const d = parseDrawing(f.content)!; setStrokes(d.s); setBg(d.bg); setFileId(f.id); setName(f.name); setDialog(null); setMsg(null); }}>
                  <PhotoArt scene={f.content ?? ''} seed={f.id} className="aspect-[64/42] w-full rounded" />
                  <div className="truncate px-1 pt-1 text-[11.5px]">{f.name}</div>
                </button>
              ))}
            </div>
          )}
        </Dialog>
      )}
      {dialog === 'save' && (
        <Dialog title="Save to Pictures" onClose={() => setDialog(null)} footer={<><button className="btn" onClick={() => setDialog(null)}>Cancel</button><button className="btn btn-primary" onClick={() => save(saveName)}>Save</button></>}>
          <label className="text-[12px] text-muted" htmlFor="draw-name">File name</label>
          <input id="draw-name" className="input mt-1 w-full" value={saveName} onChange={(e) => setSaveName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save(saveName)} autoFocus />
        </Dialog>
      )}
    </div>
  );
}
