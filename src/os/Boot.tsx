import { useEffect, useRef, useState } from 'react';
import { Plus, Upload, Trash2, ArrowRight, Skull, ChevronLeft, Check } from 'lucide-react';
import { storage, type SaveMeta } from '../store/storage';
import { useGame } from '../store/game';
import { Wallpaper } from '../ui/Wallpaper';
import { Avatar } from '../ui/common';
import { EDUCATION, STRENGTHS, DIFFICULTY, SCENARIOS } from '../config/economy';
import type { Difficulty, Education, ScenarioId, Strength } from '../engine/types';
import { sfx } from './sound';
import { shortMoney, fmtDate } from '../engine/calendar';

const BOOT_LINES = [
  '[    0.000000] Ladder kernel 6.9.1-ladder (builder@ladderos) #1 SMP PREEMPT',
  '[    0.004112] Command line: BOOT_IMAGE=/vmlinuz root=/dev/ladder0 quiet splash',
  '[    0.091283] Memory: 16384K/16777216K available',
  '[    0.212004] ACPI: Power Button [PWRF]',
  '[    0.390117] ladder-net: link up, 1000 Mbps',
  '[    0.501228] Mounting /home ...',
  '[  OK  ] Started Ladder Display Manager.',
  '[  OK  ] Reached target Graphical Interface.',
];

export function BootScreen({ onDone }: { onDone: () => void }) {
  const [lines, setLines] = useState(0);
  const [logo, setLogo] = useState(false);
  useEffect(() => {
    const id = setInterval(() => setLines((n) => n + 1), 140);
    const t1 = setTimeout(() => { setLogo(true); clearInterval(id); }, BOOT_LINES.length * 140 + 200);
    const t2 = setTimeout(onDone, BOOT_LINES.length * 140 + 2300);
    return () => { clearInterval(id); clearTimeout(t1); clearTimeout(t2); };
  }, [onDone]);
  return (
    <div className="fixed inset-0 bg-black font-mono text-[12px] text-[#b8c0cc]" onClick={onDone}>
      {!logo ? (
        <div className="p-6">
          {BOOT_LINES.slice(0, lines).map((l, i) => (
            <div key={i}>{l.startsWith('[  OK') ? <><span className="text-[#3ddc84]">[  OK  ]</span>{l.slice(8)}</> : l}</div>
          ))}
        </div>
      ) : (
        <div className="anim-fade flex h-full flex-col items-center justify-center gap-8">
          <LadderLogo size={84} />
          <div className="font-sans text-[22px] font-semibold tracking-wide text-white">Ladder OS</div>
          <div className="h-6 w-6 rounded-full border-2 border-white/20 border-t-white" style={{ animation: 'spin 0.9s linear infinite' }} />
        </div>
      )}
      <div className="absolute bottom-4 right-6 font-sans text-[11px] text-white/30">click to skip</div>
    </div>
  );
}

export function LadderLogo({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64">
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8b6cff" />
          <stop offset="1" stopColor="#22c3a6" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#lg)" />
      <path d="M22 12v40M42 12v40M22 21h20M22 31h20M22 41h20" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

function useNow() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function LoginScreen({ onLoaded, onNew }: { onLoaded: () => void; onNew: () => void }) {
  const [saves, setSaves] = useState<SaveMeta[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const load = useGame((s) => s.load);
  const importSave = useGame((s) => s.importSave);
  const fileRef = useRef<HTMLInputElement>(null);
  const now = useNow();
  const refresh = () => storage.list().then(setSaves);
  useEffect(() => { refresh(); }, []);

  const doLoad = async (slot: string) => {
    sfx('boot');
    if (await load(slot)) onLoaded();
    else setErr('That save could not be read.');
  };

  return (
    <div className="fixed inset-0 overflow-hidden" data-theme="graphite" data-accent="violet">
      <Wallpaper id="dunes" className="scale-105 blur-md" />
      <div className="absolute inset-0 bg-black/35" />
      <div className="relative flex h-full flex-col items-center pt-[9vh] text-white">
        <div className="text-[84px] font-light leading-none tnum">{now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}</div>
        <div className="mt-2 text-[18px] font-medium opacity-90">{now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        <div className="mt-[7vh] text-[13px] font-semibold uppercase tracking-[0.2em] opacity-70">Choose a user</div>
        <div className="mt-4 flex max-w-[980px] flex-wrap justify-center gap-4 px-6">
          {saves?.map((m) => (
            <div key={m.slot} className="group relative">
              <button onClick={() => doLoad(m.slot)} className="glass flex w-[200px] flex-col items-center gap-3 rounded-3xl border border-white/15 bg-white/10 p-5 transition hover:-translate-y-1 hover:bg-white/15">
                <Avatar name={m.name} size={72} />
                <div className="text-center">
                  <div className="text-[15px] font-semibold">{m.name}</div>
                  <div className="mt-0.5 text-[12px] opacity-75">{m.title}</div>
                  <div className="mt-2 flex items-center justify-center gap-2 text-[11px] opacity-70">
                    <span>Day {m.day}</span>·<span>{shortMoney(m.netWorth)}</span>
                    {m.difficulty === 'hardcore' && <Skull size={12} />}
                    {m.generation > 1 && <span>Gen {m.generation}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-1 text-[12px] font-semibold text-white/90 opacity-0 transition group-hover:opacity-100">Continue <ArrowRight size={13} /></div>
              </button>
              <button title="Delete save" onClick={() => setConfirmDel(m.slot)} className="absolute right-2 top-2 rounded-full p-1.5 text-white/60 opacity-0 transition hover:bg-black/30 hover:text-white group-hover:opacity-100"><Trash2 size={14} /></button>
              {confirmDel === m.slot && (
                <div className="anim-pop absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-3xl bg-black/80 p-4 text-center">
                  <div className="text-[13px]">Delete {m.name} forever?</div>
                  <div className="flex gap-2">
                    <button className="btn btn-sm" onClick={() => setConfirmDel(null)}>Cancel</button>
                    <button className="btn btn-danger btn-sm" onClick={async () => { await storage.remove(m.slot); setConfirmDel(null); refresh(); }}>Delete</button>
                  </div>
                </div>
              )}
            </div>
          ))}
          <button onClick={() => { sfx('click'); onNew(); }} className="glass flex w-[200px] flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-white/30 bg-white/5 p-5 transition hover:-translate-y-1 hover:bg-white/10">
            <div className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-white/15"><Plus size={32} /></div>
            <div className="text-[15px] font-semibold">New life</div>
            <div className="text-[12px] opacity-70">Start from $150</div>
          </button>
        </div>
        <button onClick={() => fileRef.current?.click()} className="mt-8 flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-[13px] hover:bg-white/15"><Upload size={14} /> Import a save file</button>
        <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          try {
            await importSave(await f.text());
            refresh();
            setErr(null);
          } catch (ex) {
            setErr((ex as Error).message);
          }
          e.target.value = '';
        }} />
        {err && <div className="mt-3 rounded-lg bg-[#e5484d]/80 px-3 py-1.5 text-[12px]">{err}</div>}
        <div className="absolute bottom-5 flex items-center gap-2 text-[12px] opacity-60"><LadderLogo size={18} /> Ladderbound · Ladder OS · all companies and people are fictional</div>
      </div>
    </div>
  );
}

const STEPS = ['Welcome', 'About you', 'Education', 'Strength', 'Challenge', 'Ready'];

export function SetupWizard({ onDone, onBack }: { onDone: () => void; onBack: () => void }) {
  const start = useGame((s) => s.start);
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [age, setAge] = useState(22);
  const [education, setEducation] = useState<Education>('college');
  const [strength, setStrength] = useState<Strength>('people');
  const [difficulty, setDifficulty] = useState<Difficulty>('realistic');
  const [scenario, setScenario] = useState<ScenarioId>('standard');
  const [busy, setBusy] = useState(false);
  const valid = step !== 1 || (name.trim().length >= 2 && age >= 18 && age <= 70);

  const finish = async () => {
    setBusy(true);
    sfx('boot');
    await new Promise((r) => setTimeout(r, 900));
    await start({ name: name.trim(), age, education, strength, difficulty, scenario });
    onDone();
  };

  const Option = ({ on, title, desc, extra, onClick }: { on: boolean; title: string; desc: string; extra?: string; onClick: () => void }) => (
    <button onClick={onClick} className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${on ? 'border-accent bg-accentsoft' : 'border-line bg-surface hover:bg-surface2'}`}>
      <div className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-accent bg-accent text-white' : 'border-line'}`}>{on && <Check size={12} strokeWidth={3} />}</div>
      <div className="min-w-0">
        <div className="text-[14px] font-semibold text-fg">{title}</div>
        <div className="text-[12.5px] text-muted">{desc}</div>
        {extra && <div className="mt-1 text-[11.5px] font-medium text-accent">{extra}</div>}
      </div>
    </button>
  );

  return (
    <div className="fixed inset-0" data-theme="graphite" data-accent="violet">
      <Wallpaper id="dunes" className="blur-lg" />
      <div className="absolute inset-0 bg-black/40" />
      <div className="relative flex h-full items-center justify-center p-4">
        <div className="anim-win flex h-[min(620px,92vh)] w-[min(860px,96vw)] overflow-hidden rounded-2xl border border-line bg-base text-fg shadow-2xl">
          <div className="hidden w-[220px] shrink-0 flex-col border-r border-line bg-surface p-5 sm:flex">
            <div className="flex items-center gap-2"><LadderLogo size={28} /><div className="text-[14px] font-semibold">Ladder OS setup</div></div>
            <div className="mt-6 space-y-1">
              {STEPS.map((s, i) => (
                <div key={s} className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] ${i === step ? 'bg-accentsoft font-semibold text-accent' : i < step ? 'text-fg' : 'text-muted'}`}>
                  <div className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${i < step ? 'bg-accent text-white' : i === step ? 'border-2 border-accent' : 'border border-line'}`}>{i < step ? <Check size={11} strokeWidth={3} /> : i + 1}</div>
                  {s}
                </div>
              ))}
            </div>
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto p-7">
              {busy ? (
                <div className="flex h-full flex-col items-center justify-center gap-4">
                  <div className="h-8 w-8 rounded-full border-[3px] border-line border-t-accent" style={{ animation: 'spin 0.8s linear infinite' }} />
                  <div className="text-[15px] font-semibold">Setting up your desktop…</div>
                  <div className="text-[13px] text-muted">Generating Port Halden: companies, markets, job listings.</div>
                </div>
              ) : step === 0 ? (
                <div>
                  <div className="text-[26px] font-semibold">Welcome to Port Halden</div>
                  <p className="mt-3 text-[14px] leading-relaxed text-muted">You just moved into a shared room with $150 in the bank and rent due in seven days. This computer is your way up: find work, pay your bills, learn skills, and climb from barista to boardroom and beyond.</p>
                  <div className="mt-6 grid grid-cols-3 gap-3 text-[12.5px]">
                    {[['Realistic', 'Taxes, rent, rejections and slow promotions.'], ['Long-term', 'Always a next goal, never a real-life timer.'], ['Fictional', 'Every company, site and person is made up.']].map(([t, d]) => (
                      <div key={t} className="card p-3"><div className="font-semibold">{t}</div><div className="mt-1 text-muted">{d}</div></div>
                    ))}
                  </div>
                  <div className="mt-6 text-[12.5px] text-muted">Game time pauses when you close the game. A game day is about 8 minutes of play.</div>
                </div>
              ) : step === 1 ? (
                <div>
                  <div className="text-[22px] font-semibold">About you</div>
                  <div className="mt-5 space-y-4">
                    <label className="block">
                      <div className="mb-1.5 text-[12.5px] font-semibold text-muted">Full name</div>
                      <input autoFocus className="input w-full !h-10 !text-[15px]" value={name} onChange={(e) => setName(e.target.value.slice(0, 32))} placeholder="e.g. Alex Rivers" onKeyDown={(e) => e.key === 'Enter' && valid && setStep(2)} />
                    </label>
                    <label className="block">
                      <div className="mb-1.5 text-[12.5px] font-semibold text-muted">Age (18 or older)</div>
                      <input type="number" min={18} max={70} className="input w-32 !h-10 !text-[15px]" value={age} onChange={(e) => setAge(Number(e.target.value))} />
                    </label>
                    {name.trim().length >= 2 && (
                      <div className="flex items-center gap-3 rounded-xl bg-surface p-3"><Avatar name={name} size={44} /><div><div className="font-semibold">{name}</div><div className="text-[12px] text-muted">{age} years old · Eastgate, Port Halden</div></div></div>
                    )}
                    {age < 18 && <div className="text-[12.5px] text-danger">You must be 18 or older.</div>}
                  </div>
                </div>
              ) : step === 2 ? (
                <div>
                  <div className="text-[22px] font-semibold">Education</div>
                  <div className="mt-1 text-[13px] text-muted">More education means more starting skills, and more student debt.</div>
                  <div className="mt-4 space-y-2">
                    {(Object.keys(EDUCATION) as Education[]).map((k) => (
                      <Option key={k} on={education === k} onClick={() => setEducation(k)} title={EDUCATION[k].name} desc={EDUCATION[k].desc} extra={EDUCATION[k].debt ? `Student loan: $${EDUCATION[k].debt.toLocaleString()}` : 'No debt'} />
                    ))}
                  </div>
                </div>
              ) : step === 3 ? (
                <div>
                  <div className="text-[22px] font-semibold">Starting strength</div>
                  <div className="mt-1 text-[13px] text-muted">What are you naturally good at?</div>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    {(Object.keys(STRENGTHS) as Strength[]).map((k) => (
                      <Option key={k} on={strength === k} onClick={() => setStrength(k)} title={STRENGTHS[k].name} desc={STRENGTHS[k].desc} extra={STRENGTHS[k].perk} />
                    ))}
                  </div>
                </div>
              ) : step === 4 ? (
                <div>
                  <div className="text-[22px] font-semibold">Challenge</div>
                  <div className="mt-4 text-[12.5px] font-semibold text-muted">Difficulty</div>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {(Object.keys(DIFFICULTY) as Difficulty[]).map((k) => (
                      <Option key={k} on={difficulty === k} onClick={() => setDifficulty(k)} title={DIFFICULTY[k].name} desc={DIFFICULTY[k].desc} />
                    ))}
                  </div>
                  <div className="mt-5 text-[12.5px] font-semibold text-muted">Scenario</div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {(Object.keys(SCENARIOS) as ScenarioId[]).map((k) => (
                      <Option key={k} on={scenario === k} onClick={() => setScenario(k)} title={SCENARIOS[k].name} desc={SCENARIOS[k].desc} />
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <div className="text-[22px] font-semibold">Ready, {name.split(' ')[0]}?</div>
                  <div className="mt-4 space-y-2 text-[13.5px]">
                    {[
                      ['Education', EDUCATION[scenario === 'nodegree' ? 'highschool' : education].name],
                      ['Strength', scenario === 'nodegree' ? 'None (scenario)' : STRENGTHS[strength].name],
                      ['Difficulty', DIFFICULTY[difficulty].name],
                      ['Scenario', SCENARIOS[scenario].name],
                      ['Money', scenario === 'jobloss' ? '$600' : '$150'],
                      ['First rent', `$90 on ${fmtDate(7)}`],
                    ].map(([k, v]) => (
                      <div key={k} className="flex justify-between rounded-lg bg-surface px-3 py-2"><span className="text-muted">{k}</span><span className="font-semibold">{v}</span></div>
                    ))}
                  </div>
                  {difficulty === 'hardcore' && <div className="mt-3 rounded-lg bg-[#e5484d]/15 px-3 py-2 text-[12.5px] text-danger">Hardcore keeps a single save. Starting this replaces any other hardcore run.</div>}
                </div>
              )}
            </div>
            {!busy && (
              <div className="flex items-center justify-between border-t border-line bg-surface px-6 py-3">
                <button className="btn btn-ghost" onClick={() => (step === 0 ? onBack() : setStep(step - 1))}><ChevronLeft size={15} /> {step === 0 ? 'Back to login' : 'Back'}</button>
                {step < STEPS.length - 1 ? (
                  <button className="btn btn-primary" disabled={!valid} onClick={() => setStep(step + 1)}>Continue</button>
                ) : (
                  <button className="btn btn-primary" onClick={finish}>Start my life</button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
