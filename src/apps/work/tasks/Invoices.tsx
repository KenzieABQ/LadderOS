// Finance path: flag invoices whose totals are wrong, then submit the batch.
import { useMemo, useState } from 'react';
import { Flag, Send } from 'lucide-react';
import { seeded } from '../../../engine/rng';
import { TaskFrame, useCountdown, clamp01, type TaskProps } from './common';

const ITEMS = ['Paper (box)', 'Toner', 'Office chairs', 'Cleaning service', 'Laptops', 'Coffee beans', 'Delivery', 'Software licence', 'Safety boots', 'Printer repair', 'Desk lamps', 'Courier fees'];

export function InvoicesTask({ rank, seed, onDone }: TaskProps) {
  const rounds = 2 + Math.floor(rank / 2);
  const total = 60 + rank * 14;
  const batches = useMemo(() => {
    const r = seeded(seed, 'inv');
    return Array.from({ length: rounds }, () => Array.from({ length: 6 + Math.min(4, rank) }, () => {
      const qty = r.int(1, 12 + rank * 4);
      const price = Math.round(r.float(3, 90 + rank * 30) * 100) / 100;
      const correct = Math.round(qty * price * 100) / 100;
      const wrong = r.chance(0.35);
      const delta = r.pick([10, 1, 0.1, 9, 100, 0.9]) * (r.chance(0.5) ? 1 : -1);
      const shown = wrong ? Math.max(0.01, Math.round((correct + delta) * 100) / 100) : correct;
      return { item: r.pick(ITEMS), qty, price, shown, wrong: shown !== correct, no: r.int(10000, 99999) };
    }));
  }, [seed, rank, rounds]);
  const [b, setB] = useState(0);
  const [flags, setFlags] = useState<Set<number>>(new Set());
  const [scores, setScores] = useState<number[]>([]);
  const [review, setReview] = useState(false);
  const finish = (sc = scores) => onDone(clamp01(sc.reduce((a, x) => a + x, 0) / rounds));
  const left = useCountdown(total, () => finish());
  const rows = batches[b];
  const submit = () => {
    let correct = 0;
    rows.forEach((r, i) => { if (r.wrong === flags.has(i)) correct++; });
    const sc = [...scores, correct / rows.length];
    setScores(sc);
    setReview(true);
    setTimeout(() => {
      setReview(false);
      setFlags(new Set());
      if (b + 1 >= rounds) finish(sc);
      else setB(b + 1);
    }, 1300);
  };
  return (
    <TaskFrame title="Invoice check" left={left} total={total} progress={`Batch ${b + 1}/${rounds}`} hint="Quantity × unit price should equal the total. Flag every invoice that doesn't add up, then submit.">
      <table className="w-full text-[13px] tnum">
        <thead className="text-left text-[11.5px] uppercase text-muted"><tr><th className="py-1.5">Invoice</th><th>Item</th><th className="text-right">Qty</th><th className="text-right">Unit</th><th className="text-right">Total</th><th className="w-20 text-center">Flag</th></tr></thead>
        <tbody>
          {rows.map((r, i) => {
            const flagged = flags.has(i);
            const state = review ? (r.wrong === flagged ? 'ok' : 'bad') : null;
            return (
              <tr key={i} className={`border-t border-line ${state === 'ok' ? 'bg-success/10' : state === 'bad' ? 'bg-danger/15' : flagged ? 'bg-warning/10' : ''}`}>
                <td className="py-2 text-muted">#{r.no}</td>
                <td>{r.item}</td>
                <td className="text-right">{r.qty}</td>
                <td className="text-right">${r.price.toFixed(2)}</td>
                <td className="text-right font-semibold">${r.shown.toFixed(2)}</td>
                <td className="text-center"><button disabled={review} onClick={() => setFlags((f) => { const n = new Set(f); if (n.has(i)) n.delete(i); else n.add(i); return n; })} className={`inline-flex h-7 w-7 items-center justify-center rounded-md border ${flagged ? 'border-warning bg-warning text-black' : 'border-line hover:bg-hover'}`} aria-label="Flag invoice"><Flag size={13} /></button></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="mt-4 flex items-center justify-between">
        <div className="text-[12px] text-muted">{flags.size} flagged · Use the Calculator app if you need it.</div>
        <button className="btn btn-primary" disabled={review} onClick={submit}><Send size={14} /> Submit batch</button>
      </div>
    </TaskFrame>
  );
}
