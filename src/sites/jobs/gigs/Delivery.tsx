// Food delivery: plan the order of drops so every meal arrives before its deadline.
import { useMemo, useRef, useState } from 'react';
import { Bike, Home, Undo2Icon } from './icons';
import { seeded } from '../../../engine/rng';
import { GigFrame, Pill, QS, clamp01, skillTime, useGigTimer, type GigProps } from './common';

const COLS = 9;
const ROWS = 6;
const BLOCK = 3; // minutes per block
const HANDOFF = 2; // minutes per drop
const START = 12 * 60;
const N = 5;

type Pt = { x: number; y: number };
const dist = (a: Pt, b: Pt) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const clock = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;

function arrivals(kitchen: Pt, drops: Pt[], order: number[]) {
  let t = 0;
  let at = kitchen;
  let d = 0;
  return order.map((i) => {
    const k = dist(at, drops[i]);
    d += k;
    t += k * BLOCK;
    const arr = t;
    t += HANDOFF;
    at = drops[i];
    return { i, arr, d };
  });
}

function perms(n: number): number[][] {
  if (n === 1) return [[0]];
  const out: number[][] = [];
  for (const p of perms(n - 1)) for (let k = 0; k <= p.length; k++) out.push([...p.slice(0, k), n - 1, ...p.slice(k)]);
  return out;
}

export function DeliveryGig({ seed, level, onDone }: GigProps) {
  const total = 42 + skillTime(level);
  const job = useMemo(() => {
    const r = seeded(seed, 'delivery');
    const kitchen = { x: r.int(3, 5), y: r.int(2, 3) };
    const taken = new Set([`${kitchen.x},${kitchen.y}`]);
    const drops: Pt[] = [];
    while (drops.length < N) {
      const p = { x: r.int(0, COLS - 1), y: r.int(0, ROWS - 1) };
      const k = `${p.x},${p.y}`;
      if (taken.has(k) || dist(p, kitchen) < 2) continue;
      taken.add(k);
      drops.push(p);
    }
    // deadlines follow one hidden route with only a little slack, so the obvious "nearest first" order often fails
    const hidden = r.shuffle([...Array(N).keys()]);
    const due: number[] = Array(N).fill(0);
    for (const a of arrivals(kitchen, drops, hidden)) due[a.i] = Math.ceil((a.arr + r.int(1, 4)) / 5) * 5;
    let bestOn = 0;
    let bestDist = Infinity;
    for (const p of perms(N)) {
      const a = arrivals(kitchen, drops, p);
      const on = a.filter((x) => x.arr <= due[x.i]).length;
      const d = a[a.length - 1].d;
      if (on > bestOn || (on === bestOn && d < bestDist)) { bestOn = on; bestDist = d; }
    }
    const names = r.shuffle(['Pho Corner', 'Mama Rosa', 'Tandoor Lane', 'Green Bowl', 'Burger Bay', 'Sushi Go']).slice(0, N);
    return { kitchen, drops, due, bestOn, bestDist, names };
  }, [seed]);

  const [route, setRoute] = useState<number[]>([]);
  const done = useRef(false);
  const result = (order: number[]) => {
    const a = arrivals(job.kitchen, job.drops, order);
    const on = a.filter((x) => x.arr <= job.due[x.i]).length;
    const d = a.length ? a[a.length - 1].d : 0;
    return { a, on, d };
  };
  const finish = (order = route) => {
    if (done.current) return;
    done.current = true;
    timer.stop();
    const { on, d } = result(order);
    const eff = order.length === N && d > 0 ? Math.min(1, job.bestDist / d) : 0;
    onDone(clamp01(0.8 * (on / job.bestOn) + 0.2 * eff));
  };
  const timer = useGigTimer(total, () => finish());
  const { a, on } = result(route);
  const add = (i: number) => { if (!route.includes(i)) setRoute([...route, i]); };

  const cell = 64;
  const pad = 26;
  const W = pad * 2 + (COLS - 1) * cell;
  const H = pad * 2 + (ROWS - 1) * cell;
  const px = (p: Pt) => ({ x: pad + p.x * cell, y: pad + p.y * cell });
  const path = [job.kitchen, ...route.map((i) => job.drops[i])].map(px);
  const d = path.map((p, i) => (i === 0 ? `M${p.x},${p.y}` : `H${p.x}V${p.y}`)).join('');

  return (
    <GigFrame title="Lunch rush" left={timer.left} total={total} progress={`${route.length}/${N} planned · ${on} on time`} hint={`Click the drops in the order you will ride them. Each block takes ${BLOCK} min and each hand-off ${HANDOFF} min. You leave the kitchen at ${clock(START)}.`}>
      <div className="flex gap-4">
        <svg width={W} height={H} className="shrink-0 rounded-2xl bg-white shadow-sm">
          {[...Array(COLS).keys()].map((x) => <line key={'c' + x} x1={pad + x * cell} y1={pad} x2={pad + x * cell} y2={H - pad} stroke="#e7e2f3" strokeWidth={8} strokeLinecap="round" />)}
          {[...Array(ROWS).keys()].map((y) => <line key={'r' + y} x1={pad} y1={pad + y * cell} x2={W - pad} y2={pad + y * cell} stroke="#e7e2f3" strokeWidth={8} strokeLinecap="round" />)}
          {route.length > 0 && <path d={d} fill="none" stroke={QS.C} strokeWidth={4} strokeLinejoin="round" strokeDasharray="10 6" />}
          <g transform={`translate(${px(job.kitchen).x - 17},${px(job.kitchen).y - 17})`}>
            <rect width={34} height={34} rx={10} fill={QS.ink} />
            <Bike x={7} y={7} size={20} color={QS.Y} />
          </g>
          {job.drops.map((p, i) => {
            const q = px(p);
            const step = route.indexOf(i);
            const arr = a.find((x) => x.i === i);
            const late = arr ? arr.arr > job.due[i] : false;
            const fill = step < 0 ? '#fff' : late ? '#fee2e2' : '#dcfce7';
            const stroke = step < 0 ? QS.C : late ? QS.bad : QS.good;
            return (
              <g key={i} onClick={() => add(i)} style={{ cursor: step < 0 ? 'pointer' : 'default' }}>
                <rect x={q.x - 22} y={q.y - 22} width={44} height={44} rx={12} fill={fill} stroke={stroke} strokeWidth={3} />
                <Home x={q.x - 9} y={q.y - 17} size={18} color={stroke} />
                <text x={q.x} y={q.y + 15} textAnchor="middle" fontSize={11} fontWeight={900} fill={QS.ink}>{String.fromCharCode(65 + i)}</text>
                <rect x={q.x + 10} y={q.y - 32} width={38} height={17} rx={8} fill={QS.Y} />
                <text x={q.x + 29} y={q.y - 20} textAnchor="middle" fontSize={10.5} fontWeight={800} fill={QS.ink}>{clock(START + job.due[i])}</text>
                {step >= 0 && <><circle cx={q.x - 22} cy={q.y - 22} r={10} fill={QS.C} /><text x={q.x - 22} y={q.y - 18} textAnchor="middle" fontSize={11} fontWeight={900} fill="#fff">{step + 1}</text></>}
              </g>
            );
          })}
        </svg>
        <div className="flex w-[230px] flex-col rounded-2xl bg-white p-3 shadow-sm">
          <div className="mb-2 text-[12px] font-black uppercase tracking-wide text-black/50">Your route</div>
          <div className="flex-1 space-y-1.5">
            {a.map((x, k) => {
              const late = x.arr > job.due[x.i];
              return (
                <div key={x.i} className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-[12.5px]" style={{ background: late ? '#fee2e2' : '#dcfce7' }}>
                  <b className="w-4">{k + 1}</b>
                  <span className="flex-1 truncate">{String.fromCharCode(65 + x.i)} · {job.names[x.i]}</span>
                  <span className="font-bold tabular-nums" style={{ color: late ? QS.bad : QS.good }}>{clock(START + x.arr)}</span>
                </div>
              );
            })}
            {!route.length && <div className="text-[12.5px] text-black/50">No stops yet. Yellow tags show when each meal must arrive.</div>}
          </div>
          <div className="mt-3 flex gap-2">
            <Pill tone="ghost" onClick={() => setRoute(route.slice(0, -1))} disabled={!route.length}><Undo2Icon size={13} /></Pill>
            <Pill tone="ghost" onClick={() => setRoute([])} disabled={!route.length}>Clear</Pill>
            <Pill tone="go" className="flex-1" onClick={() => finish()} disabled={route.length < N}>Ride out</Pill>
          </div>
        </div>
      </div>
    </GigFrame>
  );
}
