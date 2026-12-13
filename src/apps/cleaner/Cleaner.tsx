import { useEffect, useRef, useState } from 'react';
import { Sparkles, ShieldAlert, ShieldCheck, Trash2, Loader2, HardDrive } from 'lucide-react';
import { useGame } from '../../store/game';
import type { Win } from '../../store/os';
import type { GameState } from '../../engine/types';
import { cleanComputer, computerSpeed } from '../../engine/shop';
import { trashFile } from '../../engine/files';
import { sfx } from '../../os/sound';

const STEPS = ['Browser cache', 'Temporary files', 'Old logs', 'Downloads', 'Running programs'];

function suspicious(g: GameState) {
  return g.files.filter((f) => f.kind === 'exe' && f.parent !== 'trash' && !f.meta?.installs);
}

function Ring({ value }: { value: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const color = value >= 0.75 ? '#2fb873' : value >= 0.5 ? '#f0a33a' : '#ef4f5f';
  return (
    <svg width="130" height="130" viewBox="0 0 130 130" aria-label={`Computer speed ${Math.round(value * 100)}%`}>
      <circle cx="65" cy="65" r={r} stroke="var(--line)" strokeWidth="10" fill="none" />
      <circle cx="65" cy="65" r={r} stroke={color} strokeWidth="10" fill="none" strokeLinecap="round" strokeDasharray={`${c * value} ${c}`} transform="rotate(-90 65 65)" style={{ transition: 'stroke-dasharray 0.6s' }} />
      <text x="65" y="62" textAnchor="middle" fontSize="26" fontWeight="700" fill="currentColor">{Math.round(value * 100)}%</text>
      <text x="65" y="82" textAnchor="middle" fontSize="11" fill="var(--muted)">speed</text>
    </svg>
  );
}

export function CleanerApp(_: { win: Win }) {
  const g = useGame((s) => s.game)!;
  const act = useGame((s) => s.act);
  const [phase, setPhase] = useState<'idle' | 'scanning' | 'results' | 'done'>('idle');
  const [step, setStep] = useState(0);
  const [report, setReport] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);
  const speed = computerSpeed(g);
  const sus = suspicious(g);
  const junk = g.computer.junk;
  const parts = [['Browser cache', 0.45], ['Temporary files', 0.3], ['Old logs', 0.25]] as const;

  const scan = () => {
    setPhase('scanning');
    setStep(0);
    sfx('click');
    let i = 0;
    timer.current = setInterval(() => {
      i++;
      setStep(i);
      if (i >= STEPS.length) { clearInterval(timer.current!); timer.current = null; setPhase('results'); sfx('notify'); }
    }, 380);
  };
  const clean = () => {
    const before = Math.round(computerSpeed(g) * 100);
    const r = act((s) => { const had = s.computer.malware > 0; const res = cleanComputer(s, true); if (had && s.computer.malware === 0) s.flags.cleanedMalware = true; return res; });
    const after = Math.round(computerSpeed(useGame.getState().game!) * 100);
    setReport(`${r.message} Speed ${before}% → ${after}%.`);
    setPhase('done');
    sfx('good');
  };

  return (
    <div className="flex h-full flex-col bg-base p-5 text-fg">
      <div className="flex items-center gap-5">
        <Ring value={speed} />
        <div className="flex-1">
          <div className="flex items-center gap-2 text-[18px] font-semibold">{g.computer.malware > 0 ? <ShieldAlert className="text-danger" size={20} /> : <ShieldCheck className="text-success" size={20} />} {g.computer.malware > 0 ? 'Threats found' : junk > 400 ? 'Needs a clean' : 'Looking good'}</div>
          <div className="mt-1 text-[12.5px] text-muted">{junk.toLocaleString()} MB of junk · {g.computer.malware > 0 ? `unwanted programs are using ${g.computer.malware}% of your processor` : 'no threats running'} · {sus.length} suspicious download{sus.length === 1 ? '' : 's'}</div>
          <div className="mt-3 flex gap-2">
            {phase !== 'scanning' && <button className="btn btn-primary" onClick={scan}><Sparkles size={14} /> {phase === 'idle' ? 'Scan now' : 'Scan again'}</button>}
            {phase === 'results' && <button className="btn" onClick={clean}>Clean everything</button>}
          </div>
        </div>
      </div>

      <div className="mt-5 min-h-0 flex-1 overflow-auto">
        {phase === 'scanning' && (
          <div className="space-y-1.5">
            {STEPS.map((sName, i) => <div key={sName} className="flex items-center gap-2 text-[13px]">{i < step ? <ShieldCheck size={14} className="text-success" /> : i === step ? <Loader2 size={14} className="animate-spin text-accent" /> : <span className="inline-block w-[14px]" />}<span className={i <= step ? '' : 'text-muted'}>{sName}</span></div>)}
          </div>
        )}
        {phase === 'results' && (
          <div className="space-y-3">
            <div className="card p-3">
              <div className="mb-2 flex items-center gap-2 text-[13px] font-semibold"><HardDrive size={14} /> Junk files</div>
              {parts.map(([n, f]) => <div key={n} className="flex justify-between text-[12.5px]"><span>{n}</span><span className="tnum text-muted">{Math.round(junk * f).toLocaleString()} MB</span></div>)}
            </div>
            <div className="card p-3">
              <div className="mb-1 flex items-center gap-2 text-[13px] font-semibold"><ShieldAlert size={14} /> Running threats</div>
              <div className="text-[12.5px] text-muted">{g.computer.malware > 0 ? `Unwanted programs are slowing your computer by about ${Math.round(g.computer.malware / 1.6)}%. A full clean removes them.` : 'None found.'}</div>
            </div>
            <div className="card p-3">
              <div className="mb-1 text-[13px] font-semibold">Suspicious downloads</div>
              {sus.length === 0 ? <div className="text-[12.5px] text-muted">None. Only install software from the Software Center or a developer’s official site.</div> : sus.map((f) => (
                <div key={f.id} className="flex items-center justify-between py-1 text-[12.5px]"><span>{f.name} <span className="text-muted">· not from a trusted publisher</span></span><button className="btn btn-sm" onClick={() => { act((s) => { trashFile(s, f.id); }); sfx('click'); }}><Trash2 size={12} /> Move to Trash</button></div>
              ))}
            </div>
          </div>
        )}
        {phase === 'done' && <div className="rounded-xl bg-success/15 p-4 text-[13px] text-success">{report}</div>}
        {phase === 'idle' && <div className="text-[12.5px] text-muted">Sweep Cleaner Pro removes junk and unwanted programs in one go. Junk builds up as you browse; bad downloads add unwanted programs that slow page loads and work.</div>}
      </div>
    </div>
  );
}
