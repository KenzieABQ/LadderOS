// Civic Portal: the city's government services. Safety nets live here.
import { useState } from 'react';
import { Landmark, Receipt, HandCoins, LifeBuoy, Bus, Briefcase, Gavel, IdCard, ChevronRight, CheckCircle2, XCircle, Footprints, Car, Info, Search } from 'lucide-react';
import { useGame } from '../../store/game';
import type { SiteProps } from '../types';
import type { GameState } from '../../engine/types';
import { A, NotFound, usd } from '../kit';
import { TAX_BRACKETS, SOCIAL_RATE, CAPITAL_GAINS_RATE, LATE_FILING_FINE, CIVIC, TRANSPORT, DIFFICULTY, EDUCATION } from '../../config/economy';
import { CERTS, STAGES, JOB_BY_ID } from '../../config/careers';
import { taxReturn, fileTaxes, pendingReturn, educationCredit, incomeTax } from '../../engine/tax';
import { allowanceStatus, claimAllowance, allowanceWeeksUsed, reliefStatus, applyRelief, permitStatus, applyPermit, governmentCharges, recentApplications } from '../../engine/civic';
import { setTransport } from '../../engine/living';
import { playerStage, currentStage } from '../../engine/jobs';
import { fmtDate } from '../../engine/calendar';
import { sfx } from '../../os/sound';
import { useOS } from '../../store/os';
import { canFound, foundCompany, REGISTRATION_FEE } from '../../engine/business';
import { PATH_NAMES } from '../../config/skills';
import type { CareerPath } from '../../engine/types';

const N = '#1e3a8a';
const GOLD = '#b45309';
type Msg = { ok: boolean; text: string } | null;
const Note = ({ m }: { m: Msg }) => (m ? <div className={`mt-3 border-l-4 px-3 py-2 text-[13px] font-semibold ${m.ok ? 'border-[#15803d] bg-[#f0fdf4] text-[#166534]' : 'border-[#b91c1c] bg-[#fef2f2] text-[#991b1b]'}`}>{m.text}</div> : null);

const SERVICES = [
  { to: '/tax', icon: Receipt, name: 'Income tax', desc: 'See this year’s tax and file your yearly return.' },
  { to: '/allowance', icon: HandCoins, name: 'Job-seeker allowance', desc: `$${CIVIC.allowanceWeekly} a week while you look for work.` },
  { to: '/relief', icon: LifeBuoy, name: 'Debt relief plan', desc: 'Consolidate overdraft, card and loan debt at 0%.' },
  { to: '/transit', icon: Bus, name: 'Transit & commuting', desc: 'Buy or cancel your transit pass.' },
  { to: '/permits', icon: Briefcase, name: 'Business permits & registry', desc: 'Look up companies, apply for a permit.' },
  { to: '/fines', icon: Gavel, name: 'Fines & charges', desc: 'Everything the city has charged you.' },
  { to: '/records', icon: IdCard, name: 'My records', desc: 'Your civic record, licences and filed returns.' },
];

export function CivicSite(p: SiteProps) {
  const { path, go } = p;
  const g = useGame((s) => s.game!);
  let page;
  if (path === '/') page = <Home g={g} go={go} />;
  else if (path === '/tax') page = <Tax g={g} go={go} />;
  else if (path === '/allowance') page = <Allowance g={g} go={go} />;
  else if (path === '/relief') page = <Relief g={g} go={go} />;
  else if (path === '/transit') page = <Transit g={g} go={go} />;
  else if (path === '/permits') page = <Permits g={g} />;
  else if (path === '/fines') page = <Fines g={g} go={go} />;
  else if (path === '/records') page = <Records g={g} />;
  else page = <NotFound go={go} home="/" brand="the Civic Portal" color={N} />;
  const svc = SERVICES.find((s) => s.to === path);
  return (
    <div className="min-h-full bg-[#f3f4f6] text-[#111827]" style={{ fontFamily: '"Source Sans Pro", "Segoe UI", system-ui, sans-serif' }}>
      <div className="bg-[#111827] px-5 py-1 text-[11px] text-white/70">An official service of the City of Port Halden</div>
      <header style={{ background: N }} className="text-white">
        <div className="mx-auto flex max-w-[1000px] items-center gap-3 px-5 py-4">
          <A to="/" go={go} className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#fbbf24]"><Landmark size={20} color="#fbbf24" /></span><span><span className="block text-[20px] font-bold leading-none">Civic Portal</span><span className="text-[11.5px] opacity-75">City of Port Halden</span></span></A>
          <div className="ml-auto text-[12.5px] opacity-80">Signed in as {g.character.name} · ID PH-{String(g.seed % 1000000).padStart(6, '0')}</div>
        </div>
      </header>
      {svc && <div className="border-b border-black/10 bg-white"><div className="mx-auto max-w-[1000px] px-5 py-2 text-[12.5px]"><A to="/" go={go} className="underline" style={{ color: N }}>Home</A> › {svc.name}</div></div>}
      <main className="mx-auto max-w-[1000px] px-5 py-6">{page}</main>
      <footer className="border-t border-black/10 bg-white px-5 py-5 text-center text-[11.5px] text-black/50">City of Port Halden · Civic Portal · We will never ask for your bank password. Report suspicious messages to your bank.</footer>
    </div>
  );
}

function Home({ g, go }: { g: GameState; go: (u: string) => void }) {
  const ret = pendingReturn(g);
  return (
    <>
      {ret && <div className="mb-4 flex items-center gap-3 border-l-4 bg-white px-4 py-3 text-[13.5px] shadow-sm" style={{ borderColor: GOLD }}><Info size={18} color={GOLD} /> Your tax return for Year {ret.year} is ready. File by {fmtDate(ret.deadline)} to avoid a ${LATE_FILING_FINE} fine. <A to="/tax" go={go} className="ml-auto font-bold underline" style={{ color: N }}>File now</A></div>}
      <h1 className="text-[26px] font-bold">What do you need to do today?</h1>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {SERVICES.map((s) => (
          <A key={s.to} to={s.to} go={go} className="flex items-center gap-4 border border-black/10 bg-white p-4 hover:border-[#1e3a8a] hover:shadow-sm">
            <s.icon size={26} color={N} />
            <div className="flex-1"><div className="text-[16px] font-bold underline-offset-2 hover:underline" style={{ color: N }}>{s.name}</div><div className="text-[13px] text-black/60">{s.desc}</div></div>
            <ChevronRight size={18} className="text-black/30" />
          </A>
        ))}
      </div>
    </>
  );
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return <div className={`flex justify-between border-b border-black/5 py-1.5 text-[14px] ${strong ? 'font-bold' : ''}`}><span>{k}</span><span>{v}</span></div>;
}

function Tax({ g, go }: { g: GameState; go: (u: string) => void }) {
  const act = useGame((s) => s.act);
  const [msg, setMsg] = useState<Msg>(null);
  const [claim, setClaim] = useState(false);
  const ret = pendingReturn(g);
  const now = taxReturn(g);
  const credit = ret ? educationCredit(g, ret.year) : 0;
  return (
    <>
      <h1 className="text-[26px] font-bold">Income tax</h1>
      <p className="mt-1 text-[14px] text-black/65">Employers take tax and {Math.round(SOCIAL_RATE * 100)}% social insurance from every payslip, based on what you would earn in a full year. Once a year (on 1 March) your return opens here: if too much was taken you get a refund; if too little, you pay the difference. Investment profits are taxed at {Math.round(CAPITAL_GAINS_RATE * 100)}%.</p>
      {ret ? (
        <div className="mt-5 border border-black/10 bg-white p-5">
          <div className="text-[18px] font-bold">Return for tax year {ret.year}</div>
          <div className="text-[13px] text-black/55">Deadline: {fmtDate(ret.deadline, true)}{ret.fined ? ' · late filing fine already charged' : ''}</div>
          <div className="mt-3">
            <Row k="Taxable income" v={usd(ret.income)} />
            <Row k="Investment gains" v={usd(ret.gains ?? 0)} />
            <Row k="Tax due" v={usd(ret.due)} />
            <Row k="Already withheld by employers" v={usd(ret.withheld)} />
            {claim && <Row k="Education credit" v={'−' + usd(credit)} />}
            <Row k={ret.balance - (claim ? credit : 0) >= 0 ? 'You owe' : 'Refund to you'} v={usd(Math.abs(ret.balance - (claim ? credit : 0)))} strong />
          </div>
          <label className={`mt-3 flex items-center gap-2 text-[13.5px] ${credit ? '' : 'opacity-50'}`}><input type="checkbox" disabled={!credit} checked={claim} onChange={(e) => setClaim(e.target.checked)} /> Claim the education credit (20% of course fees paid that year): {usd(credit)}</label>
          <button onClick={() => { const r = act((s) => fileTaxes(s, claim ? credit : 0)); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'good' : 'bad'); }} className="mt-4 px-5 py-2.5 text-[14px] font-bold text-white" style={{ background: N }}>Submit return</button>
          <Note m={msg} />
        </div>
      ) : (
        <div className="mt-5 border border-black/10 bg-white p-5">
          <div className="text-[18px] font-bold">This tax year so far</div>
          <div className="text-[13px] text-black/55">Nothing to file right now. Your next return opens at the start of the next tax year.</div>
          <div className="mt-3">
            <Row k="Income so far" v={usd(now.income)} />
            <Row k="Withheld so far" v={usd(now.withheld)} />
            <Row k="Tax on that income" v={usd(now.due)} />
            <Row k={now.balance >= 0 ? 'Estimated to pay' : 'Estimated refund'} v={usd(Math.abs(now.balance))} strong />
          </div>
          <Note m={msg} />
        </div>
      )}
      <div className="mt-5 grid grid-cols-2 gap-4">
        <div className="border border-black/10 bg-white p-5">
          <div className="mb-2 text-[15px] font-bold">Yearly tax bands</div>
          {TAX_BRACKETS.map(([upTo, rate], i) => <Row key={i} k={i === 0 ? `Up to $${upTo.toLocaleString()}` : upTo === Infinity ? `Over $${TAX_BRACKETS[i - 1][0].toLocaleString()}` : `$${(TAX_BRACKETS[i - 1][0] + 1).toLocaleString()} – $${upTo.toLocaleString()}`} v={`${Math.round(rate * 100)}%`} />)}
          <div className="mt-2 text-[12px] text-black/55">Example: $30,000 a year pays {usd(incomeTax(30000))} income tax.</div>
        </div>
        <div className="border border-black/10 bg-white p-5">
          <div className="mb-2 text-[15px] font-bold">Filed returns</div>
          {!g.taxYear.history.length && <div className="text-[13px] text-black/55">None yet.</div>}
          {g.taxYear.history.slice().reverse().map((h) => <Row key={h.year} k={`Year ${h.year} · filed ${fmtDate(h.filedDay)}`} v={h.refund >= 0 ? `refund ${usd(h.refund)}` : `paid ${usd(-h.refund)}`} />)}
          <div className="mt-2 text-[12px] text-black/55">Copies are in Files › Documents. <A to="/fines" go={go} className="underline">Fines</A></div>
        </div>
      </div>
    </>
  );
}

function Checklist({ items, okText }: { items: string[]; okText: string }) {
  return items.length ? <ul className="mt-2 space-y-1">{items.map((m) => <li key={m} className="flex items-start gap-2 text-[13.5px]"><XCircle size={16} className="mt-0.5 shrink-0 text-[#b91c1c]" /> {m}</li>)}</ul> : <div className="mt-2 flex items-center gap-2 text-[13.5px] font-semibold text-[#15803d]"><CheckCircle2 size={16} /> {okText}</div>;
}

function Allowance({ g, go }: { g: GameState; go: (u: string) => void }) {
  const act = useGame((s) => s.act);
  const [msg, setMsg] = useState<Msg>(null);
  const st = allowanceStatus(g);
  return (
    <>
      <h1 className="text-[26px] font-bold">Job-seeker allowance</h1>
      <p className="mt-1 text-[14px] text-black/65">${CIVIC.allowanceWeekly} a week to help with bills while you look for work. Claim once a week, for up to {CIVIC.allowanceMaxWeeks} weeks a year, as long as you keep applying for jobs (at least {CIVIC.allowanceMinApps} applications in the last 7 days).</p>
      <div className="mt-5 border border-black/10 bg-white p-5">
        <div className="text-[16px] font-bold">Can I claim this week?</div>
        <Checklist items={st.missing} okText="Yes. You meet every condition." />
        <div className="mt-3 text-[12.5px] text-black/55">Applications in the last 7 days: {recentApplications(g)} · weeks used this year: {allowanceWeeksUsed(g)} of {CIVIC.allowanceMaxWeeks}</div>
        <button disabled={!st.eligible} onClick={() => { const r = act((s) => claimAllowance(s)); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'coin' : 'bad'); }} className="mt-4 px-5 py-2.5 text-[14px] font-bold text-white disabled:opacity-40" style={{ background: N }}>Claim ${CIVIC.allowanceWeekly}</button>
        <Note m={msg} />
      </div>
      <p className="mt-4 text-[13px]">Looking for work? Try <A to="rungs.jobs" go={go} className="font-semibold underline" style={{ color: N }}>Rungs</A> for jobs or <A to="quickshift.work" go={go} className="font-semibold underline" style={{ color: N }}>QuickShift</A> for same-day gigs.</p>
    </>
  );
}

function Relief({ g, go }: { g: GameState; go: (u: string) => void }) {
  const act = useGame((s) => s.act);
  const [msg, setMsg] = useState<Msg>(null);
  const [sure, setSure] = useState(false);
  const st = reliefStatus(g);
  const plan = g.loans.find((l) => l.bank === 'gov' && l.kind === 'personal');
  return (
    <>
      <h1 className="text-[26px] font-bold">Debt relief plan</h1>
      <p className="mt-1 text-[14px] text-black/65">If debt is spiralling, the city can pay off your overdraft, credit cards and personal or car loans, and you repay the city instead: at 0% interest, over two years, with a small weekly payment taken with your bills. Your credit score drops by {CIVIC.reliefCreditHit} points, then recovers as you pay. One plan per year.</p>
      {plan ? (
        <div className="mt-5 border border-black/10 bg-white p-5">
          <div className="text-[16px] font-bold">Your plan</div>
          <Row k="Left to repay" v={usd(plan.balance)} />
          <Row k="Weekly payment" v={usd(plan.weeklyPayment)} />
          <Row k="Interest" v="0%" />
          <Row k="Started" v={fmtDate(plan.startDay, true)} />
          <div className="mt-2 text-[12.5px] text-black/55">You can pay it off early from any bank’s Loans page.</div>
        </div>
      ) : (
        <div className="mt-5 border border-black/10 bg-white p-5">
          <div className="text-[16px] font-bold">Your debt</div>
          <Row k="Overdraft" v={usd(st.debt.overdraft)} />
          <Row k="Credit cards" v={usd(st.debt.cards)} />
          <Row k="Personal and car loans" v={usd(st.debt.loans)} />
          <Row k="Total the plan would take over" v={usd(st.debt.total)} strong />
          <Row k="Your weekly payment would be" v={usd(st.weekly)} />
          <div className="mt-4 text-[15px] font-bold">Am I eligible?</div>
          <Checklist items={st.missing} okText="Yes. You can start a plan today." />
          {st.eligible && (!sure ? <button onClick={() => setSure(true)} className="mt-4 px-5 py-2.5 text-[14px] font-bold text-white" style={{ background: N }}>Apply for a plan</button> : (
            <div className="mt-4 border-l-4 bg-[#fffbeb] p-3 text-[13.5px]" style={{ borderColor: GOLD }}>Your credit score will drop by {CIVIC.reliefCreditHit} points and you can’t start another plan for a year. Continue?
              <div className="mt-2 flex gap-2"><button onClick={() => { const r = act((s) => applyRelief(s)); setMsg({ ok: r.ok, text: r.message }); setSure(false); sfx(r.ok ? 'good' : 'bad'); }} className="px-4 py-1.5 font-bold text-white" style={{ background: N }}>Yes, start the plan</button><button onClick={() => setSure(false)} className="px-4 py-1.5">Cancel</button></div>
            </div>
          ))}
          <Note m={msg} />
        </div>
      )}
      <p className="mt-4 text-[13px] text-black/65">Out of work too? The <A to="/allowance" go={go} className="font-semibold underline" style={{ color: N }}>job-seeker allowance</A> can help with weekly bills.</p>
    </>
  );
}

function Transit({ g, go }: { g: GameState; go: (u: string) => void }) {
  const act = useGame((s) => s.act);
  const [msg, setMsg] = useState<Msg>(null);
  const m = DIFFICULTY[g.difficulty].costMult;
  const opts = [
    { id: 'walk' as const, icon: Footprints, name: 'Walk and cycle', cost: 'Free', note: `Each work shift costs ${TRANSPORT.walk.energyPerShift} extra energy${g.items.some((i) => i.catalogId === 'eq_bike') ? ' (halved: you own a commuter bike)' : ''}.` },
    { id: 'bus' as const, icon: Bus, name: 'Transit pass', cost: `${usd(TRANSPORT.bus.weekly * m)} / week`, note: 'Unlimited buses and trams. No extra energy.' },
    { id: 'car' as const, icon: Car, name: 'Drive', cost: g.vehicle ? `${usd(g.vehicle.weeklyCost * m)} / week running costs` : 'Needs a vehicle', note: g.vehicle ? `Your ${g.vehicle.name}.` : 'Buy one at Wheelhouse Motors.' },
  ];
  return (
    <>
      <h1 className="text-[26px] font-bold">Transit and commuting</h1>
      <p className="mt-1 text-[14px] text-black/65">How you get to work changes your weekly costs and how tired shifts make you.</p>
      <div className="mt-5 space-y-2">
        {opts.map((o) => {
          const on = g.transport === o.id;
          return (
            <div key={o.id} className={`flex items-center gap-4 border bg-white p-4 ${on ? 'border-[#1e3a8a]' : 'border-black/10'}`}>
              <o.icon size={24} color={N} />
              <div className="flex-1"><div className="text-[15px] font-bold">{o.name} <span className="font-normal text-black/55">· {o.cost}</span></div><div className="text-[13px] text-black/60">{o.note}</div></div>
              {on ? <span className="flex items-center gap-1 text-[13px] font-bold text-[#15803d]"><CheckCircle2 size={15} /> Current</span>
                : o.id === 'car' && !g.vehicle ? <A to="wheelhouse.cars" go={go} className="text-[13px] font-bold underline" style={{ color: N }}>Wheelhouse Motors</A>
                : <button onClick={() => { const r = act((s) => setTransport(s, o.id)); setMsg({ ok: r.ok, text: r.message }); }} className="px-4 py-1.5 text-[13px] font-bold text-white" style={{ background: N }}>{o.id === 'bus' ? 'Buy pass' : 'Switch'}</button>}
            </div>
          );
        })}
      </div>
      <Note m={msg} />
    </>
  );
}

function Permits({ g }: { g: GameState }) {
  const act = useGame((s) => s.act);
  const [msg, setMsg] = useState<Msg>(null);
  const [q, setQ] = useState('');
  const st = permitStatus(g);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const found = words.length ? g.companies.filter((c) => words.every((w) => `${c.name} ${c.sector} ${c.city}`.toLowerCase().includes(w))).slice(0, 12) : g.companies.slice(0, 8);
  return (
    <>
      <h1 className="text-[26px] font-bold">Business permits and registry</h1>
      <div className="mt-4 border border-black/10 bg-white p-5">
        <div className="text-[16px] font-bold">Business permit</div>
        <p className="mt-1 text-[13.5px] text-black/65">Anyone who wants to found a company needs a permit. It costs ${CIVIC.permitFee} and needs a senior career (stage {CIVIC.permitStage}, {STAGES[CIVIC.permitStage - 1].name}) and no unfiled tax returns. Registering a company also needs $150,000 of earned net worth.</p>
        {st.has ? <div className="mt-3 flex items-center gap-2 text-[14px] font-semibold text-[#15803d]"><CheckCircle2 size={16} /> You hold a business permit.</div> : (
          <>
            <Checklist items={st.missing} okText="You can apply today." />
            <button disabled={!st.eligible} onClick={() => { const r = act((s) => applyPermit(s)); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'level' : 'bad'); }} className="mt-4 px-5 py-2.5 text-[14px] font-bold text-white disabled:opacity-40" style={{ background: N }}>Apply for ${CIVIC.permitFee}</button>
          </>
        )}
        <Note m={msg} />
      </div>
      <Register g={g} />
      <div className="mt-5 border border-black/10 bg-white p-5">
        <div className="text-[16px] font-bold">Company registry</div>
        <div className="mt-2 flex items-center gap-2 border border-black/15 px-3"><Search size={15} className="text-black/40" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, sector or district" className="flex-1 py-2 text-[14px] outline-none" /></div>
        <table className="mt-3 w-full text-[13px]">
          <thead className="text-left text-[11.5px] uppercase text-black/50"><tr><th className="py-1">Company</th><th>Sector</th><th>District</th><th>Founded</th><th>Staff</th></tr></thead>
          <tbody>{g.businesses.map((b) => <tr key={b.id} className="border-t border-black/5 bg-[#eff6ff]"><td className="py-1.5 font-semibold">{b.name} <span className="text-[11px] font-bold text-[#1e3a8a]">YOURS</span></td><td>{PATH_NAMES[b.path]}</td><td>Port Halden</td><td>{fmtDate(b.founded)}</td><td>{b.staff.length + 1}</td></tr>)}{found.map((c) => <tr key={c.id} className="border-t border-black/5"><td className="py-1.5 font-semibold">{c.name}{c.ticker ? <span className="ml-1 text-black/45">({c.ticker})</span> : null}</td><td>{c.sector}</td><td>{c.city}</td><td>{c.founded}</td><td>{c.employees.toLocaleString()}</td></tr>)}</tbody>
        </table>
        {!found.length && <div className="py-3 text-[13px] text-black/55">No registered company matches.</div>}
      </div>
    </>
  );
}

function Register({ g }: { g: GameState }) {
  const act = useGame((s) => s.act);
  const open = useOS((s) => s.open);
  const [name, setName] = useState('');
  const [path, setPath] = useState<CareerPath>(g.job ? JOB_BY_ID[g.job.titleId].path : 'tech');
  const [capital, setCapital] = useState('50000');
  const [msg, setMsg] = useState<Msg>(null);
  const chk = canFound(g);
  const another = g.businesses.length > 0;
  const allowed = another ? playerStage(g) >= 6 : chk.ok;
  const cap = Number(capital) || 0;
  return (
    <div className="mt-5 border border-black/10 bg-white p-5">
      <div className="text-[16px] font-bold">Register a company</div>
      <p className="mt-1 text-[13.5px] text-black/65">Registration costs ${REGISTRATION_FEE.toLocaleString()} plus at least $20,000 of starting capital, paid from your main account. Founding a company ends your current job and makes you a founder (career stage 6). {another ? 'Running two companies makes you an empire builder (stage 7).' : ''}</p>
      {!allowed && !another && <Checklist items={chk.missing} okText="" />}
      {!allowed && another && <Checklist items={['Reach stage 6 by growing your first company']} okText="" />}
      {allowed && (
        <div className="mt-3 grid grid-cols-[1.4fr_1fr_1fr_auto] items-end gap-3 text-[13.5px]">
          <label>Company name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Halden Works" className="mt-1 w-full border border-black/20 px-2 py-2 outline-none focus:border-black/50" /></label>
          <label>Field<select value={path} onChange={(e) => setPath(e.target.value as CareerPath)} className="mt-1 w-full border border-black/20 px-2 py-2">{(Object.keys(PATH_NAMES) as CareerPath[]).map((k) => <option key={k} value={k}>{PATH_NAMES[k]}</option>)}</select></label>
          <label>Starting capital ($)<input value={capital} onChange={(e) => setCapital(e.target.value.replace(/[^0-9]/g, ''))} className="mt-1 w-full border border-black/20 px-2 py-2 outline-none focus:border-black/50" /></label>
          <button onClick={() => { const r = act((s) => foundCompany(s, name, path, cap)); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'level' : 'bad'); if (r.ok) open('company'); }} className="px-5 py-2.5 font-bold text-white" style={{ background: N }}>Register for {usd(cap + REGISTRATION_FEE)}</button>
        </div>
      )}
      <Note m={msg} />
    </div>
  );
}

function Fines({ g, go }: { g: GameState; go: (u: string) => void }) {
  const list = governmentCharges(g);
  return (
    <>
      <h1 className="text-[26px] font-bold">Fines and charges</h1>
      <p className="mt-1 text-[14px] text-black/65">Charges are taken automatically from your main account. Missing the tax deadline costs ${LATE_FILING_FINE}.</p>
      <div className="mt-4 border border-black/10 bg-white">
        {!list.length && <div className="p-5 text-[13.5px] text-black/55">Your record is clean.</div>}
        {list.map((t) => <div key={t.id} className="flex justify-between border-b border-black/5 px-4 py-2 text-[13.5px]"><span><span className="mr-3 text-black/45">{fmtDate(t.day)}</span>{t.desc}</span><b>{usd(t.amount)}</b></div>)}
      </div>
      <p className="mt-3 text-[13px]">Think a charge is wrong? Bank charges can be disputed on your bank’s statement page. <A to="/" go={go} className="underline" style={{ color: N }}>Back to services</A></p>
    </>
  );
}

function Records({ g }: { g: GameState }) {
  const stage = Math.max(playerStage(g), currentStage(g));
  return (
    <>
      <h1 className="text-[26px] font-bold">My records</h1>
      <div className="mt-4 grid grid-cols-2 gap-4">
        <div className="border border-black/10 bg-white p-5">
          <div className="mb-2 text-[15px] font-bold">Personal record</div>
          <Row k="Name" v={g.character.name} />
          <Row k="Age" v={String(g.character.age)} />
          <Row k="Education" v={EDUCATION[g.character.education].name} />
          <Row k="Career stage" v={`${stage} · ${STAGES[stage - 1].name}`} />
          <Row k="Resident since" v={fmtDate(1, true)} />
        </div>
        <div className="border border-black/10 bg-white p-5">
          <div className="mb-2 text-[15px] font-bold">Licences and certificates</div>
          {!g.certificates.length && <div className="text-[13px] text-black/55">None on record.</div>}
          {g.certificates.map((c) => <Row key={c} k={CERTS[c]?.name ?? c} v={CERTS[c]?.issuer ?? ''} />)}
          {g.flags.permitBusiness && <Row k="Business permit" v="City of Port Halden" />}
          <div className="mb-2 mt-4 text-[15px] font-bold">Tax filings</div>
          {g.taxYear.history.length ? g.taxYear.history.map((h) => <Row key={h.year} k={`Year ${h.year}`} v={`filed ${fmtDate(h.filedDay)}`} />) : <div className="text-[13px] text-black/55">No returns filed yet.</div>}
        </div>
      </div>
    </>
  );
}
