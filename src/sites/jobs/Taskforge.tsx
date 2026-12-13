import { useState } from 'react';
import { Hammer, Clock, Zap, CheckCircle2, AlertCircle, Star } from 'lucide-react';
import { useGame } from '../../store/game';
import type { SiteProps } from '../types';
import type { GameState, Contract, SkillId } from '../../engine/types';
import { A, NotFound } from '../kit';
import { SKILLS } from '../../config/skills';
import { ENERGY, TIME } from '../../config/economy';
import { takeContract, workContract } from '../../engine/work';
import { company } from '../../engine/jobs';
import { fmtDate } from '../../engine/calendar';
import { sfx } from '../../os/sound';

const LIME = '#a3e635';
const INK = '#0f172a';

export function TaskforgeSite(p: SiteProps) {
  const { path, go } = p;
  const g = useGame((s) => s.game!);
  const parts = path.split('/').filter(Boolean);
  let page;
  if (path === '/') page = <Market g={g} go={go} />;
  else if (path === '/my') page = <Mine g={g} go={go} />;
  else if (parts[0] === 'contract' && parts[1]) page = <Detail g={g} id={parts[1]} go={go} />;
  else if (path === '/how') page = <How />;
  else page = <NotFound go={go} home="/" brand="Taskforge" color={INK} />;
  const active = g.contracts.filter((c) => c.status === 'active').length;
  return (
    <div className="min-h-full bg-[#f1f5f9] text-[#0f172a]">
      <header className="flex items-center gap-6 px-8 py-3.5" style={{ background: INK }}>
        <A to="/" go={go} className="flex items-center gap-2 text-[19px] font-bold tracking-tight text-white"><span className="flex h-7 w-7 items-center justify-center rounded-md" style={{ background: LIME, color: INK }}><Hammer size={16} /></span> taskforge</A>
        <nav className="flex gap-5 text-[13.5px] text-white/75">
          <A to="/" go={go} className={path === '/' ? 'text-white' : 'hover:text-white'}>Find work</A>
          <A to="/my" go={go} className={path === '/my' ? 'text-white' : 'hover:text-white'}>My contracts {active > 0 && <span className="ml-1 rounded px-1.5 text-[11px] font-bold" style={{ background: LIME, color: INK }}>{active}</span>}</A>
          <A to="/how" go={go} className={path === '/how' ? 'text-white' : 'hover:text-white'}>How it works</A>
        </nav>
        <div className="ml-auto flex items-center gap-1.5 text-[12.5px] text-white/70"><Star size={13} className="fill-[#a3e635] text-[#a3e635]" /> Freelancer rating {(3 + g.character.reputation * 2).toFixed(1)}</div>
      </header>
      {page}
      <footer className="px-8 py-8 text-[12px] text-black/45">Taskforge · freelance work for skilled people · Contracts are paid on delivery · <A to="/how" go={go} className="underline">Fees: none for freelancers</A></footer>
    </div>
  );
}

function ContractRow({ g, c, go }: { g: GameState; c: Contract; go: (u: string) => void }) {
  const lvl = g.skills[c.skill].level;
  const ok = lvl >= c.req;
  const client = g.companies.find((x) => x.id === c.client);
  return (
    <A to={'/contract/' + c.id} go={go} className="grid grid-cols-[1fr_140px_120px_110px] items-center gap-3 rounded-lg border border-black/10 bg-white px-4 py-3 hover:border-black/30">
      <div className="min-w-0"><div className="truncate font-semibold">{c.title}</div><div className="truncate text-[12px] text-black/55">{client?.name ?? 'Private client'} · {c.sessions} sessions · due {fmtDate(c.deadlineDay)}</div></div>
      <div className="text-[12.5px]"><span className={ok ? 'text-[#15803d]' : 'text-[#b91c1c]'}>{SKILLS[c.skill].name} {c.req}+</span><div className="text-[11px] text-black/45">you: {lvl}</div></div>
      <div className="text-[15px] font-bold">${c.pay.toLocaleString()}</div>
      <div className="text-right text-[12px] font-semibold">{c.status === 'open' ? (ok ? <span className="rounded bg-[#ecfccb] px-2 py-1 text-[#3f6212]">Available</span> : <span className="text-black/45">Skill too low</span>) : c.status}</div>
    </A>
  );
}

function Market({ g, go }: { g: GameState; go: (u: string) => void }) {
  const [skill, setSkill] = useState<SkillId | ''>('');
  const [onlyOk, setOnlyOk] = useState(false);
  const open = g.contracts.filter((c) => c.status === 'open' && c.deadlineDay > g.time.day && (!skill || c.skill === skill) && (!onlyOk || g.skills[c.skill].level >= c.req)).sort((a, b) => a.req - b.req);
  const skills = Array.from(new Set(g.contracts.map((c) => c.skill)));
  return (
    <div className="mx-auto max-w-[980px] px-6 py-6">
      <div className="rounded-xl p-6 text-white" style={{ background: `linear-gradient(120deg, ${INK}, #1e3a5f)` }}>
        <div className="text-[26px] font-bold">Get paid for what you’re good at.</div>
        <div className="mt-1 text-[14px] text-white/70">Short contracts from Port Halden businesses. Work sessions in your own time; get paid on delivery.</div>
      </div>
      <div className="mt-5 flex items-center gap-3 text-[13px]">
        <select className="h-9 rounded-lg border border-black/15 bg-white px-2" value={skill} onChange={(e) => setSkill(e.target.value as SkillId | '')} aria-label="Skill"><option value="">All skills</option>{skills.map((k) => <option key={k} value={k}>{SKILLS[k].name}</option>)}</select>
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={onlyOk} onChange={(e) => setOnlyOk(e.target.checked)} /> Only contracts I qualify for</label>
        <span className="ml-auto text-black/50">New contracts every few days</span>
      </div>
      <div className="mt-3 space-y-2">
        {open.map((c) => <ContractRow key={c.id} g={g} c={c} go={go} />)}
        {!open.length && <div className="rounded-lg border border-dashed border-black/20 bg-white p-8 text-center text-[13.5px] text-black/55">No matching contracts right now.</div>}
      </div>
    </div>
  );
}

function Detail({ g, id, go }: { g: GameState; id: string; go: (u: string) => void }) {
  const act = useGame((s) => s.act);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const c = g.contracts.find((x) => x.id === id);
  if (!c) return <div className="mx-auto max-w-[760px] px-6 py-10 text-center"><div className="text-[17px] font-semibold">This contract was taken by someone else.</div><A to="/" go={go} className="mt-2 inline-block underline">Find other work</A></div>;
  const client = g.companies.find((x) => x.id === c.client);
  const run = (fn: typeof takeContract) => { const r = act((s) => fn(s, c.id)); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'good' : 'bad'); };
  return (
    <div className="mx-auto max-w-[760px] px-6 py-6">
      <A to={c.status === 'open' ? '/' : '/my'} go={go} className="text-[13px] text-black/55 hover:underline">‹ Back</A>
      <div className="mt-2 rounded-xl border border-black/10 bg-white p-6">
        <div className="text-[22px] font-bold">{c.title}</div>
        <div className="text-[13.5px] text-black/60">{client ? `${client.name} · ${client.sector}` : 'Private client'}</div>
        <div className="mt-4 grid grid-cols-4 gap-3 text-[13px]">
          {[['Pay', `$${c.pay.toLocaleString()}`], ['Needs', `${SKILLS[c.skill].name} ${c.req}+`], ['Work', `${c.sessions} sessions`], ['Deadline', fmtDate(c.deadlineDay)]].map(([l, v]) => <div key={l} className="rounded-lg bg-black/[0.04] p-3"><div className="text-[11px] uppercase text-black/50">{l}</div><div className="font-bold">{v}</div></div>)}
        </div>
        <div className="mt-4 text-[13px] leading-relaxed text-black/70">Each session takes about {Math.round(TIME.durations.contract / 60 * 10) / 10} hours and {ENERGY.contract} energy, and builds your {SKILLS[c.skill].name}. Deliver all sessions before the deadline to get paid. Missed deadlines hurt your rating.</div>
        {c.status === 'active' && <div className="mt-4"><div className="mb-1 text-[12.5px] font-semibold">Progress {c.done}/{c.sessions}</div><div className="h-2 overflow-hidden rounded-full bg-black/10"><div className="h-full rounded-full" style={{ width: `${(c.done / c.sessions) * 100}%`, background: '#65a30d' }} /></div></div>}
        {msg && <div className={`mt-4 rounded-lg px-3 py-2 text-[13px] ${msg.ok ? 'bg-[#ecfccb] text-[#3f6212]' : 'bg-[#fee2e2] text-[#991b1b]'}`}>{msg.text}</div>}
        <div className="mt-5 flex gap-2">
          {c.status === 'open' && <button className="rounded-lg px-5 py-2 text-[13.5px] font-bold" style={{ background: LIME, color: INK }} onClick={() => run(takeContract)}>Accept contract</button>}
          {c.status === 'active' && <button className="rounded-lg px-5 py-2 text-[13.5px] font-bold text-white" style={{ background: INK }} onClick={() => run(workContract)}>Work a session</button>}
          {c.status === 'done' && <span className="flex items-center gap-1.5 font-semibold text-[#15803d]"><CheckCircle2 size={16} /> Delivered and paid</span>}
          {c.status === 'failed' && <span className="flex items-center gap-1.5 font-semibold text-[#b91c1c]"><AlertCircle size={16} /> Deadline missed</span>}
        </div>
      </div>
    </div>
  );
}

function Mine({ g, go }: { g: GameState; go: (u: string) => void }) {
  const act = useGame((s) => s.act);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const mine = g.contracts.filter((c) => c.status !== 'open');
  return (
    <div className="mx-auto max-w-[980px] px-6 py-6">
      <h1 className="text-[22px] font-bold">My contracts</h1>
      <div className="mt-1 text-[13px] text-black/55">You can run two contracts at a time.</div>
      {msg && <div className={`mt-3 rounded-lg px-3 py-2 text-[13px] ${msg.ok ? 'bg-[#ecfccb] text-[#3f6212]' : 'bg-[#fee2e2] text-[#991b1b]'}`}>{msg.text}</div>}
      <div className="mt-3 space-y-2">
        {mine.map((c) => (
          <div key={c.id} className="flex items-center gap-4 rounded-lg border border-black/10 bg-white px-4 py-3">
            <div className="min-w-0 flex-1"><A to={'/contract/' + c.id} go={go} className="font-semibold hover:underline">{c.title}</A><div className="text-[12px] text-black/55">{company(g, c.client)?.name} · {c.done}/{c.sessions} sessions · due {fmtDate(c.deadlineDay)}</div></div>
            <div className="text-[14px] font-bold">${c.pay.toLocaleString()}</div>
            {c.status === 'active' ? <button className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-[12.5px] font-bold text-white" style={{ background: INK }} onClick={() => { const r = act((s) => workContract(s, c.id)); setMsg({ ok: r.ok, text: r.message }); }}><Clock size={13} /> Work session <Zap size={12} />{ENERGY.contract}</button> : <span className={`text-[12.5px] font-semibold ${c.status === 'done' ? 'text-[#15803d]' : 'text-[#b91c1c]'}`}>{c.status === 'done' ? 'Paid' : 'Missed'}</span>}
          </div>
        ))}
        {!mine.length && <div className="rounded-lg border border-dashed border-black/20 bg-white p-8 text-center text-[13.5px] text-black/55">No contracts yet. <A to="/" go={go} className="underline">Find work</A></div>}
      </div>
    </div>
  );
}

function How() {
  return (
    <div className="mx-auto max-w-[760px] space-y-3 px-6 py-6 text-[14px] leading-relaxed">
      <h1 className="text-[22px] font-bold">How Taskforge works</h1>
      <p>Clients post short pieces of skilled work. Each contract lists the skill level it needs, the number of work sessions, the pay and the deadline.</p>
      <p>Accept a contract, then work sessions whenever you have time and energy. When the last session is done, the client pays the full amount into your bank account.</p>
      <p>Miss a deadline and the contract fails: no pay, and your freelancer rating (your reputation) drops.</p>
      <p>Freelance income is not taxed at source. Set some aside for your yearly tax return.</p>
    </div>
  );
}
