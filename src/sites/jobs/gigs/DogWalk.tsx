// Dog walking: keep every lead under control. Rein a dog in before it bolts, but don't yank calm dogs,
// and pick up after them in time.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Dog, Bag, Paw } from './icons';
import { seeded } from '../../../engine/rng';
import { GigFrame, QS, clamp01, skillTime, useGigTimer, type GigProps } from './common';

interface DogState { pull: number; away: number; squirrel: number; bag: number }
const CALM = 30; // pulling below this is fine: yanking the lead only upsets the dog

export function DogWalkGig({ seed, level, onDone }: GigProps) {
  const total = 38 + skillTime(level);
  const plan = useMemo(() => {
    const r = seeded(seed, 'dogs');
    const names = r.shuffle(['Biscuit', 'Pepper', 'Rolo', 'Luna', 'Bruno', 'Mochi', 'Scout', 'Hazel']).slice(0, 4);
    const colors = ['#b45309', '#334155', '#a16207', '#7c2d12'];
    const dogs = names.map((n, i) => ({ name: n, rate: r.float(9, 15) + (i === 0 ? 3 : 0), color: colors[i] }));
    const events: { t: number; dog: number; kind: 'squirrel' | 'bag' }[] = [];
    for (let t = 3; t < 60; t += r.float(2.2, 4.2)) events.push({ t, dog: r.int(0, 3), kind: r.chance(0.62) ? 'squirrel' : 'bag' });
    return { dogs, events };
  }, [seed]);

  const st = useRef<DogState[]>(plan.dogs.map(() => ({ pull: 10, away: 0, squirrel: 0, bag: 0 })));
  const score = useRef({ bolts: 0, yanks: 0, missed: 0, bags: 0 });
  const nextEv = useRef(0);
  const last = useRef(Date.now());
  const cooldown = useRef(0);
  const [, force] = useState(0);
  const [flash, setFlash] = useState<{ dog: number; text: string; good: boolean } | null>(null);
  const done = useRef(false);

  const finish = () => {
    if (done.current) return;
    done.current = true;
    timer.stop();
    const s = score.current;
    onDone(clamp01(1 - s.bolts * 0.14 - s.yanks * 0.04 - s.missed * 0.12));
  };
  const timer = useGigTimer(total, finish);
  const say = (dog: number, text: string, good: boolean) => { setFlash({ dog, text, good }); setTimeout(() => setFlash((f) => (f && f.dog === dog && f.text === text ? null : f)), 700); };

  useEffect(() => {
    const id = setInterval(() => {
      if (done.current) return;
      const now = Date.now();
      const dt = (now - last.current) / 1000;
      last.current = now;
      const t = timer.elapsed();
      const ramp = 1 + t / 45;
      while (nextEv.current < plan.events.length && plan.events[nextEv.current].t <= t) {
        const e = plan.events[nextEv.current++];
        const d = st.current[e.dog];
        if (d.away > 0) continue;
        if (e.kind === 'squirrel') { d.pull = Math.min(100, d.pull + 30); d.squirrel = 1.6; }
        else if (d.bag <= 0) d.bag = 3.2;
      }
      st.current.forEach((d, i) => {
        if (d.away > 0) { d.away -= dt; if (d.away <= 0) { d.away = 0; d.pull = 5; } return; }
        d.pull += plan.dogs[i].rate * ramp * (d.squirrel > 0 ? 2.2 : 1) * dt;
        d.squirrel = Math.max(0, d.squirrel - dt);
        if (d.bag > 0) { d.bag -= dt; if (d.bag <= 0) { d.bag = 0; score.current.missed++; say(i, 'Missed it: fined!', false); } }
        if (d.pull >= 100) { d.pull = 0; d.away = 2.6; d.bag = 0; score.current.bolts++; say(i, 'Bolted!', false); }
      });
      cooldown.current = Math.max(0, cooldown.current - dt);
      force((x) => x + 1);
    }, 50);
    return () => clearInterval(id);
  }, [plan]); // eslint-disable-line react-hooks/exhaustive-deps

  const rein = (i: number) => {
    const d = st.current[i];
    if (d.away > 0 || cooldown.current > 0) return;
    cooldown.current = 0.3;
    if (d.pull < CALM) { score.current.yanks++; say(i, 'Ouch, no need!', false); }
    else say(i, 'Good dog', true);
    d.pull = 0;
    d.squirrel = 0;
  };
  const pick = (i: number) => {
    const d = st.current[i];
    if (d.bag <= 0) return;
    d.bag = 0;
    score.current.bags++;
    say(i, 'Bagged it', true);
  };

  const s = score.current;
  return (
    <GigFrame title="Group walk" left={timer.left} total={total} progress={`${s.bolts} bolted · ${s.missed} missed · ${s.yanks} yanks`} hint={`Click a dog to rein it in before its lead hits the red. Yanking a calm dog (under ${CALM}%) counts against you. When a dog stops, click the bag in time.`}>
      <div className="grid grid-cols-4 gap-3">
        {plan.dogs.map((dog, i) => {
          const d = st.current[i];
          const pct = Math.min(100, d.pull);
          const tone = pct > 75 ? QS.bad : pct > 50 ? '#f59e0b' : pct >= CALM ? QS.good : '#94a3b8';
          return (
            <div key={dog.name} className="relative flex flex-col items-center rounded-2xl bg-white p-3 shadow-sm">
              <div className="text-[14px] font-black">{dog.name}</div>
              <button onClick={() => rein(i)} disabled={d.away > 0}
                className="relative my-2 flex h-28 w-28 items-center justify-center rounded-full transition active:scale-95"
                style={{ background: d.away > 0 ? '#f1f5f9' : `${tone}22`, boxShadow: `inset 0 0 0 4px ${tone}` , transform: pct > 75 ? `translateX(${Math.sin(Date.now() / 40) * 3}px)` : undefined }}>
                {d.away > 0 ? <Paw size={40} color="#94a3b8" /> : <Dog size={54} color={dog.color} />}
                {d.squirrel > 0 && d.away <= 0 && <span className="absolute -right-1 -top-1 rounded-full bg-[#f97316] px-2 py-0.5 text-[10.5px] font-black text-white">Squirrel!</span>}
              </button>
              <div className="h-3 w-full overflow-hidden rounded-full bg-[#f1f5f9]">
                <div className="h-full" style={{ width: `${pct}%`, background: tone }} />
              </div>
              <div className="mt-1 text-[11px] font-bold text-black/50">{d.away > 0 ? 'Running off…' : `Pulling ${Math.round(pct)}%`}</div>
              <div className="mt-2 h-9">
                {d.bag > 0 && (
                  <button onClick={() => pick(i)} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-black" style={{ background: QS.Y }}>
                    <Bag size={14} /> Bag it ({Math.ceil(d.bag)}s)
                  </button>
                )}
              </div>
              {flash && flash.dog === i && <div className={`absolute left-1/2 top-9 -translate-x-1/2 rounded-full px-2.5 py-1 text-[11.5px] font-black text-white ${flash.good ? 'bg-[#16a34a]' : 'bg-[#dc2626]'}`}>{flash.text}</div>}
            </div>
          );
        })}
      </div>
    </GigFrame>
  );
}
