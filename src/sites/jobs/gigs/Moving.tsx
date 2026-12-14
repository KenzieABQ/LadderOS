// Moving house: pack every piece of furniture into the van. A perfect fit always exists.
import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateIcon, Couch, Chair, Box, Tv, Bed, Lamp } from './icons';
import { seeded } from '../../../engine/rng';
import { GigFrame, Pill, QS, clamp01, skillTime, useGigTimer, type GigProps } from './common';

const W = 7;
const H = 4;
type Cell = [number, number];
const norm = (c: Cell[]): Cell[] => {
  const mx = Math.min(...c.map((p) => p[0]));
  const my = Math.min(...c.map((p) => p[1]));
  return c.map(([x, y]) => [x - mx, y - my] as Cell).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
};
const rot = (c: Cell[]) => norm(c.map(([x, y]) => [-y, x] as Cell));
const COLORS = ['#f97316', '#0ea5e9', '#22c55e', '#e11d48', '#a855f7', '#eab308', '#14b8a6', '#64748b', '#ec4899'];
const NAMES: Record<number, { name: string; icon: typeof Box }[]> = {
  2: [{ name: 'Boxes', icon: Box }, { name: 'Lamp and rug', icon: Lamp }],
  3: [{ name: 'Armchair', icon: Chair }, { name: 'TV unit', icon: Tv }],
  4: [{ name: 'Desk', icon: Box }, { name: 'Wardrobe', icon: Box }, { name: 'Bed frame', icon: Bed }],
  5: [{ name: 'Sofa', icon: Couch }, { name: 'Bookcase', icon: Box }],
  6: [{ name: 'Corner sofa', icon: Couch }],
};

export function MovingGig({ seed, level, onDone }: GigProps) {
  const total = 50 + skillTime(level);
  const pieces = useMemo(() => {
    const r = seeded(seed, 'moving');
    const owner: number[][] = Array.from({ length: H }, () => Array(W).fill(-1));
    const groups: Cell[][] = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (owner[y][x] >= 0) continue;
      const id = groups.length;
      const g: Cell[] = [[x, y]];
      owner[y][x] = id;
      const target = r.int(3, 5);
      while (g.length < target) {
        const front: Cell[] = [];
        for (const [cx, cy] of g) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx, ny = cy + dy;
          if (nx >= 0 && ny >= 0 && nx < W && ny < H && owner[ny][nx] < 0) front.push([nx, ny]);
        }
        if (!front.length) break;
        const [nx, ny] = r.pick(front);
        owner[ny][nx] = id;
        g.push([nx, ny]);
      }
      groups.push(g);
    }
    // fold single cells into a neighbour so every piece is a real piece of furniture
    for (let i = 0; i < groups.length; i++) {
      if (groups[i].length > 1) continue;
      const [x, y] = groups[i][0];
      const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => owner[y + dy]?.[x + dx]).find((o) => o !== undefined && o !== i && groups[o].length < 6);
      if (n === undefined) continue;
      groups[n].push([x, y]);
      owner[y][x] = n;
      groups[i] = [];
    }
    return r.shuffle(groups.filter((g) => g.length)).map((g, i) => {
      let shape = norm(g);
      for (let k = r.int(0, 3); k > 0; k--) shape = rot(shape);
      const opts = NAMES[Math.min(6, shape.length)] ?? NAMES[4];
      return { id: i, shape, color: COLORS[i % COLORS.length], ...r.pick(opts) };
    });
  }, [seed]);

  const [shapes, setShapes] = useState(() => pieces.map((p) => p.shape));
  const [placed, setPlaced] = useState<Record<number, Cell>>({});
  const [sel, setSel] = useState<number | null>(pieces[0]?.id ?? null);
  const [hover, setHover] = useState<Cell | null>(null);
  const done = useRef(false);

  const grid: number[][] = Array.from({ length: H }, () => Array(W).fill(-1));
  for (const [id, [ax, ay]] of Object.entries(placed)) for (const [x, y] of shapes[+id]) grid[ay + y][ax + x] = +id;
  const filled = grid.flat().filter((v) => v >= 0).length;
  const fits = (id: number, ax: number, ay: number) => shapes[id].every(([x, y]) => ax + x < W && ay + y < H && grid[ay + y][ax + x] < 0);

  const finish = () => {
    if (done.current) return;
    done.current = true;
    timer.stop();
    onDone(clamp01(filled / (W * H)));
  };
  const timer = useGigTimer(total, finish);
  useEffect(() => { if (filled === W * H) finish(); }); // eslint-disable-line react-hooks/exhaustive-deps

  const rotate = () => { if (sel === null || placed[sel]) return; setShapes((s) => s.map((c, i) => (i === sel ? rot(c) : c))); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'r' || e.key === 'R') rotate(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  const clickCell = (x: number, y: number) => {
    const owner = grid[y][x];
    if (owner >= 0) { const p = { ...placed }; delete p[owner]; setPlaced(p); setSel(owner); return; }
    if (sel === null || placed[sel] || !fits(sel, x, y)) return;
    setPlaced({ ...placed, [sel]: [x, y] });
    const next = pieces.find((p) => p.id !== sel && !placed[p.id]);
    setSel(next ? next.id : null);
  };

  const S = 62;
  const preview = sel !== null && !placed[sel] && hover ? shapes[sel].map(([x, y]) => [hover[0] + x, hover[1] + y] as Cell) : [];
  const ok = sel !== null && hover ? fits(sel, hover[0], hover[1]) : false;
  return (
    <GigFrame title="Load the van" left={timer.left} total={total} progress={`${Math.round((filled / (W * H)) * 100)}% packed`} hint="Pick a piece, press R (or Rotate) to turn it, then click where its top-left corner goes. Click a packed piece to take it out again. Everything fits.">
      <div className="flex gap-5">
        <div>
          <div className="mb-1 flex items-center gap-2 text-[12px] font-black uppercase tracking-wide text-black/50">Van <span className="normal-case tracking-normal">· cab end on the right</span></div>
          <div className="relative rounded-2xl border-[6px] border-[#cbd5e1] bg-[#f1f5f9] p-1" style={{ width: W * S + 20 }} onMouseLeave={() => setHover(null)}>
            <div className="grid" style={{ gridTemplateColumns: `repeat(${W}, ${S}px)` }}>
              {grid.map((row, y) => row.map((v, x) => {
                const pv = preview.some(([px, py]) => px === x && py === y);
                const p = v >= 0 ? pieces[v] : null;
                return (
                  <div key={`${x}-${y}`} onMouseEnter={() => setHover([x, y])} onClick={() => clickCell(x, y)}
                    className="m-[1px] flex items-center justify-center rounded-md text-white"
                    style={{ height: S - 2, background: p ? p.color : pv ? (ok ? `${QS.C}55` : '#e11d4855') : '#fff', cursor: 'pointer' }}>
                    {p && placed[v] && shapes[v][0][0] + placed[v][0] === x && shapes[v][0][1] + placed[v][1] === y && <p.icon size={20} />}
                  </div>
                );
              }))}
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <Pill tone="ghost" onClick={rotate} disabled={sel === null}><span className="flex items-center gap-1.5"><RotateIcon size={13} /> Rotate (R)</span></Pill>
            <Pill tone="go" onClick={finish}>Drive off</Pill>
          </div>
        </div>
        <div className="flex-1">
          <div className="mb-1 text-[12px] font-black uppercase tracking-wide text-black/50">On the pavement</div>
          <div className="grid grid-cols-2 gap-2">
            {pieces.filter((p) => !placed[p.id]).map((p) => {
              const sh = shapes[p.id];
              const w = Math.max(...sh.map((c) => c[0])) + 1;
              return (
                <button key={p.id} onClick={() => setSel(p.id)} className="rounded-xl bg-white p-2 text-left shadow-sm" style={{ outline: sel === p.id ? `3px solid ${QS.C}` : 'none' }}>
                  <div className="mb-1 flex items-center gap-1 text-[11.5px] font-bold"><p.icon size={12} color={p.color} /> {p.name}</div>
                  <div className="grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${w}, 16px)` }}>
                    {Array.from({ length: (Math.max(...sh.map((c) => c[1])) + 1) * w }, (_, k) => {
                      const x = k % w, y = Math.floor(k / w);
                      return <div key={k} className="h-4 w-4 rounded-[3px]" style={{ background: sh.some((c) => c[0] === x && c[1] === y) ? p.color : 'transparent' }} />;
                    })}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </GigFrame>
  );
}
