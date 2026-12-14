// Street survey: read each passer-by and pick the approach that gets a yes. Busy people always say no.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Clipboard } from './icons';
import { seeded } from '../../../engine/rng';
import { GigFrame, QS, clamp01, skillTime, useGigTimer, type GigProps } from './common';

type Move = 'ask' | 'help' | 'gift' | 'pass';
const MOVES: { id: Move; label: string; key: string }[] = [
  { id: 'ask', label: '“Got two minutes for a survey?”', key: '1' },
  { id: 'help', label: '“Can I help you find something?”', key: '2' },
  { id: 'gift', label: '“Free pen for three quick questions!”', key: '3' },
  { id: 'pass', label: 'Let them pass', key: '4' },
];
const CUES: Record<Move, string[]> = {
  ask: ['waiting at the bus stop', 'sitting on a bench with a coffee', 'standing in the cash machine queue', 'leaning on a wall, people-watching'],
  help: ['frowning at a paper map', 'reading every street sign', 'turning in circles with a suitcase'],
  gift: ['a student with a heavy backpack', 'a parent with two small kids', 'teenagers sharing chips'],
  pass: ['walking fast, checking a watch', 'on a phone call', 'wearing big headphones', 'carrying a stack of boxes', 'jogging past'],
};
const FLAVOUR = ['in a yellow raincoat', 'with a tiny dog', 'in a suit', 'holding an umbrella', 'eating an apple', 'in football kit', 'with a bunch of flowers'];
const GUIDE: [Move, string][] = [['ask', 'Waiting or sitting still'], ['help', 'Looking lost'], ['gift', 'Students, parents, teens'], ['pass', 'Busy: rushing, on the phone, headphones, hands full. Busy beats everything.']];

export function SurveyGig({ seed, level, onDone }: GigProps) {
  const total = 45 + skillTime(level);
  const target = 7;
  const people = useMemo(() => {
    const r = seeded(seed, 'survey');
    return Array.from({ length: 26 }, () => {
      const kind = r.pick<Move>(['ask', 'ask', 'help', 'gift', 'gift', 'pass', 'pass']);
      const cues = [r.pick(CUES[kind])];
      // some approachable people are also busy: busy wins
      let answer: Move = kind;
      if (kind !== 'pass' && r.chance(0.28)) { cues.push(r.pick(CUES.pass)); answer = 'pass'; }
      else cues.push(r.pick(FLAVOUR));
      return { cues: r.shuffle(cues), answer, look: r.int(0, 5) };
    });
  }, [seed]);
  const [i, setI] = useState(0);
  const [stats, setStats] = useState({ yes: 0, no: 0, missed: 0 });
  const [flash, setFlash] = useState<{ good: boolean; text: string } | null>(null);
  const shownAt = useRef(Date.now());
  const done = useRef(false);
  const window_ = 4.2 - Math.min(1.2, i * 0.06);

  const finish = (st = stats) => {
    if (done.current) return;
    done.current = true;
    timer.stop();
    onDone(clamp01(st.yes / target - st.no * 0.07));
  };
  const timer = useGigTimer(total, () => finish());
  const choose = (m: Move) => {
    if (done.current) return;
    const p = people[i];
    const st = { ...stats };
    if (m === 'pass') {
      if (p.answer !== 'pass') { st.missed++; setFlash({ good: false, text: 'They would have said yes' }); }
      else setFlash({ good: true, text: 'Good call' });
    } else if (m === p.answer) { st.yes++; setFlash({ good: true, text: 'Survey done!' }); }
    else { st.no++; setFlash({ good: false, text: p.answer === 'pass' ? '“Not now, sorry.”' : '“No thanks.”' }); }
    setStats(st);
    if (st.yes >= target || i + 1 >= people.length) return finish(st);
    setI(i + 1);
    shownAt.current = Date.now();
  };
  // people don't wait: no choice means they walk on
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => {
      if ((Date.now() - shownAt.current) / 1000 >= window_) choose('pass');
      tick((x) => x + 1);
    }, 100);
    return () => clearInterval(id);
  });
  useEffect(() => {
    const k = (e: KeyboardEvent) => { const m = MOVES.find((x) => x.key === e.key); if (m) choose(m.id); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  useEffect(() => { if (!flash) return; const x = setTimeout(() => setFlash(null), 600); return () => clearTimeout(x); }, [flash]);

  const p = people[i];
  const gone = Math.min(1, (Date.now() - shownAt.current) / 1000 / window_);
  const skins = ['#f5d0b5', '#e0ac69', '#c68642', '#8d5524', '#f1c27d', '#ffdbac'];
  return (
    <GigFrame title="Street survey" left={timer.left} total={total} progress={`${stats.yes}/${target} surveys · ${stats.no} refused`} hint="Pick an approach before they walk past (keys 1–4). The wrong approach gets a no and costs you.">
      <div className="grid grid-cols-[1fr_250px] gap-4">
        <div>
          <div className={`relative overflow-hidden rounded-2xl p-5 shadow-sm transition ${flash ? (flash.good ? 'bg-[#dcfce7]' : 'bg-[#fee2e2]') : 'bg-white'}`}>
            <div className="flex items-center gap-4">
              <div className="flex h-20 w-20 shrink-0 items-end justify-center overflow-hidden rounded-full" style={{ background: QS.soft }}>
                <div className="relative h-16 w-12">
                  <div className="absolute left-1/2 top-0 h-7 w-7 -translate-x-1/2 rounded-full" style={{ background: skins[p.look] }} />
                  <div className="absolute bottom-0 left-0 h-9 w-12 rounded-t-2xl" style={{ background: QS.C }} />
                </div>
              </div>
              <div className="flex-1">
                <div className="text-[12px] font-black uppercase tracking-wide text-black/45">Passer-by #{i + 1}</div>
                <div className="mt-1 text-[17px] font-black leading-snug">Someone {p.cues.join(', ')}.</div>
                {flash && <div className={`mt-1 text-[13px] font-black ${flash.good ? 'text-[#15803d]' : 'text-[#b91c1c]'}`}>{flash.text}</div>}
              </div>
            </div>
            <div className="absolute bottom-0 left-0 h-1.5 bg-[#f59e0b]" style={{ width: `${(1 - gone) * 100}%` }} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {MOVES.map((m) => (
              <button key={m.id} onClick={() => choose(m.id)} className="flex items-center gap-2 rounded-2xl bg-white px-3 py-3 text-left text-[13px] font-bold shadow-sm hover:ring-2 active:scale-[0.98]" style={{ ['--tw-ring-color' as string]: `${QS.C}55` }}>
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black" style={{ background: m.id === 'pass' ? '#e2e8f0' : QS.Y }}>{m.key}</span>{m.label}
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-2xl bg-white p-3 text-[12.5px] shadow-sm">
          <div className="mb-2 flex items-center gap-1.5 font-black"><Clipboard size={14} color={QS.C} /> Team leader’s tips</div>
          {GUIDE.map(([m, t]) => (
            <div key={m} className="mb-2 flex gap-2"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10.5px] font-black" style={{ background: m === 'pass' ? '#e2e8f0' : QS.Y }}>{MOVES.find((x) => x.id === m)!.key}</span><span>{t}</span></div>
          ))}
          <div className="mt-3 rounded-xl bg-[#f6f3ff] p-2 text-[11.5px] text-black/60">Letting a willing person pass costs nothing but time. A wrong pitch puts people off.</div>
        </div>
      </div>
    </GigFrame>
  );
}
