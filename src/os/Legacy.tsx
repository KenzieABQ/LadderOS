import { useState } from 'react';
import { Crown, Check, LogOut, ArrowRight } from 'lucide-react';
import { useGame } from '../store/game';
import { Wallpaper } from '../ui/Wallpaper';
import { Avatar } from '../ui/common';
import { EDUCATION, STRENGTHS, LEGACY_BONUS_PER_GEN, MAX_GENERATIONS } from '../config/economy';
import type { Education, Strength } from '../engine/types';
import { estateFor, familyRecord, surnameOf } from '../engine/legacy';
import { money } from '../engine/calendar';
import { sfx } from './sound';
import { LadderLogo } from './Boot';

/** Shown instead of the desktop once a life has retired: the summary, then the heir's setup. */
export function LegacyScreen({ onContinue, onLogout }: { onContinue: () => void; onLogout: () => void }) {
  const g = useGame((s) => s.game)!;
  const startHeir = useGame((s) => s.startHeir);
  const load = useGame((s) => s.load);
  const [first, setFirst] = useState('');
  const [education, setEducation] = useState<Education>('bachelor');
  const [strength, setStrength] = useState<Strength>('numbers');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const me = familyRecord(g);
  const est = estateFor(g);
  const surname = surnameOf(g.character.name);
  const lastGen = g.generation >= MAX_GENERATIONS;
  const heirSlot = g.flags.heirSlot ? String(g.flags.heirSlot) : null;
  const family = [...g.family, me];

  const begin = async () => {
    setBusy(true);
    const r = await startHeir({ first, education, strength });
    setBusy(false);
    if (!r.ok) { setErr(r.message); sfx('bad'); return; }
    sfx('boot');
    onContinue();
  };

  return (
    <div className="fixed inset-0 overflow-auto" data-theme="graphite" data-accent="violet">
      <Wallpaper id="dunes" className="blur-lg" />
      <div className="absolute inset-0 bg-black/50" />
      <div className="relative mx-auto flex min-h-full max-w-[920px] flex-col items-center px-6 py-10 text-white">
        <Crown size={40} className="text-amber-300" />
        <div className="mt-2 text-[30px] font-semibold">{g.character.name} retired</div>
        <div className="mt-1 text-[14px] opacity-80">Generation {g.generation} of {MAX_GENERATIONS} · age {me.age} · {me.days} days · {me.title}</div>

        <div className="mt-6 grid w-full grid-cols-4 gap-3">
          {[['Net worth', money(me.netWorth)], ['Inheritance tax', money(est.tax)], ['Passed on', lastGen ? '—' : money(est.passedOn)], ['Achievements', String(me.achievements)]].map(([k, v]) => (
            <div key={k} className="rounded-2xl border border-white/15 bg-white/10 p-4 text-center backdrop-blur"><div className="text-[11px] uppercase tracking-wide opacity-70">{k}</div><div className="mt-1 text-[20px] font-semibold tnum">{v}</div></div>
          ))}
        </div>

        <div className="mt-6 w-full rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
          <div className="mb-2 text-[13px] font-semibold uppercase tracking-wide opacity-70">The {surname} family</div>
          <div className="flex flex-wrap gap-3">
            {family.map((m) => (
              <div key={m.gen} className="flex min-w-[200px] flex-1 items-center gap-3 rounded-xl bg-black/25 p-3">
                <Avatar name={m.name} size={36} />
                <div className="min-w-0 flex-1"><div className="truncate text-[13.5px] font-semibold">{m.name}</div><div className="text-[11.5px] opacity-70">Gen {m.gen} · {money(m.netWorth)}{m.companies.length ? ` · ${m.companies[0]}` : ''}</div></div>
              </div>
            ))}
          </div>
        </div>

        {lastGen ? (
          <div className="mt-8 text-center">
            <div className="text-[18px] font-semibold">Five generations. The story is complete.</div>
            <div className="mt-1 max-w-[560px] text-[13.5px] opacity-80">Every save in this family is kept on the login screen. Start a new life any time to found another.</div>
            <button className="btn btn-primary mt-5" onClick={onLogout}><LogOut size={14} /> Back to the login screen</button>
          </div>
        ) : heirSlot ? (
          <div className="mt-8 text-center">
            <div className="text-[16px] font-semibold">Your heir’s life has already begun.</div>
            <div className="mt-4 flex justify-center gap-2">
              <button className="btn" onClick={onLogout}><LogOut size={14} /> Log out</button>
              <button className="btn btn-primary" onClick={async () => { if (await load(heirSlot)) onContinue(); else setErr('The heir’s save could not be found.'); }}>Continue as the heir <ArrowRight size={14} /></button>
            </div>
            {err && <div className="mt-2 text-[12.5px] text-red-300">{err}</div>}
          </div>
        ) : (
          <div className="mt-8 w-full rounded-2xl border border-white/15 bg-black/30 p-5 backdrop-blur">
            <div className="text-[18px] font-semibold">Pass the torch</div>
            <div className="mt-1 text-[13px] opacity-80">Your heir starts at 22 with {money(est.passedOn)} from the estate{est.tuitionPaid ? ', tuition paid by the family,' : ''} and +{Math.round(LEGACY_BONUS_PER_GEN * g.generation * 100)}% pay and XP. They still have to earn every career stage and milestone themselves.</div>
            <div className="mt-4 grid grid-cols-[220px_1fr] items-center gap-3">
              <label htmlFor="heir-first" className="text-[13px] opacity-80">Heir’s first name</label>
              <div className="flex items-center gap-2"><input id="heir-first" aria-label="Heir's first name" className="input w-60 text-fg" value={first} onChange={(e) => setFirst(e.target.value)} placeholder="e.g. Morgan" /><span className="text-[14px]">{surname}</span></div>
            </div>
            <div className="mt-4 text-[13px] font-semibold">Education{est.tuitionPaid ? ' (tuition paid)' : ''}</div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(Object.keys(EDUCATION) as Education[]).map((k) => (
                <button key={k} onClick={() => setEducation(k)} className={`flex items-start gap-2 rounded-xl border p-3 text-left ${education === k ? 'border-amber-300 bg-white/15' : 'border-white/15 bg-white/5 hover:bg-white/10'}`}>
                  <div className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border ${education === k ? 'border-amber-300 bg-amber-300 text-black' : 'border-white/40'}`}>{education === k && <Check size={10} strokeWidth={3} />}</div>
                  <div><div className="text-[13px] font-semibold">{EDUCATION[k].name}</div><div className="text-[11.5px] opacity-70">{est.tuitionPaid || !EDUCATION[k].debt ? 'No student debt.' : `$${EDUCATION[k].debt.toLocaleString()} student loan.`}</div></div>
                </button>
              ))}
            </div>
            <div className="mt-4 text-[13px] font-semibold">Strength</div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(Object.keys(STRENGTHS) as Strength[]).map((k) => (
                <button key={k} onClick={() => setStrength(k)} className={`rounded-xl border p-2.5 text-left ${strength === k ? 'border-amber-300 bg-white/15' : 'border-white/15 bg-white/5 hover:bg-white/10'}`}>
                  <div className="text-[13px] font-semibold">{STRENGTHS[k].name}</div><div className="text-[11.5px] opacity-70">{STRENGTHS[k].desc}</div>
                </button>
              ))}
            </div>
            {err && <div className="mt-3 text-[12.5px] text-red-300">{err}</div>}
            <div className="mt-5 flex justify-between">
              <button className="btn" onClick={onLogout}><LogOut size={14} /> Later</button>
              <button className="btn btn-primary" disabled={busy} onClick={begin}>Begin {first.trim() || 'the heir'} {surname}’s life <ArrowRight size={14} /></button>
            </div>
          </div>
        )}
        <div className="mt-8 flex items-center gap-2 text-[12px] opacity-60"><LadderLogo size={16} /> Ladderbound · legacy</div>
      </div>
    </div>
  );
}
