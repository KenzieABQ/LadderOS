// Smaller living-cost sites: Wheelhouse Motors (vehicles), Shieldwise (insurance), Basketful (groceries).
import { useMemo, useState } from 'react';
import { Car, Gauge, Fuel, Check, Shield, ShieldCheck, HeartPulse, Home as HomeIcon, FileText, ShoppingBasket, Leaf, Salad, Soup, Apple, Bus, Footprints, CircleHelp } from '../iconsets/pi';
import { useGame } from '../../store/game';
import type { SiteProps } from '../types';
import type { GameState } from '../../engine/types';
import { A, NotFound, usd } from '../kit';
import { VEHICLES } from '../../config/catalog';
import { INSURANCE, EMERGENCIES, FOOD_PLANS, TRANSPORT, DIFFICULTY } from '../../config/economy';
import { buyVehicle } from '../../engine/shop';
import { vehicleSale, setTransport, setInsurance, setFoodPlan } from '../../engine/living';
import { primary } from '../../engine/bank';
import { seeded } from '../../engine/rng';
import { fmtDate } from '../../engine/calendar';
import { sfx } from '../../os/sound';
import { Logos } from '../logos';
import { photo } from '../../assets/photos';

type Msg = { ok: boolean; text: string } | null;
const Note = ({ m }: { m: Msg }) => (m ? <div className={`mt-3 rounded-md px-3 py-2 text-[13px] font-semibold ${m.ok ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fee2e2] text-[#991b1b]'}`}>{m.text}</div> : null);

// ================================================================ Wheelhouse Motors
const W = '#111827';
const WR = '#dc2626';
const CAR_COLORS: Record<string, string> = { v_scooter: '#f59e0b', v_hatch: '#60a5fa', v_sedan: '#9ca3af', v_ev: '#10b981', v_lux: '#7f1d1d' };

function CarArt({ id, w = 300 }: { id: string; w?: number }) {
  const col = CAR_COLORS[id] ?? '#888';
  const src = photo(id);
  if (src) return <img src={src} alt="" loading="lazy" className="block w-full object-cover" style={{ maxWidth: w, height: w / 2, width: '100%' }} />;
  if (id === 'v_scooter') {
    return (
      <svg viewBox="0 0 300 150" width={w} className="block">
        <rect width="300" height="150" fill="#f3f4f6" />
        <circle cx="90" cy="115" r="22" fill="#222" /><circle cx="215" cy="115" r="22" fill="#222" />
        <path d="M90 112 L130 75 L200 75 L215 112" stroke={col} strokeWidth="14" fill="none" strokeLinecap="round" />
        <path d="M200 75 L190 40 L170 40" stroke="#333" strokeWidth="6" fill="none" />
        <rect x="120" y="62" width="60" height="12" rx="6" fill="#333" />
      </svg>
    );
  }
  const long = id === 'v_lux' || id === 'v_sedan';
  return (
    <svg viewBox="0 0 300 150" width={w} className="block">
      <rect width="300" height="150" fill="#f3f4f6" />
      <path d={long ? 'M30 105 L45 80 L95 72 L130 50 L205 50 L240 74 L275 82 L280 105 Z' : 'M40 105 L50 78 L95 70 L120 46 L195 46 L230 76 L262 84 L265 105 Z'} fill={col} />
      <path d={long ? 'M138 56 L200 56 L228 74 L132 74 Z' : 'M126 52 L190 52 L218 74 L118 74 Z'} fill="#cfe8ff" />
      <circle cx="85" cy="108" r="19" fill="#222" /><circle cx="85" cy="108" r="8" fill="#999" />
      <circle cx="225" cy="108" r="19" fill="#222" /><circle cx="225" cy="108" r="8" fill="#999" />
      {id === 'v_ev' && <path d="M150 85 L144 96 L152 96 L146 108" stroke="#fff" strokeWidth="3" fill="none" />}
    </svg>
  );
}

function financeWeekly(price: number) {
  const r = 0.09 / 52;
  const amt = price * 0.8;
  return (amt * r) / (1 - Math.pow(1 + r, -156));
}

export function WheelhouseSite(p: SiteProps) {
  const { path, go } = p;
  const g = useGame((s) => s.game!);
  const parts = path.split('/').filter(Boolean);
  let page;
  if (path === '/') page = <Lot g={g} go={go} />;
  else if (parts[0] === 'car' && VEHICLES.some((v) => v.id === parts[1])) page = <CarPage g={g} go={go} id={parts[1]} />;
  else if (path === '/garage') page = <Garage g={g} go={go} />;
  else if (path === '/compare') page = <Compare g={g} go={go} />;
  else page = <NotFound go={go} home="/" brand="Wheelhouse Motors" color={WR} />;
  return (
    <div className="min-h-full bg-white text-[#111827]" style={{ fontFamily: 'var(--site-body)' }}>
      <header style={{ background: W }} className="text-white">
        <div className="mx-auto flex max-w-[1040px] items-center gap-6 px-5 py-3">
          <A to="/" go={go} className="flex items-center"><Logos.wheelhouse /></A>
          <nav className="flex gap-4 text-[13.5px] font-bold uppercase">
            <A to="/" go={go} className="hover:text-[#f87171]">Inventory</A>
            <A to="/compare" go={go} className="hover:text-[#f87171]">Car or transit?</A>
            <A to="/garage" go={go} className="hover:text-[#f87171]">My garage</A>
          </nav>
          <div className="ml-auto text-[12px] opacity-70">Open 7 days · Docklands showroom</div>
        </div>
      </header>
      {page}
      <footer className="mt-10 border-t px-5 py-5 text-center text-[11.5px] text-black/50">Wheelhouse Motors · Finance through Harborline Bank, 9% APR, 3 years, 20% down · Insurance from <A to="shieldwise.co" go={go} className="underline">Shieldwise</A></footer>
    </div>
  );
}

function Lot({ g, go }: { g: GameState; go: (u: string) => void }) {
  return (
    <div className="mx-auto max-w-[1040px] px-5 py-6">
      <div className="mb-5 flex items-end justify-between">
        <div><h1 className="display text-[36px] font-bold uppercase italic tracking-wide">On the lot today</h1><div className="text-[14px] text-black/60">A car saves commuting energy and opens jobs across the city, but it costs money every week.</div></div>
        {g.vehicle && <A to="/garage" go={go} className="rounded px-4 py-2 text-[13px] font-bold uppercase text-white" style={{ background: WR }}>Your {g.vehicle.name}</A>}
      </div>
      <div className="grid grid-cols-3 gap-4">
        {VEHICLES.map((v) => (
          <A key={v.id} to={'/car/' + v.id} go={go} className="block overflow-hidden rounded-lg border border-black/10 hover:shadow-lg">
            <CarArt id={v.id} w={330} />
            <div className="p-3">
              <div className="text-[17px] font-black uppercase">{v.name}</div>
              <div className="text-[13px] text-black/55">{v.desc}</div>
              <div className="mt-2 flex items-end justify-between">
                <div className="text-[22px] font-black" style={{ color: WR }}>${v.price.toLocaleString()}</div>
                <div className="text-right text-[11.5px] text-black/55">or {usd(financeWeekly(v.price))}/wk<br />+ {usd(v.weekly)}/wk running</div>
              </div>
            </div>
          </A>
        ))}
      </div>
    </div>
  );
}

function CarPage({ g, go, id }: { g: GameState; go: (u: string) => void; id: string }) {
  const act = useGame((s) => s.act);
  const v = VEHICLES.find((x) => x.id === id)!;
  const [msg, setMsg] = useState<Msg>(null);
  const specs = useMemo(() => { const r = seeded('car', id); return { km: v.id === 'v_ev' || v.id === 'v_lux' ? r.int(10, 900) : r.int(18000, 140000), owners: v.id === 'v_ev' ? 0 : r.int(1, 3), year: v.id === 'v_ev' ? 'New' : String(r.int(2, 9)) + ' yrs' }; }, [id, v.id]);
  const buy = (financed: boolean) => { const r = act((s) => buyVehicle(s, v.id, financed)); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'good' : 'bad'); };
  return (
    <div className="mx-auto max-w-[1040px] px-5 py-6">
      <div className="mb-2 text-[12px] text-black/50"><A to="/" go={go} className="hover:underline">Inventory</A> › {v.name}</div>
      <div className="grid grid-cols-[1fr_330px] gap-6">
        <div>
          <div className="overflow-hidden rounded-lg border border-black/10"><CarArt id={v.id} w={660} /></div>
          <h1 className="mt-4 text-[30px] font-black uppercase italic">{v.name}</h1>
          <p className="text-[15px] text-black/65">{v.desc}</p>
          <div className="mt-4 grid grid-cols-3 gap-3 text-[13px]">
            <div className="rounded border p-3"><Gauge size={16} /> <b>{specs.km.toLocaleString()} km</b><div className="text-black/50">Mileage</div></div>
            <div className="rounded border p-3"><Fuel size={16} /> <b>{usd(v.weekly)}/week</b><div className="text-black/50">Fuel, parking, servicing</div></div>
            <div className="rounded border p-3"><Car size={16} /> <b>{specs.year}</b><div className="text-black/50">{specs.owners} previous owner{specs.owners === 1 ? '' : 's'}</div></div>
          </div>
          <p className="mt-4 text-[13px] text-black/60">Cars lose a little value every week. Breakdowns happen; vehicle cover from Shieldwise pays most of the repair bill.</p>
        </div>
        <div className="h-fit rounded-lg border-2 p-5" style={{ borderColor: W }}>
          <div className="text-[30px] font-black" style={{ color: WR }}>${v.price.toLocaleString()}</div>
          <div className="text-[12px] text-black/55">Main account: {usd(primary(g).balance)}</div>
          {g.vehicle ? <div className="mt-4 rounded bg-black/5 p-3 text-[13px]">You already own a {g.vehicle.name}. Sell it in <A to="/garage" go={go} className="font-bold underline">My garage</A> first.</div> : (
            <>
              <button onClick={() => buy(false)} className="mt-4 w-full rounded py-2.5 text-[14px] font-black uppercase text-white" style={{ background: W }}>Pay ${v.price.toLocaleString()} cash</button>
              <button onClick={() => buy(true)} className="mt-2 w-full rounded py-2.5 text-[14px] font-black uppercase text-white" style={{ background: WR }}>Finance it</button>
              <div className="mt-2 text-[12px] text-black/60">Finance: ${Math.round(v.price * 0.2).toLocaleString()} down, then {usd(financeWeekly(v.price))} a week for 3 years at 9% APR.</div>
            </>
          )}
          <Note m={msg} />
        </div>
      </div>
    </div>
  );
}

function Garage({ g, go }: { g: GameState; go: (u: string) => void }) {
  const act = useGame((s) => s.act);
  const [msg, setMsg] = useState<Msg>(null);
  const v = g.vehicle;
  const loan = g.loans.find((l) => l.kind === 'auto');
  return (
    <div className="mx-auto max-w-[760px] px-5 py-6">
      <h1 className="text-[30px] font-black uppercase italic">My garage</h1>
      {!v ? <div className="mt-4 rounded-lg border p-6 text-[14px]">No vehicle yet. <A to="/" go={go} className="font-bold underline" style={{ color: WR }}>See what’s on the lot</A> or <A to="/compare" go={go} className="font-bold underline">compare costs</A> first.</div> : (
        <div className="mt-4 grid grid-cols-[300px_1fr] gap-5 rounded-lg border p-4">
          <CarArt id={v.id} w={300} />
          <div className="text-[13.5px]">
            <div className="text-[19px] font-black uppercase">{v.name}</div>
            <div className="mt-2 flex justify-between"><span>Value today</span><b>${Math.round(v.value).toLocaleString()}</b></div>
            <div className="flex justify-between"><span>We’d buy it for</span><b>${Math.round(v.value * 0.85).toLocaleString()}</b></div>
            <div className="flex justify-between"><span>Running costs</span><b>{usd(v.weeklyCost)}/week</b></div>
            {loan && <div className="flex justify-between"><span>Finance left</span><b>{usd(loan.balance)}</b></div>}
            <div className="mt-2">Commute: <b>{g.transport === 'car' ? 'driving' : TRANSPORT[g.transport].name}</b></div>
            <div className="mt-3 flex gap-2">
              {g.transport !== 'car' && <button onClick={() => { const r = act((s) => setTransport(s, 'car')); setMsg({ ok: r.ok, text: r.message }); }} className="rounded px-3 py-1.5 text-[12.5px] font-bold uppercase text-white" style={{ background: W }}>Drive to work</button>}
              <button onClick={() => { const r = act((s) => vehicleSale(s)); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'coin' : 'bad'); }} className="rounded px-3 py-1.5 text-[12.5px] font-bold uppercase text-white" style={{ background: WR }}>Sell to Wheelhouse</button>
            </div>
            {loan && <div className="mt-2 text-[11.5px] text-black/55">Selling does not clear the finance: keep paying it, or repay early at Harborline.</div>}
          </div>
        </div>
      )}
      <Note m={msg} />
    </div>
  );
}

function Compare({ g, go }: { g: GameState; go: (u: string) => void }) {
  const m = DIFFICULTY[g.difficulty].costMult;
  const rows = [
    { icon: Footprints, name: 'Walk & bike', week: 0, energy: TRANSPORT.walk.energyPerShift, note: 'Free, but each shift costs extra energy (halved with a commuter bike).' },
    { icon: Bus, name: 'Transit pass', week: TRANSPORT.bus.weekly * m, energy: 0, note: 'Buy or cancel on the Civic Portal.' },
    { icon: Car, name: 'Example: financed hatchback', week: (VEHICLES[1].weekly + INSURANCE.vehicle.weekly) * m + financeWeekly(VEHICLES[1].price), energy: 0, note: 'Running costs, cover and finance payment.' },
  ];
  if (g.vehicle) rows.push({ icon: Car, name: `Yours: ${g.vehicle.name}`, week: g.vehicle.weeklyCost * m + (g.insurance.vehicle ? INSURANCE.vehicle.weekly * m : 0), energy: 0, note: 'Running costs and cover (loan payments are listed in your bank).' });
  return (
    <div className="mx-auto max-w-[760px] px-5 py-6">
      <h1 className="text-[30px] font-black uppercase italic">Car or transit?</h1>
      <p className="text-[14px] text-black/60">Honest numbers, even if it means you don’t buy a car today.</p>
      <table className="mt-4 w-full text-[13.5px]">
        <thead><tr className="border-b-2 text-left" style={{ borderColor: W }}><th className="py-2">Option</th><th>Per week</th><th>Energy per shift</th><th>Notes</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.name} className="border-b"><td className="flex items-center gap-2 py-2.5 font-bold"><r.icon size={16} /> {r.name}</td><td>{usd(r.week)}</td><td>{r.energy ? `−${r.energy}` : 'none'}</td><td className="text-black/60">{r.note}</td></tr>)}</tbody>
      </table>
      <p className="mt-4 text-[13px]">Switch your commute on the <A to="civic.gov.ph/transit" go={go} className="font-bold underline" style={{ color: WR }}>Civic Portal</A>.</p>
    </div>
  );
}

// ================================================================ Shieldwise insurance
const S = '#4338ca';
const COVER_PIC: Record<'health' | 'home' | 'vehicle', string> = { health: 'n_hospital', home: 'studio', vehicle: 'v_hatch' };
const COVERS: Record<'health' | 'home' | 'vehicle', { icon: typeof Shield; blurb: string }> = {
  health: { icon: HeartPulse, blurb: 'Dentist emergencies and illness. You pay a 15% excess per claim.' },
  home: { icon: HomeIcon, blurb: 'Burst pipes, leaks and damaged belongings. Needs your own front door (studio or better).' },
  vehicle: { icon: Car, blurb: 'Breakdowns and repairs for your vehicle.' },
};

export function ShieldwiseSite(p: SiteProps) {
  const { path, go } = p;
  const g = useGame((s) => s.game!);
  let page;
  if (path === '/') page = <Plans g={g} go={go} />;
  else if (path === '/claims') page = <Claims g={g} />;
  else if (path === '/faq') page = <Faq />;
  else page = <NotFound go={go} home="/" brand="Shieldwise" color={S} />;
  return (
    <div className="min-h-full bg-[#f5f5ff] text-[#1e1b4b]" style={{ fontFamily: 'var(--site-body)' }}>
      <header className="bg-white shadow-sm">
        <div className="mx-auto flex max-w-[960px] items-center gap-6 px-5 py-3.5">
          <A to="/" go={go} className="flex items-center"><Logos.shieldwise /></A>
          <nav className="flex gap-4 text-[13.5px] font-medium"><A to="/" go={go} className="hover:underline">My cover</A><A to="/claims" go={go} className="hover:underline">Claims</A><A to="/faq" go={go} className="hover:underline">Questions</A></nav>
        </div>
      </header>
      {page}
      <footer className="px-5 py-6 text-center text-[11.5px] text-black/50">Shieldwise Insurance · cancel any time, no fees · premiums are taken weekly with your bills</footer>
    </div>
  );
}

function Plans({ g, go }: { g: GameState; go: (u: string) => void }) {
  const act = useGame((s) => s.act);
  const [msg, setMsg] = useState<Msg>(null);
  const m = DIFFICULTY[g.difficulty].costMult;
  return (
    <>
    <section className="text-white" style={{ background: `radial-gradient(600px 300px at 85% 30%, #6d5cff 0%, transparent 70%), ${S}` }}>
      <div className="mx-auto grid max-w-[960px] grid-cols-[1.3fr_1fr] items-center gap-8 px-5 py-10">
        <div>
          <div className="text-[12px] font-semibold uppercase tracking-[0.18em] text-white/70">Insurance without the small print</div>
          <h1 className="display mt-2 text-[40px] font-semibold leading-[1.08]">Simple cover<br />for surprises.</h1>
          <p className="mt-3 max-w-[420px] text-[14.5px] text-white/80">Emergencies happen to everyone. Cover turns a $300 shock into a small excess. Turn each policy on or off any time.</p>
        </div>
        <div className="rounded-2xl bg-white p-5 text-[#1e1b4b] shadow-xl">
          <div className="text-[12px] font-semibold uppercase tracking-wide text-black/50">Your cover today</div>
          {(Object.keys(INSURANCE) as (keyof typeof INSURANCE)[]).map((k) => <div key={k} className="mt-2 flex items-center justify-between border-b border-black/5 pb-2 text-[14px]"><span>{INSURANCE[k].name}</span><b style={{ color: g.insurance[k] ? '#15803d' : '#9ca3af' }}>{g.insurance[k] ? 'Active' : 'Not covered'}</b></div>)}
          <div className="mt-3 text-[12px] text-black/50">Owl-eyed claims: paid automatically, excess 15%.</div>
        </div>
      </div>
    </section>
    <div className="mx-auto max-w-[960px] px-5 py-7">
      <h2 className="display mb-4 text-[24px] font-semibold">Pick your cover</h2>
      <div className="grid grid-cols-3 gap-4">
        {(Object.keys(INSURANCE) as (keyof typeof INSURANCE)[]).map((k) => {
          const on = g.insurance[k];
          const Icon = COVERS[k].icon;
          const risks = EMERGENCIES.filter((e) => e.insured === k);
          return (
            <div key={k} className={`overflow-hidden rounded-2xl bg-white shadow-sm ${on ? 'ring-2' : ''}`} style={on ? { boxShadow: `0 0 0 2px ${S}` } : undefined}>
              <div className="h-[110px]" style={{ background: `linear-gradient(0deg, rgba(67,56,202,.35), rgba(67,56,202,0)), url(${photo(COVER_PIC[k])}) center/cover` }} />
              <div className="p-5 pt-3">
              <Icon size={22} color={S} />
              <div className="mt-2 text-[17px] font-bold">{INSURANCE[k].name}</div>
              <div className="text-[24px] font-bold">{usd(INSURANCE[k].weekly * m)}<span className="text-[13px] font-normal text-black/50"> /week</span></div>
              <p className="mt-1 text-[13px] text-black/60">{COVERS[k].blurb}</p>
              <ul className="mt-2 space-y-1 text-[12.5px]">{risks.map((e) => <li key={e.id} className="flex gap-1.5"><Check size={13} className="mt-0.5 shrink-0" color={S} /> {e.text.replace(/\.$/, '')} (${e.cost[0]}–${e.cost[1]}+)</li>)}</ul>
              <button onClick={() => { const r = act((s) => setInsurance(s, k, !on)); setMsg({ ok: r.ok, text: r.message }); }} className={`mt-4 w-full rounded-full py-2 text-[13.5px] font-semibold ${on ? 'border-2' : 'text-white'}`} style={on ? { borderColor: S, color: S } : { background: S }}>{on ? 'Cancel cover' : 'Get covered'}</button>
              </div>
            </div>
          );
        })}
      </div>
      <Note m={msg} />
      <p className="mt-5 text-[13px] text-black/60">Not sure what you need? Read <A to="/faq" go={go} className="underline" style={{ color: S }}>common questions</A>.</p>
    </div>
    </>
  );
}

function Claims({ g }: { g: GameState }) {
  const claims = g.mail.filter((m) => m.from === 'claims@shieldwise.co').slice().reverse();
  const uninsured = g.transactions.filter((t) => t.desc.startsWith('Emergency:')).slice(-8).reverse();
  return (
    <div className="mx-auto max-w-[760px] px-5 py-7">
      <h1 className="text-[26px] font-bold">Claims</h1>
      <p className="mb-4 text-[13.5px] text-black/60">Claims are handled automatically: when something covered happens, we pay and you pay only the excess.</p>
      {!claims.length && <div className="rounded-xl bg-white p-6 text-center text-[13.5px] text-black/55">No claims yet.</div>}
      {claims.map((m) => <div key={m.id} className="mb-2 flex items-start gap-3 rounded-xl bg-white p-4 shadow-sm"><FileText size={18} color={S} /><div><div className="text-[13.5px] font-semibold">{fmtDate(m.day)}: claim approved</div><div className="whitespace-pre-line text-[12.5px] text-black/60">{m.body}</div></div></div>)}
      {uninsured.length > 0 && (
        <div className="mt-5 rounded-xl bg-[#fff7ed] p-4 text-[13px]">
          <div className="mb-1 font-bold">Emergencies you paid in full (not covered)</div>
          {uninsured.map((t) => <div key={t.id} className="flex justify-between"><span>{t.desc.replace('Emergency: ', '')}</span><b>{usd(t.amount)}</b></div>)}
        </div>
      )}
    </div>
  );
}

function Faq() {
  const qa: [string, string][] = [
    ['Is insurance worth it?', 'Over a long time, insurers take in more than they pay out. Cover is worth it when a big bill would push you into overdraft fees or debt.'],
    ['What is the excess?', 'The part of each claim you pay yourself: 15% of the cost.'],
    ['Can I cancel?', 'Yes, any time, with no fee. Cover stops immediately.'],
    ['Does Shieldwise cover my phone?', 'No. Phone screens, chargers and fines are never covered.'],
  ];
  return (
    <div className="mx-auto max-w-[760px] px-5 py-7">
      <h1 className="mb-3 text-[26px] font-bold">Questions</h1>
      {qa.map(([q, a]) => <details key={q} className="mb-2 rounded-xl bg-white px-4 py-3 shadow-sm"><summary className="flex cursor-pointer items-center gap-2 text-[14px] font-semibold"><CircleHelp size={15} color={S} /> {q}</summary><p className="mt-2 text-[13px] text-black/65">{a}</p></details>)}
    </div>
  );
}

// ================================================================ Basketful groceries
const B = '#15803d';
const PLAN_ICON = { basic: Soup, normal: Salad, healthy: Leaf };
const PLAN_PIC = { basic: 'g_pasta', normal: 'g_bread', healthy: 'g_salad' };
const RECIPE_PIC: Record<string, string> = { 'lentil-stew': 'g_tomato', 'seeded-loaf': 'g_bread', traybake: 'g_produce', 'pasta-bake': 'g_pasta', 'salmon-bowl': 'g_salad', 'overnight-oats': 'g_fruit' };
const PRODUCE = ['rice', 'oats', 'eggs', 'lentils', 'spinach', 'tomatoes', 'salmon', 'chicken thighs', 'tofu', 'apples', 'yoghurt', 'pasta', 'peppers', 'sweet potatoes', 'beans', 'berries', 'bread', 'cheese', 'broccoli', 'carrots'];
const RECIPES = [
  { slug: 'lentil-stew', name: 'Smoky lentil stew', plan: 'basic', mins: 35, body: 'Fry an onion, add lentils, tinned tomatoes and smoked paprika. Simmer 25 minutes. Feeds four for very little.' },
  { slug: 'seeded-loaf', name: 'Simple seeded loaf', plan: 'basic', mins: 70, body: 'Flour, yeast, warm water, salt and a spoon of poppy seeds. Knead ten minutes, rise an hour, bake 35. Cheaper than any bakery.' },
  { slug: 'traybake', name: 'Chicken & veg traybake', plan: 'normal', mins: 45, body: 'Chicken thighs, peppers, sweet potato and garlic on one tray. 40 minutes in a hot oven.' },
  { slug: 'pasta-bake', name: 'Spinach pasta bake', plan: 'normal', mins: 30, body: 'Pasta, spinach, tomatoes and cheese, baked until golden.' },
  { slug: 'salmon-bowl', name: 'Salmon grain bowl', plan: 'healthy', mins: 25, body: 'Roast salmon, brown rice, broccoli, pickled carrots and a yoghurt dressing.' },
  { slug: 'overnight-oats', name: 'Berry overnight oats', plan: 'healthy', mins: 5, body: 'Oats, yoghurt, berries. Mix tonight, eat tomorrow. Breakfast sorted.' },
];

export function BasketfulSite(p: SiteProps) {
  const { path, go } = p;
  const g = useGame((s) => s.game!);
  const parts = path.split('/').filter(Boolean);
  let page;
  if (path === '/') page = <FoodPlans g={g} go={go} />;
  else if (path === '/this-week') page = <ThisWeek g={g} go={go} />;
  else if (path === '/recipes') page = <Recipes go={go} />;
  else if (parts[0] === 'recipes' && RECIPES.some((r) => r.slug === parts[1])) page = <Recipe slug={parts[1]} go={go} />;
  else page = <NotFound go={go} home="/" brand="Basketful" color={B} />;
  return (
    <div className="min-h-full bg-[#f7fbf4] text-[#14281a]" style={{ fontFamily: 'var(--site-body)' }}>
      <header className="border-b border-black/5 bg-white">
        <div className="mx-auto flex max-w-[960px] items-center gap-6 px-5 py-3.5">
          <A to="/" go={go} className="flex items-center"><Logos.basketful /></A>
          <nav className="flex gap-4 text-[13.5px]"><A to="/" go={go} className="hover:underline">Plans</A><A to="/this-week" go={go} className="hover:underline">This week’s box</A><A to="/recipes" go={go} className="hover:underline">Recipes</A></nav>
        </div>
      </header>
      {page}
      <footer className="px-5 py-6 text-center text-[11.5px] text-black/50">Basketful · weekly groceries delivered across Port Halden · charged with your weekly bills</footer>
    </div>
  );
}

function FoodPlans({ g, go }: { g: GameState; go: (u: string) => void }) {
  const act = useGame((s) => s.act);
  const [msg, setMsg] = useState<Msg>(null);
  const m = DIFFICULTY[g.difficulty].costMult;
  return (
    <div className="mx-auto max-w-[960px] px-5 py-7">
      <div className="mb-6 flex min-h-[220px] items-end overflow-hidden rounded-[28px] p-7 text-white" style={{ background: `linear-gradient(0deg, rgba(20,40,26,.8) 0%, rgba(20,40,26,0) 70%), url(${photo('g_store')}) center/cover` }}>
        <div>
          <h1 className="display text-[40px] font-extrabold leading-none">Eat well, every week</h1>
          <p className="mt-2 max-w-[560px] text-[14px] text-white/85">Your plan is charged weekly with your bills. Better food slowly raises health and happiness; the cheapest plan slowly wears them down.</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4">
        {(Object.keys(FOOD_PLANS) as (keyof typeof FOOD_PLANS)[]).map((k) => {
          const f = FOOD_PLANS[k];
          const Icon = PLAN_ICON[k];
          const on = g.foodPlan === k;
          return (
            <div key={k} className="overflow-hidden rounded-[22px] bg-white shadow-sm" style={on ? { boxShadow: `0 0 0 3px ${B}` } : undefined}>
              <img src={photo(PLAN_PIC[k])} alt="" loading="lazy" className="h-[120px] w-full object-cover" />
              <div className="p-5 pt-3">
              <Icon size={22} color={B} />
              <div className="mt-2 text-[18px] font-bold">{f.name}</div>
              <div className="text-[24px] font-bold">{usd(f.weekly * m)}<span className="text-[13px] font-normal text-black/50"> /week</span></div>
              <div className="mt-2 space-y-0.5 text-[13px]">
                <div>Health: <b className={f.health < 0 ? 'text-[#b91c1c]' : 'text-[#15803d]'}>{f.health > 0 ? '+' : ''}{f.health} per week</b></div>
                <div>Happiness: <b className={f.happiness < 0 ? 'text-[#b91c1c]' : 'text-[#15803d]'}>{f.happiness > 0 ? '+' : ''}{f.happiness} per week</b></div>
              </div>
              {on ? <div className="mt-4 flex items-center justify-center gap-1.5 rounded-full bg-[#dcfce7] py-2 text-[13.5px] font-semibold" style={{ color: B }}><Check size={15} /> Your plan</div>
                : <button onClick={() => { const r = act((s) => setFoodPlan(s, k)); setMsg({ ok: r.ok, text: r.message }); }} className="mt-4 w-full rounded-full py-2 text-[13.5px] font-semibold text-white" style={{ background: B }}>Switch to this plan</button>}
              </div>
            </div>
          );
        })}
      </div>
      <Note m={msg} />
      <p className="mt-5 text-[13px]">Curious what’s inside? <A to="/this-week" go={go} className="font-semibold underline" style={{ color: B }}>See this week’s box</A></p>
    </div>
  );
}

function ThisWeek({ g, go }: { g: GameState; go: (u: string) => void }) {
  const week = Math.floor((g.time.day - 1) / 7);
  const r = seeded('basket', g.seed, week, g.foodPlan);
  const n = g.foodPlan === 'basic' ? 7 : g.foodPlan === 'normal' ? 10 : 13;
  const items = r.sample(PRODUCE, n);
  const recipes = RECIPES.filter((x) => x.plan === g.foodPlan);
  return (
    <div className="mx-auto max-w-[960px] px-5 py-7">
      <h1 className="text-[28px] font-bold">This week’s box</h1>
      <p className="mb-4 text-[13.5px] text-black/60">{FOOD_PLANS[g.foodPlan].name} · delivered {fmtDate(week * 7 + 1)}</p>
      <div className="flex flex-wrap gap-2">{items.map((x) => <span key={x} className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[13px] shadow-sm"><Apple size={13} color={B} /> {x}</span>)}</div>
      <h2 className="mb-2 mt-6 text-[18px] font-bold">Cook with it</h2>
      <div className="grid grid-cols-2 gap-3">{recipes.map((x) => <A key={x.slug} to={'/recipes/' + x.slug} go={go} className="rounded-xl bg-white p-4 shadow-sm hover:shadow"><div className="font-bold">{x.name}</div><div className="text-[12.5px] text-black/55">{x.mins} minutes</div></A>)}</div>
    </div>
  );
}

function Recipes({ go }: { go: (u: string) => void }) {
  return (
    <div className="mx-auto max-w-[960px] px-5 py-7">
      <h1 className="mb-4 text-[28px] font-bold">Recipes</h1>
      <div className="grid grid-cols-3 gap-3">{RECIPES.map((x) => <A key={x.slug} to={'/recipes/' + x.slug} go={go} className="overflow-hidden rounded-[18px] bg-white shadow-sm hover:shadow"><img src={photo(RECIPE_PIC[x.slug])} alt="" loading="lazy" className="h-[120px] w-full object-cover" /><div className="p-4 pt-3"><div className="font-bold">{x.name}</div><div className="text-[12.5px] text-black/55">{x.mins} min · {FOOD_PLANS[x.plan as keyof typeof FOOD_PLANS].name}</div></div></A>)}</div>
    </div>
  );
}

function Recipe({ slug, go }: { slug: string; go: (u: string) => void }) {
  const x = RECIPES.find((r) => r.slug === slug)!;
  return (
    <div className="mx-auto max-w-[680px] px-5 py-7">
      <div className="text-[12px] text-black/50"><A to="/recipes" go={go} className="hover:underline">Recipes</A> › {x.name}</div>
      <h1 className="display mt-1 text-[32px] font-extrabold">{x.name}</h1>
      <img src={photo(RECIPE_PIC[x.slug])} alt="" className="mt-3 h-[260px] w-full rounded-[22px] object-cover" />
      <div className="text-[13px] text-black/55">{x.mins} minutes · from the {FOOD_PLANS[x.plan as keyof typeof FOOD_PLANS].name} box</div>
      <p className="mt-4 rounded-xl bg-white p-5 text-[15px] leading-relaxed shadow-sm">{x.body}</p>
    </div>
  );
}
