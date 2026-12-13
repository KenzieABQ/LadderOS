// Service path: build each customer's order from the menu and serve it before time runs out.
import { useMemo, useState } from 'react';
import { Coffee, Croissant, CupSoda, Sandwich, IceCream, Cookie, Soup, Salad, Check, X, RotateCcw } from 'lucide-react';
import { seeded } from '../../../engine/rng';
import { personName } from '../../../engine/generators/names';
import { TaskFrame, useCountdown, clamp01, type TaskProps } from './common';

const MENU = [
  { id: 'latte', name: 'Latte', icon: Coffee, color: '#a0714f' },
  { id: 'tea', name: 'Tea', icon: CupSoda, color: '#5a8f4e' },
  { id: 'croissant', name: 'Croissant', icon: Croissant, color: '#d79a3b' },
  { id: 'sandwich', name: 'Sandwich', icon: Sandwich, color: '#c96a3c' },
  { id: 'soup', name: 'Soup', icon: Soup, color: '#c4483a' },
  { id: 'salad', name: 'Salad', icon: Salad, color: '#4f9a5b' },
  { id: 'cookie', name: 'Cookie', icon: Cookie, color: '#8a5a2b' },
  { id: 'icecream', name: 'Ice cream', icon: IceCream, color: '#d76aa8' },
];

export function OrdersTask({ rank, seed, onDone }: TaskProps) {
  const target = 5 + rank * 2;
  const total = 50 + rank * 12;
  const orders = useMemo(() => {
    const r = seeded(seed, 'orders');
    const menu = MENU.slice(0, 5 + Math.min(3, rank));
    return Array.from({ length: target + 4 }, () => {
      const n = r.int(1, Math.min(4, 2 + Math.floor(rank / 2)));
      const items: Record<string, number> = {};
      for (let i = 0; i < n; i++) { const m = r.pick(menu); items[m.id] = (items[m.id] ?? 0) + 1; }
      return { who: personName(r).split(' ')[0], items };
    });
  }, [seed, rank, target]);
  const [idx, setIdx] = useState(0);
  const [tray, setTray] = useState<Record<string, number>>({});
  const [good, setGood] = useState(0);
  const [bad, setBad] = useState(0);
  const [flash, setFlash] = useState<'ok' | 'no' | null>(null);
  const finish = (g = good, b = bad) => onDone(clamp01(g / target - b * 0.08));
  const left = useCountdown(total, () => finish());
  const cur = orders[idx];
  const menu = MENU.slice(0, 5 + Math.min(3, rank));

  const serve = () => {
    const keys = new Set([...Object.keys(cur.items), ...Object.keys(tray)]);
    const right = [...keys].every((k) => (cur.items[k] ?? 0) === (tray[k] ?? 0));
    const g = good + (right ? 1 : 0);
    const b = bad + (right ? 0 : 1);
    setGood(g); setBad(b);
    setFlash(right ? 'ok' : 'no');
    setTimeout(() => setFlash(null), 350);
    setTray({});
    if (g >= target) return finish(g, b);
    setIdx((i) => Math.min(orders.length - 1, i + 1));
  };

  return (
    <TaskFrame title="Rush hour" left={left} total={total} progress={`${good}/${target} served${bad ? ` · ${bad} wrong` : ''}`} hint="Tap items to add them to the tray, then Serve. Wrong orders cost points.">
      <div className="grid h-full grid-cols-[1fr_260px] gap-4">
        <div>
          <div className={`mb-4 rounded-xl border-2 p-4 transition ${flash === 'ok' ? 'border-success bg-success/10' : flash === 'no' ? 'border-danger bg-danger/10' : 'border-line bg-surface'}`}>
            <div className="text-[12px] text-muted">Customer #{idx + 1}</div>
            <div className="text-[16px] font-semibold">“Hi! Can I get {Object.entries(cur.items).map(([k, n]) => `${n > 1 ? n + ' ' : 'a '}${MENU.find((m) => m.id === k)!.name.toLowerCase()}${n > 1 ? 's' : ''}`).join(', ').replace(/, ([^,]*)$/, ' and $1')}, please?”</div>
            <div className="mt-1 text-[12px] text-muted">— {cur.who}</div>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {menu.map((m) => (
              <button key={m.id} className="flex flex-col items-center gap-1 rounded-xl border border-line bg-surface p-3 hover:bg-hover active:scale-95" onClick={() => setTray((t) => ({ ...t, [m.id]: (t[m.id] ?? 0) + 1 }))}>
                <m.icon size={26} style={{ color: m.color }} />
                <span className="text-[12px]">{m.name}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-col rounded-xl border border-line bg-surface p-3">
          <div className="mb-2 text-[12px] font-semibold uppercase text-muted">Tray</div>
          <div className="flex-1 space-y-1">
            {Object.entries(tray).map(([k, n]) => (
              <div key={k} className="flex items-center justify-between rounded-lg bg-base px-2.5 py-1.5 text-[13px]">
                <span>{n} × {MENU.find((m) => m.id === k)!.name}</span>
                <button className="text-muted hover:text-danger" onClick={() => setTray((t) => { const x = { ...t }; if (x[k] > 1) x[k]--; else delete x[k]; return x; })} aria-label="Remove one"><X size={13} /></button>
              </div>
            ))}
            {!Object.keys(tray).length && <div className="text-[12.5px] text-muted">Empty</div>}
          </div>
          <div className="mt-2 flex gap-2">
            <button className="btn btn-sm" onClick={() => setTray({})} aria-label="Clear tray"><RotateCcw size={13} /></button>
            <button className="btn btn-primary flex-1" onClick={serve} disabled={!Object.keys(tray).length}><Check size={15} /> Serve</button>
          </div>
        </div>
      </div>
    </TaskFrame>
  );
}
