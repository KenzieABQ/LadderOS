// Laptop repair: run checks to find the fault, then apply the right fix. Every check costs time,
// and guessing on a vague complaint usually goes wrong.
import { useMemo, useRef, useState } from 'react';
import { Laptop, Wrench } from './icons';
import { seeded } from '../../../engine/rng';
import { GigFrame, QS, clamp01, skillTime, useGigTimer, type GigProps } from './common';

const CHECKS = [
  { id: 'tasks', name: 'Task manager', ok: 'CPU 6%, nothing unusual running' },
  { id: 'disk', name: 'Disk usage', ok: '212 GB free of 512 GB' },
  { id: 'startup', name: 'Startup apps', ok: '5 apps start with the system' },
  { id: 'battery', name: 'Battery report', ok: 'Battery health 91%' },
  { id: 'network', name: 'Network status', ok: 'Wi-Fi connected, 48 Mbps' },
  { id: 'temps', name: 'Temperatures', ok: 'CPU 58 °C under load' },
  { id: 'memory', name: 'Memory test', ok: 'No errors found' },
  { id: 'updates', name: 'Update status', ok: 'System is up to date' },
] as const;
type CheckId = (typeof CHECKS)[number]['id'];

const FAULTS: { id: string; fix: string; says: [string, string]; finds: Partial<Record<CheckId, string>> }[] = [
  { id: 'disk', fix: 'Clear out disk space', says: ['Everything is slow and files won’t save.', 'It’s just really slow lately.'], finds: { disk: '1.1 GB free of 256 GB (99% full)' } },
  { id: 'malware', fix: 'Remove malware', says: ['Slow, and adverts pop up with the browser closed.', 'It’s just really slow lately.'], finds: { tasks: 'Unknown “svc-helper32” using 88% CPU', startup: '7 apps start with the system, one unsigned' } },
  { id: 'startup', fix: 'Turn off startup apps', says: ['Takes ages to start, then it’s fine.', 'It’s just really slow lately.'], finds: { startup: '27 apps start with the system' } },
  { id: 'heat', fix: 'Clean the fan and vents', says: ['Shuts off during videos and the fan roars.', 'It turns itself off sometimes.'], finds: { temps: 'CPU 99 °C under load, fan at 100%' } },
  { id: 'battery', fix: 'Replace the battery', says: ['Dies within minutes when unplugged.', 'It turns itself off sometimes.'], finds: { battery: 'Battery health 23%, 812 cycles' } },
  { id: 'ram', fix: 'Replace the faulty RAM', says: ['Random crashes with a blue error screen.', 'It crashes now and then.'], finds: { memory: 'Errors found in memory slot 2' } },
  { id: 'driver', fix: 'Reinstall the Wi-Fi driver', says: ['No internet on the laptop, but the phone works.', 'The internet doesn’t work.'], finds: { network: 'Wi-Fi adapter: driver error (code 10)' } },
  { id: 'router', fix: 'Restart the router', says: ['No internet on anything in the house.', 'The internet doesn’t work.'], finds: { network: 'Adapter fine. Router not answering; other devices offline too' } },
  { id: 'updates', fix: 'Install system updates', says: ['A new app won’t install: “system too old”.', 'Some apps won’t install.'], finds: { updates: '31 updates pending, last installed 14 months ago' } },
];

const CHECK_COST = 3; // seconds

export function PcFixGig({ seed, level, onDone }: GigProps) {
  const total = 55 + skillTime(level);
  const cases = useMemo(() => {
    const r = seeded(seed, 'pcfix');
    return r.shuffle(FAULTS.slice()).slice(0, 3).map((f) => ({ f, says: f.says[r.chance(0.6) ? 1 : 0], owner: r.pick(['Mrs Okafor', 'Dev', 'Mr Lindqvist', 'Aunt Rosa', 'Kai', 'Mr Brennan']) }));
  }, [seed]);
  const [i, setI] = useState(0);
  const [ran, setRan] = useState<CheckId[]>([]);
  const [scores, setScores] = useState<number[]>([]);
  const [verdict, setVerdict] = useState<{ good: boolean; text: string } | null>(null);
  const done = useRef(false);

  const finish = (sc = scores) => {
    if (done.current) return;
    done.current = true;
    timer.stop();
    onDone(clamp01(sc.reduce((a, b) => a + b, 0) / cases.length));
  };
  const timer = useGigTimer(total, () => finish());
  const c = cases[i];
  const run = (id: CheckId) => {
    if (verdict || ran.includes(id)) return;
    setRan([...ran, id]);
    timer.lose(CHECK_COST);
  };
  const fix = (name: string) => {
    if (verdict || done.current) return;
    const good = name === c.f.fix;
    const sc = good ? Math.max(0.5, 1 - 0.08 * Math.max(0, ran.length - 2)) : 0;
    const next = [...scores, sc];
    setScores(next);
    setVerdict({ good, text: good ? `Fixed! ${c.owner} is delighted.` : `That didn’t help. The real problem: ${c.f.fix.toLowerCase()}.` });
    setTimeout(() => {
      setVerdict(null);
      setRan([]);
      if (i + 1 >= cases.length) finish(next);
      else setI(i + 1);
    }, good ? 900 : 1600);
  };
  const fixes = useMemo(() => seeded(seed, 'fixes').shuffle(FAULTS.map((f) => f.fix)), [seed]);

  return (
    <GigFrame title="Laptop rescue" left={timer.left} total={total} progress={`Laptop ${i + 1}/${cases.length} · ${scores.filter((x) => x > 0).length} fixed`} hint={`Run checks to find the fault (each costs ${CHECK_COST}s), then pick one fix. A wrong fix fails the laptop.`}>
      <div className="grid grid-cols-[1fr_300px] gap-4">
        <div>
          <div className="flex items-start gap-3 rounded-2xl bg-white p-4 shadow-sm">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl" style={{ background: QS.soft }}><Laptop size={26} color={QS.C} /></div>
            <div>
              <div className="text-[12px] font-black uppercase tracking-wide text-black/45">{c.owner} says</div>
              <div className="text-[18px] font-black leading-snug">“{c.says}”</div>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {CHECKS.map((k) => {
              const done = ran.includes(k.id);
              const res = c.f.finds[k.id] ?? k.ok;
              const bad = !!c.f.finds[k.id];
              return (
                <button key={k.id} onClick={() => run(k.id)} disabled={done || !!verdict} className="rounded-xl bg-white px-3 py-2 text-left shadow-sm disabled:cursor-default" style={{ outline: done ? `2px solid ${bad ? QS.bad : '#cbd5e1'}` : 'none' }}>
                  <div className="flex items-center justify-between text-[13px] font-black">{k.name}{!done && <span className="text-[11px] font-bold text-black/40">−{CHECK_COST}s</span>}</div>
                  <div className={`mt-0.5 text-[12px] ${done ? (bad ? 'font-bold text-[#b91c1c]' : 'text-black/60') : 'text-black/35'}`}>{done ? res : 'Click to run'}</div>
                </button>
              );
            })}
          </div>
        </div>
        <div className="rounded-2xl bg-white p-3 shadow-sm">
          <div className="mb-2 flex items-center gap-1.5 text-[13px] font-black"><Wrench size={14} color={QS.C} /> Apply a fix</div>
          <div className="space-y-1.5">
            {fixes.map((f) => <button key={f} onClick={() => fix(f)} disabled={!!verdict} className="w-full rounded-xl px-3 py-2 text-left text-[12.5px] font-bold hover:bg-[#efe7ff]" style={{ background: '#f6f3ff' }}>{f}</button>)}
          </div>
          {verdict && <div className={`mt-3 rounded-xl px-3 py-2 text-[12.5px] font-bold ${verdict.good ? 'bg-[#dcfce7] text-[#15803d]' : 'bg-[#fee2e2] text-[#b91c1c]'}`}>{verdict.text}</div>}
        </div>
      </div>
    </GigFrame>
  );
}
