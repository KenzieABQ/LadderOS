// Bookkeeping: file each receipt under the right heading. Keep the owner's personal spending out of the
// books, and catch receipts that were already entered.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Receipt } from './icons';
import { seeded } from '../../../engine/rng';
import { GigFrame, QS, clamp01, skillTime, useGigTimer, type GigProps } from './common';

type Cat = 'stock' | 'bills' | 'equip' | 'wages' | 'personal' | 'dup';
const CATS: { id: Cat; label: string; key: string }[] = [
  { id: 'stock', label: 'Stock for sale', key: '1' },
  { id: 'bills', label: 'Rent and bills', key: '2' },
  { id: 'equip', label: 'Equipment', key: '3' },
  { id: 'wages', label: 'Wages', key: '4' },
  { id: 'personal', label: 'Personal: not business', key: '5' },
  { id: 'dup', label: 'Duplicate: already entered', key: '6' },
];
const SOURCES: Record<Exclude<Cat, 'dup'>, [string, string, number, number][]> = {
  stock: [['Fresh Fields Wholesale', '40 × crisps, 24 × fizzy drinks', 60, 140], ['Daily Bread Bakery', '30 loaves, 24 rolls', 35, 70], ['Metro Cash & Carry', 'Tins, cereal and pasta', 90, 260], ['Dairy Direct', '6 crates of milk', 40, 85], ['Sweet Supply Co', 'Sweets for the counter display', 30, 75]],
  bills: [['Harbour Lettings', 'Shop rent, this month', 900, 1300], ['City Power', 'Electricity, shop meter', 110, 240], ['AquaFlow', 'Water and sewerage', 40, 90], ['Netline', 'Shop broadband and phone', 35, 60], ['Council Rates Office', 'Business rates instalment', 150, 320]],
  equip: [['Coolbox Ltd', 'Drinks fridge, glass door', 380, 700], ['TillTech', 'Card reader and stand', 60, 140], ['Shelf & Co', 'Metal shelving unit', 90, 220], ['Brightline', 'LED strip lights for the aisles', 45, 120]],
  wages: [['Payroll', 'Saturday helper, 8 hours', 90, 110], ['Payroll', 'Evening staff, weekly', 210, 290]],
  personal: [['Cinema Seven', '2 tickets and popcorn', 22, 38], ['Bella’s Bistro', 'Family dinner for four', 70, 130], ['Toy Planet', 'Birthday present', 25, 60], ['Glow Spa', 'Massage voucher', 45, 90], ['Sunny Travel', 'Weekend coach trip', 60, 140], ['Fresh Fields Supermarket', 'Family groceries, home', 55, 110]],
};

export function BooksGig({ seed, level, onDone }: GigProps) {
  const total = 52 + skillTime(level);
  const count = 13;
  const receipts = useMemo(() => {
    const r = seeded(seed, 'books');
    const out: { vendor: string; what: string; amount: number; date: string; cat: Cat }[] = [];
    const dupAt = new Set(r.shuffle([4, 6, 8, 9, 10, 11, 12]).slice(0, 2));
    for (let k = 0; k < count; k++) {
      if (dupAt.has(k) && out.some((x) => x.cat !== 'dup' && x.cat !== 'personal')) {
        const src = r.pick(out.filter((x) => x.cat !== 'dup' && x.cat !== 'personal'));
        out.push({ ...src, cat: 'dup' });
        continue;
      }
      const cat = r.pick<Exclude<Cat, 'dup'>>(['stock', 'stock', 'stock', 'bills', 'equip', 'wages', 'personal', 'personal']);
      const [vendor, what, lo, hi] = r.pick(SOURCES[cat]);
      out.push({ vendor, what, amount: r.int(lo * 100, hi * 100) / 100, date: `${r.int(1, 28)} Mar`, cat });
    }
    return out;
  }, [seed]);
  const [i, setI] = useState(0);
  const [ledger, setLedger] = useState<{ k: number; cat: Cat; good: boolean }[]>([]);
  const [flash, setFlash] = useState<{ good: boolean; text: string } | null>(null);
  const done = useRef(false);
  const finish = (l = ledger) => {
    if (done.current) return;
    done.current = true;
    timer.stop();
    onDone(clamp01(l.filter((x) => x.good).length / count));
  };
  const timer = useGigTimer(total, () => finish());
  const file = (cat: Cat) => {
    if (done.current || flash) return;
    const rc = receipts[i];
    const good = cat === rc.cat;
    const next = [...ledger, { k: i, cat, good }];
    setLedger(next);
    setFlash({ good, text: good ? 'Filed' : `Should be: ${CATS.find((c) => c.id === rc.cat)!.label}` });
    setTimeout(() => {
      setFlash(null);
      if (i + 1 >= count) finish(next);
      else setI(i + 1);
    }, good ? 250 : 1000);
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { const c = CATS.find((x) => x.key === e.key); if (c) file(c.id); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  const rc = receipts[i];
  const money = (n: number) => `$${n.toFixed(2)}`;
  return (
    <GigFrame title="Shoebox of receipts" left={timer.left} total={total} progress={`${i + 1}/${count} · ${ledger.filter((x) => x.good).length} right`} hint="File each receipt (keys 1–6). The owner’s personal spending stays out of the books. Check the ledger: some receipts were scanned twice.">
      <div className="grid grid-cols-[1fr_290px] gap-4">
        <div>
          <div className={`mx-auto w-[300px] rounded-sm p-5 font-mono text-[13px] shadow-md transition ${flash ? (flash.good ? 'bg-[#dcfce7]' : 'bg-[#fee2e2]') : 'bg-[#fffdf5]'}`} style={{ clipPath: 'polygon(0 0,100% 0,100% 96%,95% 100%,90% 96%,85% 100%,80% 96%,75% 100%,70% 96%,65% 100%,60% 96%,55% 100%,50% 96%,45% 100%,40% 96%,35% 100%,30% 96%,25% 100%,20% 96%,15% 100%,10% 96%,5% 100%,0 96%)' }}>
            <div className="flex items-center justify-center gap-1.5 text-center font-bold uppercase"><Receipt size={14} /> {rc.vendor}</div>
            <div className="mt-1 text-center text-[11.5px] text-black/50">{rc.date} · paid by card</div>
            <div className="my-3 border-t border-dashed border-black/30" />
            <div>{rc.what}</div>
            <div className="my-3 border-t border-dashed border-black/30" />
            <div className="flex justify-between text-[15px] font-bold"><span>TOTAL</span><span>{money(rc.amount)}</span></div>
            <div className="mt-3 text-center text-[11px] text-black/45">Thank you · Receipt {1000 + ((rc.amount * 7) | 0) % 9000}</div>
          </div>
          {flash && <div className={`mt-3 text-center text-[13.5px] font-black ${flash.good ? 'text-[#15803d]' : 'text-[#b91c1c]'}`}>{flash.text}</div>}
          <div className="mt-4 grid grid-cols-3 gap-2">
            {CATS.map((c) => (
              <button key={c.id} onClick={() => file(c.id)} className="flex items-center gap-2 rounded-2xl bg-white px-3 py-2.5 text-left text-[12.5px] font-bold shadow-sm active:scale-[0.98]">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10.5px] font-black" style={{ background: c.id === 'personal' || c.id === 'dup' ? '#e2e8f0' : QS.Y }}>{c.key}</span>{c.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-col rounded-2xl bg-white p-3 shadow-sm">
          <div className="mb-2 text-[12px] font-black uppercase tracking-wide text-black/45">Ledger so far</div>
          <div className="flex-1 space-y-1 overflow-auto font-mono text-[11.5px]">
            {ledger.filter((x) => x.cat !== 'personal' && x.cat !== 'dup').map((x) => {
              const r = receipts[x.k];
              return <div key={x.k} className="flex justify-between gap-2 rounded px-1.5 py-1 odd:bg-[#f6f3ff]"><span className="truncate">{r.date} {r.vendor}</span><span>{money(r.amount)}</span></div>;
            })}
            {!ledger.length && <div className="font-sans text-black/45">Nothing entered yet.</div>}
          </div>
        </div>
      </div>
    </GigFrame>
  );
}
