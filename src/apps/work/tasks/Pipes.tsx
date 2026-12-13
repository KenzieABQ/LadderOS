// Engineering path: rotate tiles to connect the supply on the left to the outlet on the right.
import { useMemo, useState } from 'react';
import { Droplets, Zap } from 'lucide-react';
import { seeded } from '../../../engine/rng';
import type { Rng } from '../../../engine/rng';
import { TaskFrame, useCountdown, clamp01, type TaskProps } from './common';

type Kind = 'straight' | 'corner' | 'tee' | 'empty';
const BASE: Record<Kind, number[]> = { straight: [0, 2], corner: [0, 1], tee: [0, 1, 2], empty: [] };
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const conns = (k: Kind, rot: number) => BASE[k].map((d) => (d + rot) % 4);

interface Puzzle { n: number; start: number; end: number; kinds: Kind[]; rots: number[] }

function makePuzzle(n: number, r: Rng): Puzzle {
  // random self-avoiding walk from the left column to the right column
  for (let attempt = 0; attempt < 200; attempt++) {
    const start = r.int(0, n - 1);
    const path: [number, number][] = [[0, start]];
    const seen = new Set([`0,${start}`]);
    let ok = false;
    for (let steps = 0; steps < n * n; steps++) {
      const [x, y] = path[path.length - 1];
      if (x === n - 1 && r.chance(0.6)) { ok = true; break; }
      const moves = [1, 0, 2].filter((d) => {
        const nx = x + DX[d], ny = y + DY[d];
        return nx >= 0 && nx < n && ny >= 0 && ny < n && !seen.has(`${nx},${ny}`);
      });
      if (!moves.length) break;
      const d = r.pickWeighted(moves, (m) => (m === 1 ? 2 : 1));
      const nx = x + DX[d], ny = y + DY[d];
      path.push([nx, ny]);
      seen.add(`${nx},${ny}`);
      if (nx === n - 1 && r.chance(0.5)) { ok = true; break; }
    }
    if (!ok && path[path.length - 1][0] !== n - 1) continue;
    const kinds: Kind[] = Array.from({ length: n * n }, () => r.pickWeighted(['straight', 'corner', 'tee', 'empty'] as Kind[], (k) => (k === 'empty' ? 0.5 : 1)));
    const rots: number[] = Array.from({ length: n * n }, () => r.int(0, 3));
    path.forEach(([x, y], i) => {
      const prev = i === 0 ? [x - 1, y] : path[i - 1];
      const next = i === path.length - 1 ? [x + 1, y] : path[i + 1];
      const dIn = DX.findIndex((dx, d) => x + dx === prev[0] && y + DY[d] === prev[1]);
      const dOut = DX.findIndex((dx, d) => x + dx === next[0] && y + DY[d] === next[1]);
      kinds[y * n + x] = (dIn + 2) % 4 === dOut ? 'straight' : 'corner';
    });
    return { n, start, end: path[path.length - 1][1], kinds, rots };
  }
  return { n, start: 0, end: 0, kinds: Array(n * n).fill('straight'), rots: Array(n * n).fill(1) };
}

/** Cells reachable from the supply. */
function flow(p: Puzzle, rots: number[]): { wet: Set<number>; solved: boolean } {
  const wet = new Set<number>();
  const startIdx = p.start * p.n;
  if (!conns(p.kinds[startIdx], rots[startIdx]).includes(3)) return { wet, solved: false };
  const q = [startIdx];
  wet.add(startIdx);
  while (q.length) {
    const i = q.shift()!;
    const x = i % p.n, y = Math.floor(i / p.n);
    for (const d of conns(p.kinds[i], rots[i])) {
      const nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= p.n || ny >= p.n) continue;
      const j = ny * p.n + nx;
      if (wet.has(j)) continue;
      if (!conns(p.kinds[j], rots[j]).includes((d + 2) % 4)) continue;
      wet.add(j);
      q.push(j);
    }
  }
  const endIdx = p.end * p.n + p.n - 1;
  return { wet, solved: wet.has(endIdx) && conns(p.kinds[endIdx], rots[endIdx]).includes(1) };
}

function Tile({ kind, rot, wet, size }: { kind: Kind; rot: number; wet: boolean; size: number }) {
  const c = wet ? '#38bdf8' : 'var(--muted)';
  const arms = conns(kind, rot);
  const h = size / 2;
  const w = size * 0.22;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {arms.map((d) => {
        const x = d === 1 ? h : d === 3 ? 0 : h - w / 2;
        const y = d === 2 ? h : d === 0 ? 0 : h - w / 2;
        const ww = d === 1 || d === 3 ? h + w / 2 : w;
        const hh = d === 0 || d === 2 ? h + w / 2 : w;
        return <rect key={d} x={d === 3 ? 0 : x} y={d === 0 ? 0 : y} width={ww} height={hh} fill={c} rx={2} />;
      })}
      {arms.length > 0 && <circle cx={h} cy={h} r={w * 0.75} fill={c} />}
    </svg>
  );
}

export function PipesTask({ rank, seed, onDone }: TaskProps) {
  const n = Math.min(7, 4 + Math.floor((rank + 1) / 2));
  const rounds = rank >= 3 ? 3 : 2;
  const total = 50 + rank * 14;
  const puzzles = useMemo(() => {
    const r = seeded(seed, 'pipes');
    return Array.from({ length: rounds }, () => makePuzzle(n, r));
  }, [seed, n, rounds]);
  const [i, setI] = useState(0);
  const [rots, setRots] = useState<number[]>(() => puzzles[0].rots.slice());
  const [solved, setSolved] = useState(0);
  const [done, setDone] = useState(false);
  const p = puzzles[i];
  const f = flow(p, rots);
  const finish = (s = solved, partial = 0) => onDone(clamp01((s + partial) / rounds));
  const left = useCountdown(total, () => finish(solved, Math.min(0.5, f.wet.size / (p.n * 1.5)) * 0.6));
  const size = Math.min(64, Math.floor(360 / n));

  const rotate = (k: number) => {
    if (done || p.kinds[k] === 'empty') return;
    const next = rots.slice();
    next[k] = (next[k] + 1) % 4;
    setRots(next);
    if (flow(p, next).solved) {
      const s = solved + 1;
      setSolved(s);
      setDone(true);
      setTimeout(() => {
        setDone(false);
        if (i + 1 >= rounds) finish(s);
        else { setI(i + 1); setRots(puzzles[i + 1].rots.slice()); }
      }, 700);
    }
  };

  return (
    <TaskFrame title="Line connection" left={left} total={total} progress={`Job ${i + 1}/${rounds} · ${solved} connected`} hint="Click tiles to rotate them. Connect the supply (left) to the outlet (right).">
      <div className="flex flex-col items-center">
        <div className="relative inline-grid gap-0.5 rounded-xl border border-line bg-surface p-2" style={{ gridTemplateColumns: `repeat(${n}, ${size}px)` }}>
          {p.kinds.map((k, idx) => (
            <button key={idx} onClick={() => rotate(idx)} className={`flex items-center justify-center rounded-md ${k === 'empty' ? 'bg-base/40' : 'bg-base hover:bg-hover'} ${done ? 'bg-success/15' : ''}`} style={{ width: size, height: size }} aria-label="Rotate tile">
              <Tile kind={k} rot={rots[idx]} wet={f.wet.has(idx)} size={size - 6} />
            </button>
          ))}
          <Droplets size={20} className="absolute -left-7 text-sky-400" style={{ top: 8 + p.start * (size + 2) + size / 2 - 10 }} />
          <Zap size={20} className="absolute -right-7 text-amber-400" style={{ top: 8 + p.end * (size + 2) + size / 2 - 10 }} />
        </div>
        <div className="mt-3 text-[12.5px] text-muted">{f.solved ? 'Connected!' : `${f.wet.size} tile${f.wet.size === 1 ? '' : 's'} carrying supply`}</div>
      </div>
    </TaskFrame>
  );
}
