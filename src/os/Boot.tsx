import { useEffect, useRef, useState } from 'react';
import { Plus, Upload, Trash2, ArrowRight, Skull, ChevronLeft, Check } from 'lucide-react';
import { storage, type SaveMeta } from '../store/storage';
import { useGame } from '../store/game';
import { Wallpaper } from '../ui/Wallpaper';
import { Avatar } from '../ui/common';
import { Glossy } from '../ui/icons';
import { EDUCATION, STRENGTHS, DIFFICULTY, SCENARIOS } from '../config/economy';
import type { Difficulty, Education, ScenarioId, Strength } from '../engine/types';
import { sfx } from './sound';
import { shortMoney, fmtDate } from '../engine/calendar';
import { MatchDialog, type MatchTicket } from '../online/MatchDialog';

export function BootScreen({ onDone }: { onDone: () => void }) {
  const [stage, setStage] = useState(0);
  useEffect(() => {
    const t1 = setTimeout(() => setStage(1), 350);
    const t2 = setTimeout(onDone, 2600);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [onDone]);
  return (
    <div className="fixed inset-0 bg-black text-white" onClick={onDone}>
      {stage > 0 && (
        <div className="anim-fade flex h-full flex-col items-center justify-center">
          <OSLogo size={96} />
          <div className="mt-5 text-[20px] tracking-wide">Windoes<span className="ml-2 font-bold">12</span></div>
          <div className="boot-dots mt-16" aria-label="Starting">{[0, 1, 2, 3, 4].map((i) => <i key={i} />)}</div>
        </div>
      )}
      <div className="absolute bottom-4 right-6 text-[11px] text-white/30">click to skip</div>
    </div>
  );
}

/** The Windoes 12 mark: an original "W" of rising steps. */
export function OSLogo({ size = 64 }: { size?: number }) {
  return <Glossy name="start" size={size} />;
}

function useNow() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function LoginScreen({ onLoaded, onNew, onMatch }: { onLoaded: () => void; onNew: () => void; onMatch: (t: MatchTicket) => void }) {
  const [saves, setSaves] = useState<SaveMeta[] | null>(null);
  const [matchOpen, setMatchOpen] = useState(false);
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
    <div className="fixed inset-0 overflow-hidden" data-theme="graphite" data-accent="blue">
      <Wallpaper id="glasswave" className="scale-105 blur-md" />
      <div className="absolute inset-0 bg-black/35" />
      <div className="relative flex h-full flex-col items-center pt-[9vh] text-white">
        <div className="text-[84px] font-light leading-none tnum">{now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}</div>
        <div className="mt-2 text-[18px] font-medium opacity-90">{now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        <div className="mt-[7vh] text-[13px] font-semibold uppercase tracking-[0.2em] opacity-70">Choose a user</div>
        <div className="mt-4 flex max-w-[980px] flex-wrap justify-center gap-4 px-6">
          {saves?.map((m) => (
            <div key={m.slot} className="group relative">
              <button onClick={() => doLoad(m.slot)} className="glass flex w-[200px] flex-col items-center gap-3 rounded-lg border border-white/15 bg-white/10 p-5 transition hover:-translate-y-1 hover:bg-white/15">
                <Avatar name={m.name} size={72} />
                <div className="text-center">
                  <div className="text-[15px] font-semibold">{m.name}</div>
                  <div className="mt-0.5 text-[12px] opacity-75">{m.title}</div>
                  <div className="mt-2 flex items-center justify-center gap-2 text-[11px] opacity-70">
                    <span>Day {m.day}</span>·<span>{shortMoney(m.netWorth)}</span>
                    {m.difficulty === 'hardcore' && <Skull size={12} />}
                    {m.generation > 1 && <span>Gen {m.generation}</span>}
                  </div>
                  {m.match && <div className="mt-1.5 inline-flex items-center gap-1 rounded-[3px] bg-white/15 px-1.5 py-[1px] text-[10.5px] font-semibold"><Glossy name="network" size={12} /> Match {m.match}</div>}
                </div>
                <div className="flex items-center gap-1 text-[12px] font-semibold text-white/90 opacity-0 transition group-hover:opacity-100">Continue <ArrowRight size={13} /></div>
              </button>
              <button title="Delete save" onClick={() => setConfirmDel(m.slot)} className="absolute right-2 top-2 rounded-full p-1.5 text-white/60 opacity-0 transition hover:bg-black/30 hover:text-white group-hover:opacity-100"><Trash2 size={14} /></button>
              {confirmDel === m.slot && (
                <div className="anim-pop absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-lg bg-black/80 p-4 text-center">
                  <div className="text-[13px]">Delete {m.name} forever?</div>
                  <div className="flex gap-2">
                    <button className="btn btn-sm" onClick={() => setConfirmDel(null)}>Cancel</button>
                    <button className="btn btn-danger btn-sm" onClick={async () => { await storage.remove(m.slot); setConfirmDel(null); refresh(); }}>Delete</button>
                  </div>
                </div>
              )}
            </div>
          ))}
          <button onClick={() => { sfx('click'); onNew(); }} className="glass flex w-[200px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-white/30 bg-white/5 p-5 transition hover:-translate-y-1 hover:bg-white/10">
            <div className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-white/15"><Plus size={32} /></div>
            <div className="text-[15px] font-semibold">New life</div>
            <div className="text-[12px] opacity-70">Start from $150</div>
          </button>
          <button onClick={() => { sfx('click'); setMatchOpen(true); }} className="glass flex w-[200px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-white/30 bg-white/5 p-5 transition hover:-translate-y-1 hover:bg-white/10">
            <div className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-white/15"><Glossy name="network" size={40} /></div>
            <div className="text-[15px] font-semibold">Online match</div>
            <div className="text-[12px] opacity-70">Race friends to the top</div>
          </button>
        </div>
        <button onClick={() => fileRef.current?.click()} className="mt-8 flex items-center gap-2 rounded-[4px] border border-white/20 bg-white/10 px-4 py-2 text-[13px] hover:bg-white/15"><Upload size={14} /> Import a save file</button>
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
        <div className="absolute bottom-5 flex items-center gap-2 text-[12px] opacity-60"><OSLogo size={18} /> Windoes 12 · Ladderbound · all companies and people are fictional</div>
      </div>
      {matchOpen && <MatchDialog onClose={() => setMatchOpen(false)} onReady={(t) => { setMatchOpen(false); onMatch(t); }} />}
    </div>
  );
}

const STEPS = ['Welcome', 'About you', 'Education', 'Strength', 'Challenge', 'Ready'];

export function SetupWizard({ onDone, onBack, match }: { onDone: () => void; onBack: () => void; match?: MatchTicket | null }) {
  const start = useGame((s) => s.start);
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [age, setAge] = useState(22);
  const [education, setEducation] = useState<Education>('college');
  const [strength, setStrength] = useState<Strength>('people');
  // an online match fixes the difficulty, the scenario and the world seed for every player
  const [difficulty, setDifficulty] = useState<Difficulty>(match?.view.room.difficulty ?? 'realistic');
  const [scenario, setScenario] = useState<ScenarioId>('standard');
  const [busy, setBusy] = useState(false);
  const valid = step !== 1 || (name.trim().length >= 2 && age >= 18 && age <= 70);

  const finish = async () => {
    setBusy(true);
    sfx('boot');
    await new Promise((r) => setTimeout(r, 900));
    const room = match?.view.room;
    await start({
      name: name.trim(), age, education, strength, difficulty, scenario,
      ...(match && room ? { seed: room.seed, online: { code: room.code, playerId: match.me.id, name: match.name, roomName: room.name, mode: room.mode, team: match.team, endDay: room.endDay } } : {}),
    });
    onDone();
  };

  const Option = ({ on, title, desc, extra, icon, onClick, compact }: { on: boolean; title: string; desc: string; extra?: string; icon: string; onClick: () => void; compact?: boolean }) => (
    <button
      onClick={onClick}
      role="radio"
      aria-checked={on}
      className={`group flex w-full items-center gap-3 border text-left transition-colors ${compact ? 'px-2.5 py-2' : 'px-3 py-2.5'} ${on ? 'border-accent bg-accentsoft' : 'border-line bg-base hover:border-[color-mix(in_srgb,var(--accent)_45%,var(--line))] hover:bg-hover'}`}
      style={{ borderRadius: 4, boxShadow: on ? 'inset 0 0 0 1px var(--accent)' : undefined }}
    >
      <Glossy name={icon} size={compact ? 34 : 40} />
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-bold text-fg">{title}</div>
        <div className="mt-0.5 text-[11.5px] leading-snug text-muted">{desc}</div>
        {extra && <div className="mt-1 text-[11px] text-accent">{extra}</div>}
      </div>
      <span className={`flex h-[16px] w-[16px] shrink-0 items-center justify-center rounded-full border ${on ? 'border-accent' : 'border-[var(--input-border)] bg-[var(--input-bg)]'}`} style={{ boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.12)' }}>
        {on && <span className="h-[8px] w-[8px] rounded-full bg-accent" />}
      </span>
    </button>
  );

  const heading = (title: string, sub?: string) => (
    <div className="mb-4 border-b border-line pb-3">
      <div className="text-[19px] font-bold text-fg">{title}</div>
      {sub && <div className="mt-1 text-[12px] text-muted">{sub}</div>}
    </div>
  );
  const summary: [string, string, string][] = [
    ['Education', EDUCATION[scenario === 'nodegree' ? 'highschool' : education].name, EDU_ICON[scenario === 'nodegree' ? 'highschool' : education]],
    ['Strength', scenario === 'nodegree' ? 'None (scenario)' : STRENGTHS[strength].name, scenario === 'nodegree' ? 'user' : STR_ICON[strength]],
    ['Difficulty', DIFFICULTY[difficulty].name, DIFF_ICON[difficulty]],
    ['Scenario', SCENARIOS[scenario].name, SCEN_ICON[scenario]],
    ['Money', scenario === 'jobloss' ? '$600' : '$150', 'ledgerpro'],
    ['First rent', `$90 on ${fmtDate(7)}`, 'calendar'],
    ...(match ? [['Online match', `${match.view.room.name} (${match.view.room.code})${match.team ? `, team ${match.team}` : ''}`, 'network'] as [string, string, string], ['Race ends', `End of day ${match.view.room.endDay} (${fmtDate(match.view.room.endDay)})`, 'goals'] as [string, string, string]] : []),
  ];

  return (
    <div className="os-ui fixed inset-0" data-theme="daylight" data-accent="blue">
      <Wallpaper id="glasswave" className="blur-lg" />
      <div className="absolute inset-0 bg-black/40" />
      <div className="relative flex h-full items-center justify-center p-4">
        <div className="anim-win flex h-[min(640px,94vh)] w-[min(900px,96vw)] flex-col overflow-hidden border text-fg" style={{ borderRadius: 'var(--win-radius)', borderColor: 'rgba(30,40,60,0.45)', boxShadow: '0 24px 70px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.25) inset' }}>
          {/* title bar, like every Windoes 12 window */}
          <div className="flex h-[34px] shrink-0 items-center gap-2 border-b border-line px-3 text-[12px]" style={{ background: 'linear-gradient(#f7f9fc, #e4e9f0)' }}>
            <OSLogo size={18} />
            <span className="flex-1">Windoes 12 Setup</span>
            <span className="text-[11px] text-muted">Step {step + 1} of {STEPS.length}</span>
          </div>
          <div className="flex min-h-0 flex-1 bg-base">
            <div className="hidden w-[210px] shrink-0 flex-col border-r border-line sm:flex" style={{ background: 'linear-gradient(#eef3f9, #e2e9f2)' }}>
              <div className="flex items-center gap-2.5 border-b border-line px-4 py-4">
                <OSLogo size={34} />
                <div className="leading-tight"><div className="text-[13px] font-bold">Windoes 12</div><div className="text-[10.5px] text-muted">Set up your new life</div></div>
              </div>
              <div className="flex-1 space-y-[2px] p-2">
                {STEPS.map((st, i) => (
                  <div key={st} className={`side-item ${i === step ? 'active' : ''} ${i > step ? 'opacity-60' : ''}`}>
                    <Glossy name={STEP_ICON[i]} size={18} />
                    <span className="flex-1">{st}</span>
                    {i < step && <Check size={13} className={i === step ? '' : 'text-success'} strokeWidth={3} />}
                  </div>
                ))}
              </div>
              {match && (
                <div className="mx-2 mb-2 border border-accent bg-accentsoft px-2.5 py-2 text-[11px] leading-snug" style={{ borderRadius: 4 }}>
                  <div className="flex items-center gap-1.5 font-bold"><Glossy name="network" size={14} /> Online match</div>
                  <div className="mt-0.5">{match.view.room.name}</div>
                  <div className="font-mono text-[12px] font-bold tracking-[0.15em]">{match.view.room.code}</div>
                  <div className="text-muted">Playing as {match.name}{match.team ? `, team ${match.team}` : ''}</div>
                </div>
              )}
              <div className="border-t border-line p-3 text-[10.5px] leading-snug text-muted">Every company, website and person in Port Halden is fictional.</div>
            </div>
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 overflow-y-auto px-7 py-6">
                {busy ? (
                  <div className="flex h-full flex-col items-center justify-center gap-4">
                    <div className="boot-dots" style={{ filter: 'invert(1)' }}>{[0, 1, 2, 3, 4].map((i) => <i key={i} />)}</div>
                    <div className="text-[14px] font-bold">Setting up your desktop…</div>
                    <div className="text-[12px] text-muted">Generating Port Halden: companies, markets, job listings.</div>
                    <div className="progress w-64"><div style={{ width: '70%' }} /></div>
                  </div>
                ) : step === 0 ? (
                  <div>
                    <div className="flex items-center gap-4 border-b border-line pb-4">
                      <Glossy name="sunrise" size={64} />
                      <div>
                        <div className="text-[21px] font-bold">Welcome to Port Halden</div>
                        <div className="mt-1 text-[12px] text-muted">This takes about a minute.</div>
                      </div>
                    </div>
                    <p className="mt-4 text-[13px] leading-relaxed">You just moved into a shared room with $150 in the bank and rent due in seven days. This computer is your way up: find work, pay your bills, learn skills, and climb from barista to boardroom and beyond.</p>
                    <div className="mt-5 divide-y divide-line border border-line" style={{ borderRadius: 4 }}>
                      {[['balance', 'Realistic', 'Taxes, rent, rejections and slow promotions.'], ['gradcap', 'Long-term', 'Always a next goal, never a real-life timer.'], ['people', 'Fictional', 'Every company, site and person is made up.']].map(([ic, t, d]) => (
                        <div key={t} className="flex items-center gap-3 px-3 py-2.5"><Glossy name={ic} size={32} /><div><div className="text-[12.5px] font-bold">{t}</div><div className="text-[11.5px] text-muted">{d}</div></div></div>
                      ))}
                    </div>
                    <div className="mt-4 flex items-center gap-2 text-[11.5px] text-muted"><Glossy name="clock" size={16} /> Game time pauses when you close the game. A game day is about 8 minutes of play.</div>
                  </div>
                ) : step === 1 ? (
                  <div>
                    {heading('About you', 'This is your character. Use any name you like; it never leaves this computer.')}
                    <div className="flex gap-6">
                      <div className="flex w-[120px] shrink-0 flex-col items-center gap-2 border border-line bg-surface p-3" style={{ borderRadius: 4 }}>
                        {name.trim().length >= 2 ? <Avatar name={name} size={64} /> : <Glossy name="user" size={64} />}
                        <div className="w-full truncate text-center text-[11px] text-muted">{name.trim() || 'New user'}</div>
                      </div>
                      <div className="flex-1 space-y-4">
                        <label className="block">
                          <div className="mb-1 text-[12px] font-bold">Full name</div>
                          <input autoFocus className="input w-full !h-8 !text-[13px]" value={name} onChange={(e) => setName(e.target.value.slice(0, 32))} placeholder="e.g. Alex Rivers" onKeyDown={(e) => e.key === 'Enter' && valid && setStep(2)} />
                        </label>
                        <label className="block">
                          <div className="mb-1 text-[12px] font-bold">Age</div>
                          <div className="flex items-center gap-2"><input type="number" min={18} max={70} className="input w-24 !h-8 !text-[13px]" value={age} onChange={(e) => setAge(Number(e.target.value))} /><span className="text-[11.5px] text-muted">18 to 70</span></div>
                        </label>
                        <div className="text-[11.5px] text-muted">Home: Eastgate, Port Halden</div>
                        {age < 18 && <div className="text-[12px] text-danger">You must be 18 or older.</div>}
                      </div>
                    </div>
                  </div>
                ) : step === 2 ? (
                  <div>
                    {heading('Education', 'More education means more starting skills, and more student debt.')}
                    <div className="space-y-1.5" role="radiogroup">
                      {(Object.keys(EDUCATION) as Education[]).map((k) => (
                        <Option key={k} icon={EDU_ICON[k]} on={education === k} onClick={() => setEducation(k)} title={EDUCATION[k].name} desc={EDUCATION[k].desc} extra={EDUCATION[k].debt ? `Student loan: $${EDUCATION[k].debt.toLocaleString()}` : 'No debt'} />
                      ))}
                    </div>
                  </div>
                ) : step === 3 ? (
                  <div>
                    {heading('Starting strength', 'What are you naturally good at? Each strength adds skills and a small perk.')}
                    <div className="grid grid-cols-2 gap-1.5" role="radiogroup">
                      {(Object.keys(STRENGTHS) as Strength[]).map((k) => (
                        <Option key={k} icon={STR_ICON[k]} on={strength === k} onClick={() => setStrength(k)} title={STRENGTHS[k].name} desc={STRENGTHS[k].desc} extra={STRENGTHS[k].perk} />
                      ))}
                    </div>
                  </div>
                ) : step === 4 && match ? (
                  <div>
                    {heading('Challenge', 'This match sets the challenge, so every player starts from the same place.')}
                    <div className="divide-y divide-line border border-line" style={{ borderRadius: 4 }}>
                      {[[DIFF_ICON[difficulty], 'Difficulty', DIFFICULTY[difficulty].name, DIFFICULTY[difficulty].desc], [SCEN_ICON.standard, 'Scenario', SCENARIOS.standard.name, SCENARIOS.standard.desc], ['network', 'World', 'Shared Port Halden', 'The same companies and first job listings as everyone else in the match.'], ['goals', 'Finish line', `End of day ${match.view.room.endDay}`, 'Score: net worth without casino winnings, inheritance or money from other players.']].map(([ic, k, v, d]) => (
                        <div key={k} className="flex items-center gap-3 px-3 py-2.5">
                          <Glossy name={ic} size={32} />
                          <div className="min-w-0 flex-1"><div className="text-[11px] text-muted">{k}</div><div className="text-[13px] font-bold">{v}</div><div className="text-[11.5px] text-muted">{d}</div></div>
                          <span className="text-[10.5px] font-bold uppercase tracking-wide text-muted">Locked</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : step === 4 ? (
                  <div>
                    {heading('Challenge', 'Pick how hard life is, and where your story starts.')}
                    <div className="text-[11.5px] font-bold uppercase tracking-wide text-muted">Difficulty</div>
                    <div className="mt-1.5 grid grid-cols-3 gap-1.5" role="radiogroup">
                      {(Object.keys(DIFFICULTY) as Difficulty[]).map((k) => (
                        <Option compact key={k} icon={DIFF_ICON[k]} on={difficulty === k} onClick={() => setDifficulty(k)} title={DIFFICULTY[k].name} desc={DIFFICULTY[k].desc} />
                      ))}
                    </div>
                    <div className="mt-4 text-[11.5px] font-bold uppercase tracking-wide text-muted">Scenario</div>
                    <div className="mt-1.5 grid grid-cols-2 gap-1.5" role="radiogroup">
                      {(Object.keys(SCENARIOS) as ScenarioId[]).map((k) => (
                        <Option compact key={k} icon={SCEN_ICON[k]} on={scenario === k} onClick={() => setScenario(k)} title={SCENARIOS[k].name} desc={SCENARIOS[k].desc} />
                      ))}
                    </div>
                  </div>
                ) : (
                  <div>
                    {heading(`Ready, ${name.split(' ')[0]}?`, 'Check your choices. You can go back and change any of them.')}
                    <div className="border border-line" style={{ borderRadius: 4 }}>
                      {summary.map(([k, v, ic], i) => (
                        <div key={k} className={`flex items-center gap-3 px-3 py-2 text-[12.5px] ${i % 2 ? 'bg-surface' : ''}`}>
                          <Glossy name={ic} size={22} />
                          <span className="w-28 text-muted">{k}</span>
                          <span className="font-bold">{v}</span>
                        </div>
                      ))}
                    </div>
                    {difficulty === 'hardcore' && <div className="mt-3 flex items-center gap-2 border border-[#f3b4b6] bg-[#fdecec] px-3 py-2 text-[12px] text-[#b42318]" style={{ borderRadius: 4 }}><Glossy name="hardcore" size={20} /> Hardcore keeps a single save. Starting this replaces any other hardcore run.</div>}
                  </div>
                )}
              </div>
              {!busy && (
                <div className="flex items-center justify-between border-t border-line px-5 py-2.5" style={{ background: 'linear-gradient(#f4f7fa, #e8edf3)' }}>
                  <button className="btn" onClick={() => (step === 0 ? onBack() : setStep(step - 1))}><ChevronLeft size={14} /> {step === 0 ? (match ? 'Leave match' : 'Back to login') : 'Back'}</button>
                  <div className="flex items-center gap-1.5">
                    {STEPS.map((_, i) => <span key={i} className="h-[6px] w-[6px] rounded-full" style={{ background: i <= step ? 'var(--accent)' : 'var(--line)' }} />)}
                  </div>
                  {step < STEPS.length - 1 ? (
                    <button className="btn btn-primary min-w-[96px]" disabled={!valid} onClick={() => setStep(step + 1)}>Next</button>
                  ) : (
                    <button className="btn btn-primary min-w-[96px]" onClick={finish}>Start my life</button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const STEP_ICON = ['sunrise', 'user', 'gradcap', 'people', 'gamepad', 'power'];
const EDU_ICON: Record<Education, string> = { highschool: 'diploma', trade: 'trade', college: 'college', bachelor: 'gradcap' };
const STR_ICON: Record<Strength, string> = { people: 'people', numbers: 'numbers', tinkerer: 'tinkerer', caregiver: 'caregiver', creative: 'creative', hustler: 'hustler' };
const DIFF_ICON: Record<Difficulty, string> = { relaxed: 'relaxed', realistic: 'balance', hardcore: 'hardcore' };
const SCEN_ICON: Record<ScenarioId, string> = { standard: 'sunrise', debt: 'debt', nodegree: 'backpack', recession: 'recession', jobloss: 'box' };
