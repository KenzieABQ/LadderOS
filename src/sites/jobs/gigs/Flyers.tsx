// Flyer round: post through every letterbox as the street goes by. Respect "No junk mail" signs,
// flats need one flyer per letterbox, and empty houses are a waste.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Home, NoIcon, Letter } from './icons';
import { seeded } from '../../../engine/rng';
import { GigFrame, QS, clamp01, skillTime, useGigTimer, type GigProps } from './common';

type Kind = 'house' | 'nojunk' | 'flats' | 'empty';
const GAP = 150;
const VIEW = 720;
const HOUSE_W = 118;

export function FlyersGig({ seed, level, onDone }: GigProps) {
  const total = 34 + skillTime(level);
  const houses = useMemo(() => {
    const r = seeded(seed, 'flyers');
    return Array.from({ length: 40 }, (_, i) => {
      const kind = r.pick<Kind>(['house', 'house', 'house', 'nojunk', 'nojunk', 'flats', 'empty']);
      return { i, kind, need: kind === 'flats' ? r.int(2, 3) : kind === 'house' ? 1 : 0, color: r.pick(['#fde68a', '#fecaca', '#bfdbfe', '#c7d2fe', '#bbf7d0', '#fed7aa']), num: 2 + i * 2 };
    });
  }, [seed]);
  const posted = useRef<number[]>(houses.map(() => 0));
  const scored = useRef<Set<number>>(new Set());
  const tally = useRef({ good: 0, eligible: 0, bad: 0, waste: 0 });
  const [, force] = useState(0);
  const [pop, setPop] = useState<{ i: number; good: boolean; text: string } | null>(null);
  const done = useRef(false);

  const settle = (h: (typeof houses)[number]) => {
    if (scored.current.has(h.i)) return;
    scored.current.add(h.i);
    const n = posted.current[h.i];
    const t = tally.current;
    if (h.need > 0) { t.eligible++; if (n >= h.need) t.good++; }
    if (h.kind === 'nojunk' && n > 0) t.bad++;
    if (h.kind === 'empty' && n > 0) t.waste++;
    if (h.need > 0 && n > h.need) t.waste += n - h.need;
  };
  const finish = () => {
    if (done.current) return;
    done.current = true;
    timer.stop();
    // houses still on screen count only if you already finished them
    for (const h of houses) if (posted.current[h.i] > 0 || scored.current.has(h.i)) settle(h);
    const t = tally.current;
    onDone(clamp01((t.eligible ? t.good / t.eligible : 0) - t.bad * 0.12 - t.waste * 0.03));
  };
  const timer = useGigTimer(total, finish);
  const travelled = (t: number) => 70 * t + 1.6 * t * t;

  useEffect(() => {
    const id = setInterval(() => {
      if (done.current) return;
      const off = travelled(timer.elapsed());
      for (const h of houses) if (VIEW + h.i * GAP - off < -HOUSE_W) settle(h);
      force((x) => x + 1);
    }, 40);
    return () => clearInterval(id);
  }, [houses]); // eslint-disable-line react-hooks/exhaustive-deps

  const post = (h: (typeof houses)[number]) => {
    if (done.current || scored.current.has(h.i)) return;
    posted.current[h.i]++;
    const n = posted.current[h.i];
    if (h.kind === 'nojunk') setPop({ i: h.i, good: false, text: 'Complaint!' });
    else if (h.kind === 'empty') setPop({ i: h.i, good: false, text: 'Nobody lives here' });
    else if (n > h.need) setPop({ i: h.i, good: false, text: 'Wasted' });
    else setPop({ i: h.i, good: true, text: n === h.need ? 'Done' : `${n}/${h.need}` });
  };
  useEffect(() => { if (!pop) return; const x = setTimeout(() => setPop(null), 450); return () => clearTimeout(x); }, [pop]);

  const off = travelled(timer.elapsed());
  const t = tally.current;
  return (
    <GigFrame title="Flyer round" left={timer.left} total={total} progress={`${t.good}/${t.eligible} doors · ${t.bad} complaints`} hint="Click a door to post a flyer. Flats need one per letterbox. Skip “No junk mail” doors and empty houses. The street speeds up.">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-b from-[#e0f2fe] to-[#f0f9ff] shadow-sm" style={{ width: VIEW, height: 250 }}>
        <div className="absolute bottom-0 left-0 right-0 h-10 bg-[#94a3b8]" />
        <div className="absolute bottom-10 left-0 right-0 h-3 bg-[#cbd5e1]" />
        {houses.map((h) => {
          const x = VIEW + h.i * GAP - off;
          if (x < -HOUSE_W - 10 || x > VIEW + 10) return null;
          const n = posted.current[h.i];
          const tall = h.kind === 'flats';
          return (
            <div key={h.i} className="absolute bottom-[52px] flex flex-col items-center" style={{ left: x, width: HOUSE_W }}>
              <div className="h-0 w-0 border-x-[62px] border-b-[34px] border-x-transparent" style={{ borderBottomColor: h.kind === 'empty' ? '#9ca3af' : '#7c2d12' }} />
              <button onClick={() => post(h)} className="relative flex w-full flex-col items-center justify-end rounded-b-md pb-2 active:brightness-95" style={{ height: tall ? 150 : 110, background: h.kind === 'empty' ? '#d1d5db' : h.color }}>
                <span className="absolute left-2 top-1.5 text-[11px] font-black text-black/50">{h.num}</span>
                {h.kind === 'empty' && <span className="absolute top-6 rotate-[-8deg] rounded bg-white px-1.5 text-[10px] font-black text-[#b91c1c]">FOR SALE · EMPTY</span>}
                {tall && <span className="absolute top-6 flex gap-1">{Array.from({ length: h.need }, (_, k) => <span key={k} className="h-3 w-5 rounded-sm border-2" style={{ borderColor: '#334155', background: k < n ? QS.Y : '#fff' }} />)}</span>}
                <div className="relative flex h-14 w-10 items-center justify-center rounded-t-md bg-[#334155]">
                  <div className="h-1.5 w-6 rounded-sm" style={{ background: n > 0 ? QS.Y : '#cbd5e1' }} />
                  {h.kind === 'nojunk' && <span className="absolute -top-3 flex items-center gap-0.5 whitespace-nowrap rounded bg-white px-1 text-[8.5px] font-black text-[#b91c1c] shadow"><NoIcon size={9} /> NO JUNK MAIL</span>}
                </div>
                {pop && pop.i === h.i && <span className={`absolute -top-8 rounded-full px-2 py-0.5 text-[11px] font-black text-white ${pop.good ? 'bg-[#16a34a]' : 'bg-[#dc2626]'}`}>{pop.text}</span>}
              </button>
            </div>
          );
        })}
        <div className="absolute bottom-2 right-3 flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-[12px] font-black"><Letter size={13} color={QS.C} /> <Home size={13} /> street moves left</div>
      </div>
    </GigFrame>
  );
}
