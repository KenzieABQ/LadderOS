import { useMemo, useState } from 'react';
import { Building2, Users, SlidersHorizontal, Hammer, Wallet, Handshake, Play, TrendingUp, TrendingDown, Search, UserMinus, UserPlus, Globe } from 'lucide-react';
import { useGame } from '../../store/game';
import { useOS, type Win } from '../../store/os';
import type { Business, GameState } from '../../engine/types';
import { ok, fail } from '../../engine/types';
import { STAFF_ROLES, hire, fire, setBusiness, injectCapital, workOnCompany, withdrawDividend, acquisitionPrice, acquire } from '../../engine/business';
import { masteryOf, MASTERY_RANKS } from '../../engine/work';
import { PATH_NAMES, PATH_COLORS } from '../../config/skills';
import { ENERGY } from '../../config/economy';
import { fmtDate, money } from '../../engine/calendar';
import { Empty, Stat, Progress, Glyph } from '../../ui/common';
import { LineChart, Bars } from '../../ui/charts';
import { sfx } from '../../os/sound';
import { TASKS } from '../work/Work';

type Tab = 'overview' | 'staff' | 'strategy' | 'work' | 'money' | 'deals';

const ROLE_HELP: Record<string, string> = {
  Engineer: 'Raises product quality every week.',
  Designer: 'Raises product quality every week.',
  Salesperson: 'Brings in more customers.',
  'Support agent': 'Builds reputation, which keeps customers.',
  'Operations manager': 'Cuts overhead by 6% each (up to 25%).',
};

function useFlash() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const show = (r: { ok: boolean; message: string }) => { setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'good' : 'bad'); };
  const node = msg && <div className={`mb-3 rounded-lg px-3 py-2 text-[12.5px] ${msg.ok ? 'bg-success/15 text-success' : 'bg-danger/15 text-danger'}`}>{msg.text}</div>;
  return { show, node };
}

export function CompanyApp({ win }: { win: Win }) {
  const g = useGame((s) => s.game)!;
  const open = useOS((s) => s.open);
  const [bizId, setBizId] = useState<string>(g.businesses[0]?.id ?? '');
  const [tab, setTab] = useState<Tab>((['overview', 'staff', 'strategy', 'work', 'money', 'deals'] as Tab[]).includes(win.arg as Tab) ? (win.arg as Tab) : 'overview');
  const [working, setWorking] = useState<string | null>(null);
  const b = g.businesses.find((x) => x.id === bizId) ?? g.businesses[0];
  if (!b) {
    return <Empty icon={Building2} title="No company yet" text="Register a company on the Civic Portal once you reach stage 5 and hold a business permit." action={<button className="btn btn-primary" onClick={() => open('browser', 'civic.gov.ph/permits')}><Globe size={14} /> Open Civic Portal</button>} />;
  }
  if (working) return <WorkDay b={b} seed={working} onExit={() => setWorking(null)} />;
  const items: [Tab, string, typeof Building2][] = [
    ['overview', 'Overview', TrendingUp],
    ['staff', 'Staff', Users],
    ['strategy', 'Pricing & marketing', SlidersHorizontal],
    ['work', 'Founder’s day', Hammer],
    ['money', 'Money', Wallet],
    ['deals', 'Acquisitions', Handshake],
  ];
  return (
    <div className="flex h-full bg-base text-fg">
      <div className="flex w-[200px] shrink-0 flex-col gap-0.5 border-r border-line bg-surface/50 p-2">
        <label className="px-1 pb-1 text-[10.5px] font-semibold uppercase tracking-wide text-muted" htmlFor="biz-pick">Company</label>
        <select id="biz-pick" className="input mb-2 h-8 text-[12.5px]" value={b.id} onChange={(e) => setBizId(e.target.value)}>
          {g.businesses.map((x) => <option key={x.id} value={x.id}>{x.name}{x.acquired ? ' (acquired)' : ''}</option>)}
        </select>
        {items.map(([id, label, Icon]) => (
          <button key={id} onClick={() => setTab(id)} className={`side-item ${tab === id ? 'active' : ''}`}><Glyph icon={Icon} /> <span className="flex-1 text-left">{label}</span></button>
        ))}
        <div className="mt-auto rounded-lg bg-surface p-2.5 text-[11.5px] text-muted">
          <div className="font-semibold text-fg">{b.name}</div>
          <div>{PATH_NAMES[b.path]} · since {fmtDate(b.founded)}</div>
          <div className="mt-1">Cash <b className="text-fg tnum">{money(b.cash)}</b></div>
        </div>
      </div>
      <div className="min-w-0 flex-1 overflow-auto p-5">
        {tab === 'overview' && <Overview g={g} b={b} />}
        {tab === 'staff' && <Staff b={b} />}
        {tab === 'strategy' && <Strategy g={g} b={b} />}
        {tab === 'work' && <WorkTab g={g} b={b} onStart={() => setWorking(`${b.id}-${g.time.day}`)} />}
        {tab === 'money' && <Money g={g} b={b} />}
        {tab === 'deals' && <Deals g={g} />}
      </div>
    </div>
  );
}

function weeklyCosts(g: GameState, b: Business) {
  const salaries = b.staff.reduce((t, x) => t + x.salary, 0);
  const draw = Number(g.flags.founderDraw ?? 0) / Math.max(1, g.businesses.length);
  return { salaries, draw, marketing: b.marketing };
}

function Overview({ g, b }: { g: GameState; b: Business }) {
  const last = b.revenueHistory.at(-1) ?? 0;
  const lastP = b.profitHistory.at(-1) ?? 0;
  const c = weeklyCosts(g, b);
  const runway = lastP < 0 ? Math.floor(b.cash / -lastP) : null;
  const weeks = b.revenueHistory.length;
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <div><div className="text-[19px] font-semibold">{b.name}</div><div className="text-[12.5px] text-muted">{PATH_NAMES[b.path]} business · {b.staff.length} staff · {b.customers.toLocaleString()} customers last week</div></div>
        <div className="text-right text-[12px] text-muted">Valuation<div className="text-[20px] font-semibold text-fg tnum">{money(b.valuation)}</div></div>
      </div>
      <div className="mt-4 grid grid-cols-4 gap-3">
        <Stat label="Company cash" value={money(b.cash)} sub={runway !== null ? `About ${runway} weeks of runway` : 'Not burning cash'} tone={runway !== null && runway < 6 ? 'bad' : undefined} />
        <Stat label="Revenue last week" value={money(last)} sub={weeks ? `${weeks} weeks of history` : 'First week closes on payday'} />
        <Stat label="Profit last week" value={money(lastP)} tone={lastP >= 0 ? 'good' : 'bad'} sub={`After salaries, marketing, overhead and your ${money(c.draw)} draw`} />
        <Stat label="Weekly fixed costs" value={money(c.salaries + c.marketing + c.draw)} sub={`Salaries ${money(c.salaries)} · marketing ${money(c.marketing)}`} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="card p-3">
          <div className="mb-1 flex justify-between text-[12.5px]"><span className="font-medium">Product quality</span><span className="tnum">{Math.round(b.quality * 100)}%</span></div>
          <Progress value={b.quality} color="#3d5afe" />
          <div className="mt-1.5 text-[11.5px] text-muted">Engineers, designers and your own work days raise it. It slips a little every week.</div>
        </div>
        <div className="card p-3">
          <div className="mb-1 flex justify-between text-[12.5px]"><span className="font-medium">Reputation</span><span className="tnum">{Math.round(b.reputation * 100)}%</span></div>
          <Progress value={b.reputation} color="#2fb873" />
          <div className="mt-1.5 text-[11.5px] text-muted">Support agents and good quality raise it. It drives how many customers stay.</div>
        </div>
      </div>
      <div className="card mt-4 p-4">
        <div className="mb-2 text-[13px] font-semibold">Weekly revenue</div>
        {weeks >= 2 ? <LineChart data={b.revenueHistory} labels={b.revenueHistory.map((_, i) => `Week ${i + 1}`)} height={150} format={(v) => money(v)} /> : <div className="py-8 text-center text-[12.5px] text-muted">The chart starts after two paydays. Results close every 7 days, on payday.</div>}
      </div>
      {weeks >= 1 && (
        <div className="card mt-4 p-4">
          <div className="mb-2 text-[13px] font-semibold">Profit, last {Math.min(12, weeks)} weeks</div>
          <Bars items={b.profitHistory.slice(-12).map((p, i, arr) => ({ label: `W${weeks - arr.length + i + 1}`, value: p, color: p >= 0 ? '#2fb873' : '#ef4f5f' }))} height={110} />
        </div>
      )}
    </div>
  );
}

function Staff({ b }: { b: Business }) {
  const act = useGame((s) => s.act);
  const f = useFlash();
  const counts = STAFF_ROLES.map((r) => b.staff.filter((x) => x.role === r.role).length);
  return (
    <div>
      <div className="text-[17px] font-semibold">Staff</div>
      <div className="mb-3 text-[12.5px] text-muted">Salaries come out of company cash every week. Letting someone go costs two weeks of their salary.</div>
      {f.node}
      <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
        {STAFF_ROLES.map((r, i) => (
          <div key={r.role} className="flex items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2.5">
            <div className="flex-1">
              <div className="text-[13.5px] font-medium">{r.role} <span className="text-muted">× {counts[i]}</span></div>
              <div className="text-[11.5px] text-muted">{ROLE_HELP[r.role]} {money(r.salary)}/week.</div>
            </div>
            <button className="btn btn-sm" aria-label={`Hire ${r.role}`} onClick={() => f.show(act((s) => hire(s, b.id, r.role)))}><UserPlus size={13} /> Hire</button>
          </div>
        ))}
      </div>
      <div className="mt-5 text-[13px] font-semibold">Team ({b.staff.length})</div>
      {b.staff.length === 0 ? <div className="mt-2 rounded-lg border border-dashed border-line p-4 text-center text-[12.5px] text-muted">Nobody yet. Most founders start with one engineer or designer and one salesperson.</div> : (
        <table className="mt-2 w-full text-[12.5px]">
          <thead className="text-left text-[11px] uppercase tracking-wide text-muted"><tr><th className="py-1">Role</th><th>Skill</th><th className="text-right">Salary</th><th /></tr></thead>
          <tbody>
            {b.staff.map((st, i) => (
              <tr key={i} className="border-t border-line">
                <td className="py-1.5">{st.role}</td>
                <td><div className="flex items-center gap-2"><div className="w-24"><Progress value={st.skill} /></div><span className="tnum text-muted">{Math.round(st.skill * 100)}</span></div></td>
                <td className="text-right tnum">{money(st.salary)}</td>
                <td className="text-right"><button className="btn btn-sm btn-ghost" aria-label={`Let go ${st.role} ${i + 1}`} onClick={() => f.show(act((s) => fire(s, b.id, i)))}><UserMinus size={13} /> Let go</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function Strategy({ g, b }: { g: GameState; b: Business }) {
  const act = useGame((s) => s.act);
  const f = useFlash();
  const [price, setPrice] = useState(b.price);
  const [mkt, setMkt] = useState(String(b.marketing));
  const boom = g.boom[b.path];
  const demandAt = (p: number) => Math.pow(1 / p, 1.3);
  return (
    <div className="max-w-[640px]">
      <div className="text-[17px] font-semibold">Pricing and marketing</div>
      <div className="mb-3 text-[12.5px] text-muted">Changes apply from the next weekly close. Higher prices earn more per customer but fewer people buy.</div>
      {f.node}
      <div className="card p-4">
        <label className="flex justify-between text-[13px] font-medium" htmlFor="price-r"><span>Price level</span><span className="tnum">{Math.round(price * 100)}% of market</span></label>
        <input id="price-r" aria-label="Price level" type="range" min={0.6} max={1.8} step={0.05} value={price} onChange={(e) => setPrice(Number(e.target.value))} className="mt-2 w-full" />
        <div className="mt-1 text-[11.5px] text-muted">Estimated demand at this price: <b className="text-fg">{Math.round(demandAt(price) * 100)}%</b> of the demand at market price. Revenue per customer: <b className="text-fg">{Math.round(price * 100)}%</b>.</div>
      </div>
      <div className="card mt-3 p-4">
        <label className="text-[13px] font-medium" htmlFor="mkt-i">Weekly marketing budget</label>
        <div className="mt-2 flex items-center gap-2"><span className="text-muted">$</span><input id="mkt-i" aria-label="Weekly marketing budget" className="input w-40" inputMode="numeric" value={mkt} onChange={(e) => setMkt(e.target.value.replace(/[^0-9]/g, ''))} /></div>
        <div className="mt-1 text-[11.5px] text-muted">Returns shrink as you spend more: doubling the budget brings about 40% more reach, not double.</div>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button className="btn btn-primary" onClick={() => f.show(act((s) => setBusiness(s, b.id, { price, marketing: Number(mkt || 0) })))}>Save changes</button>
        <span className="text-[12px] text-muted">Market this season for {PATH_NAMES[b.path]}: <b className={boom >= 1 ? 'text-success' : 'text-danger'}>{boom >= 1 ? 'strong' : 'weak'} ({Math.round(boom * 100)}%)</b></span>
      </div>
    </div>
  );
}

function WorkTab({ g, b, onStart }: { g: GameState; b: Business; onStart: () => void }) {
  const task = TASKS[b.path];
  const used = g.flags.lastShiftDay === g.time.day;
  const rank = masteryOf(g, b.path).rank;
  return (
    <div className="max-w-[640px]">
      <div className="text-[17px] font-semibold">Founder’s day</div>
      <div className="mb-3 text-[12.5px] text-muted">Put in a full day on the product yourself. It raises quality and reputation and trains your management skill. One per day; it costs {ENERGY.shift} energy and 8 hours.</div>
      <div className="card flex items-center gap-4 p-4">
        <div className="grid h-12 w-12 place-items-center rounded-xl text-white" style={{ background: PATH_COLORS[b.path] }}><Hammer size={22} /></div>
        <div className="flex-1"><div className="text-[14px] font-semibold">{task.name}</div><div className="text-[12px] text-muted">{task.desc} Difficulty: {MASTERY_RANKS[rank]}.</div></div>
        <button className="btn btn-primary" disabled={used || g.energy < ENERGY.shift} onClick={onStart}><Play size={14} /> Start the day</button>
      </div>
      {used && <div className="mt-2 text-[12px] text-muted">You already worked a full day today. Sleep, then come back.</div>}
      {!used && g.energy < ENERGY.shift && <div className="mt-2 text-[12px] text-danger">You need {ENERGY.shift} energy (you have {g.energy}). Sleep to refill.</div>}
    </div>
  );
}

function WorkDay({ b, seed, onExit }: { b: Business; seed: string; onExit: () => void }) {
  const g = useGame((s) => s.game)!;
  const act = useGame((s) => s.act);
  const task = TASKS[b.path];
  const rank = masteryOf(g, b.path).rank;
  const [stage, setStage] = useState<'play' | 'result'>('play');
  const [res, setRes] = useState<{ ok: boolean; text: string; score: number } | null>(null);
  if (stage === 'play') {
    const C = task.C;
    return <div className="h-full bg-base text-fg"><C rank={rank} seed={seed} onDone={(score) => { const r = act((s) => workOnCompany(s, b.id, score)); setRes({ ok: r.ok, text: r.message, score }); setStage('result'); sfx(r.ok ? 'good' : 'bad'); }} /></div>;
  }
  return (
    <div className="flex h-full items-center justify-center bg-base p-6 text-fg">
      <div className="card w-[420px] p-6 text-center">
        <div className="text-[44px] font-bold tnum" style={{ color: (res?.score ?? 0) >= 0.7 ? '#2fb873' : (res?.score ?? 0) >= 0.5 ? '#f0a33a' : '#ef4f5f' }}>{Math.round((res?.score ?? 0) * 100)}</div>
        <div className={`mt-2 text-[13px] ${res?.ok ? 'text-muted' : 'text-danger'}`}>{res?.text}</div>
        <button className="btn btn-primary mt-5" onClick={onExit}>Back to {b.name}</button>
      </div>
    </div>
  );
}

function Money({ g, b }: { g: GameState; b: Business }) {
  const act = useGame((s) => s.act);
  const f = useFlash();
  const [inj, setInj] = useState('');
  const [div, setDiv] = useState('');
  const [draw, setDraw] = useState(String(g.flags.founderDraw ?? 0));
  const num = (v: string) => Number(v.replace(/[^0-9]/g, '') || 0);
  return (
    <div className="max-w-[680px]">
      <div className="text-[17px] font-semibold">Money</div>
      <div className="mb-3 text-[12.5px] text-muted">Your personal account and the company’s cash are separate. Move money between them here.</div>
      {f.node}
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Your main account" value={money(g.accounts.find((a) => a.id === g.primaryAccount)?.balance ?? 0)} />
        <Stat label={`${b.name} cash`} value={money(b.cash)} />
      </div>
      <div className="card mt-3 p-4">
        <div className="text-[13.5px] font-semibold">Founder salary</div>
        <div className="text-[12px] text-muted">Paid weekly from your companies (split evenly), with normal income tax withheld. It counts as a company cost.</div>
        <div className="mt-2 flex items-center gap-2"><span className="text-muted">$</span><input aria-label="Founder salary per week" className="input w-36" inputMode="numeric" value={draw} onChange={(e) => setDraw(e.target.value.replace(/[^0-9]/g, ''))} /><span className="text-[12px] text-muted">per week</span>
          <button className="btn btn-sm" onClick={() => f.show(act((s) => { const v = Math.min(50000, num(draw)); s.flags.founderDraw = v; return ok(`Founder salary set to $${v.toLocaleString()} a week.`); }))}>Set salary</button></div>
      </div>
      <div className="card mt-3 p-4">
        <div className="text-[13.5px] font-semibold">Put money in</div>
        <div className="text-[12px] text-muted">Move personal savings into the company to cover a shortfall or fund hiring.</div>
        <div className="mt-2 flex items-center gap-2"><span className="text-muted">$</span><input aria-label="Capital amount" className="input w-36" inputMode="numeric" value={inj} onChange={(e) => setInj(e.target.value.replace(/[^0-9]/g, ''))} />
          <button className="btn btn-sm" onClick={() => { const v = num(inj); f.show(v > 0 ? act((s) => injectCapital(s, b.id, v)) : fail('Enter an amount.')); setInj(''); }}>Inject capital</button></div>
      </div>
      <div className="card mt-3 p-4">
        <div className="text-[13.5px] font-semibold">Take a dividend</div>
        <div className="text-[12px] text-muted">Pay yourself from company cash. 20% dividend tax is withheld. Leaving cash in the company raises its valuation.</div>
        <div className="mt-2 flex items-center gap-2"><span className="text-muted">$</span><input aria-label="Dividend amount" className="input w-36" inputMode="numeric" value={div} onChange={(e) => setDiv(e.target.value.replace(/[^0-9]/g, ''))} />
          <button className="btn btn-sm" onClick={() => { const v = num(div); f.show(act((s) => withdrawDividend(s, b.id, v))); setDiv(''); }}>Pay dividend</button></div>
      </div>
    </div>
  );
}

function Deals({ g }: { g: GameState }) {
  const act = useGame((s) => s.act);
  const f = useFlash();
  const [q, setQ] = useState('');
  const [size, setSize] = useState<'small' | 'mid' | 'large'>('small');
  const owned = new Set(g.businesses.map((x) => x.name));
  const list = useMemo(() => g.companies.filter((c) => c.size === size && (!q || c.name.toLowerCase().includes(q.toLowerCase()) || c.sector.toLowerCase().includes(q.toLowerCase()))).map((c) => ({ c, price: acquisitionPrice(g, c.id) })).sort((a, z) => a.price - z.price), [g, q, size]);
  const lead = g.businesses[0];
  const cash = g.accounts.find((a) => a.id === g.primaryAccount)?.balance ?? 0;
  return (
    <div>
      <div className="text-[17px] font-semibold">Acquisitions</div>
      <div className="mb-3 text-[12.5px] text-muted">Buy an existing company. The price comes first from {lead.name}’s cash, then from your main account. Owning two companies reaches stage 7.</div>
      {f.node}
      <div className="mb-3 flex items-center gap-2">
        <div className="relative flex-1"><Search size={14} className="absolute left-2.5 top-2.5 text-muted" /><input aria-label="Search companies" className="input w-full" style={{ paddingLeft: 30 }} placeholder="Search by name or sector" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {(['small', 'mid', 'large'] as const).map((s) => <button key={s} className={`btn btn-sm ${size === s ? 'btn-primary' : ''}`} onClick={() => setSize(s)}>{s === 'mid' ? 'Mid-size' : s[0].toUpperCase() + s.slice(1)}</button>)}
      </div>
      <div className="text-[12px] text-muted">Buying power: {money(lead.cash + cash)}</div>
      <div className="mt-2 space-y-1.5">
        {list.length === 0 && <div className="rounded-lg border border-dashed border-line p-4 text-center text-[12.5px] text-muted">No companies match.</div>}
        {list.map(({ c, price }) => {
          const mine = owned.has(c.name);
          const afford = lead.cash + cash >= price;
          return (
            <div key={c.id} className="flex items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2">
              <div className="grid h-8 w-8 place-items-center rounded-lg text-[12px] font-bold text-white" style={{ background: c.color }}>{c.name[0]}</div>
              <div className="flex-1"><div className="text-[13.5px] font-medium">{c.name}</div><div className="text-[11.5px] text-muted">{c.sector} · {c.city} · {c.employees.toLocaleString()} staff · reputation {Math.round(c.reputation * 100)}</div></div>
              <div className="w-28 text-right text-[13px] font-semibold tnum">{money(price)}</div>
              {mine ? <span className="w-[86px] text-right text-[12px] text-success">Yours</span> : <button className="btn btn-sm w-[86px]" disabled={!afford} title={afford ? undefined : 'Not enough between company cash and your account'} onClick={() => f.show(act((s) => acquire(s, c.id)))}>{afford ? 'Acquire' : <span className="flex items-center gap-1"><TrendingDown size={12} /> Short</span>}</button>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
