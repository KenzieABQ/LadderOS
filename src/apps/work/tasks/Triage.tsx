// Health path: sort arriving patients into the right priority.
import { useMemo, useState } from 'react';
import { HeartPulse, Thermometer, Activity } from 'lucide-react';
import { seeded } from '../../../engine/rng';
import { personName } from '../../../engine/generators/names';
import { TaskFrame, useCountdown, clamp01, type TaskProps } from './common';

type Level = 'urgent' | 'soon' | 'wait';
const CASES: { text: string; level: Level; hr: [number, number]; temp: [number, number] }[] = [
  { text: 'Crushing chest pain, sweating', level: 'urgent', hr: [110, 140], temp: [36.6, 37.2] },
  { text: 'Struggling to breathe, lips bluish', level: 'urgent', hr: [115, 150], temp: [36.5, 37.5] },
  { text: 'Fainted, now confused', level: 'urgent', hr: [45, 55], temp: [36, 37] },
  { text: 'Deep cut, bleeding through bandage', level: 'urgent', hr: [100, 125], temp: [36.4, 37] },
  { text: 'High fever and stiff neck', level: 'urgent', hr: [105, 125], temp: [39.4, 40.4] },
  { text: 'Broken wrist after a fall, stable', level: 'soon', hr: [85, 100], temp: [36.5, 37.1] },
  { text: 'Vomiting since last night', level: 'soon', hr: [90, 105], temp: [37.6, 38.4] },
  { text: 'Fever 38.5 °C, sore throat', level: 'soon', hr: [88, 102], temp: [38.3, 38.8] },
  { text: 'Burn on forearm, blistering', level: 'soon', hr: [85, 100], temp: [36.6, 37.2] },
  { text: 'Prescription refill', level: 'wait', hr: [62, 80], temp: [36.4, 37] },
  { text: 'Mild rash for a week', level: 'wait', hr: [64, 82], temp: [36.4, 37] },
  { text: 'Twisted ankle, can walk', level: 'wait', hr: [70, 85], temp: [36.5, 37] },
  { text: 'Cold symptoms, two days', level: 'wait', hr: [70, 86], temp: [37, 37.6] },
  { text: 'Wants a sick note', level: 'wait', hr: [62, 78], temp: [36.5, 37] },
];
const LABELS: Record<Level, [string, string]> = { urgent: ['Urgent', '#ef4f5f'], soon: ['Soon', '#f0a33a'], wait: ['Can wait', '#2fb873'] };

export function TriageTask({ rank, seed, onDone }: TaskProps) {
  const n = 7 + rank * 2;
  const total = 55 + rank * 10;
  const patients = useMemo(() => {
    const r = seeded(seed, 'triage');
    return Array.from({ length: n }, () => {
      const c = r.pick(CASES);
      return { ...c, name: personName(r), age: r.int(18, 88), hr: r.int(c.hr[0], c.hr[1]), temp: Math.round(r.float(c.temp[0], c.temp[1]) * 10) / 10 };
    });
  }, [seed, n]);
  const [i, setI] = useState(0);
  const [right, setRight] = useState(0);
  const [fb, setFb] = useState<Level | null>(null);
  const finish = (x = right) => onDone(clamp01(x / n));
  const left = useCountdown(total, () => finish());
  const p = patients[i];
  const pick = (lv: Level) => {
    if (fb) return;
    const x = right + (lv === p.level ? 1 : 0);
    setRight(x);
    setFb(p.level);
    setTimeout(() => { setFb(null); if (i + 1 >= n) finish(x); else setI(i + 1); }, 600);
  };
  return (
    <TaskFrame title="Triage desk" left={left} total={total} progress={`Patient ${i + 1}/${n} · ${right} correct`} hint="Life-threatening first. Use the symptoms and vitals.">
      <div className="mx-auto max-w-[560px]">
        <div className="rounded-xl border border-line bg-surface p-5">
          <div className="flex items-baseline justify-between"><div className="text-[17px] font-semibold">{p.name}</div><div className="text-[13px] text-muted">{p.age} years</div></div>
          <div className="mt-2 text-[15px]">“{p.text}”</div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-[13px] tnum">
            <div className="rounded-lg bg-base p-2.5"><HeartPulse size={14} className="mb-1 text-danger" />{p.hr} bpm</div>
            <div className="rounded-lg bg-base p-2.5"><Thermometer size={14} className="mb-1 text-warning" />{p.temp.toFixed(1)} °C</div>
            <div className="rounded-lg bg-base p-2.5"><Activity size={14} className="mb-1 text-accent" />{p.level === 'urgent' ? (p.hr > 100 ? 'Rapid' : 'Weak') : 'Steady'}</div>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {(Object.keys(LABELS) as Level[]).map((lv) => (
            <button key={lv} onClick={() => pick(lv)} className={`rounded-xl border-2 py-3 text-[14px] font-semibold transition ${fb ? (lv === fb ? 'scale-105' : 'opacity-40') : 'hover:brightness-110'}`} style={{ borderColor: LABELS[lv][1], background: LABELS[lv][1] + (fb === lv ? '55' : '22') }}>{LABELS[lv][0]}</button>
          ))}
        </div>
      </div>
    </TaskFrame>
  );
}
