import { useState } from 'react';
import { Home, KeyRound, Building2, MapPin, Star, BedDouble, Check, Lock, Calculator, Info } from '../iconsets/tb';
import { useGame } from '../../store/game';
import type { SiteProps } from '../types';
import type { GameState } from '../../engine/types';
import { A, NotFound, usd } from '../kit';
import { HOUSING, HOMES_FOR_SALE, type HousingOption } from '../../config/economy';
import { moveHousing, buyHome, sellHome, weeklyCosts, weeklyCostTotal, housingOption } from '../../engine/living';
import { loanOffer, primary } from '../../engine/bank';
import { playerStage, currentStage } from '../../engine/jobs';
import { STAGES } from '../../config/careers';
import { seeded } from '../../engine/rng';
import { sfx } from '../../os/sound';
import { Logos } from '../logos';
import { photo } from '../../assets/photos';

const C = '#c2410c';
const ALL = [...HOUSING, ...HOMES_FOR_SALE];

/** A small generated illustration of the place: wall, window, floor and furniture by quality. */
export function RoomArt({ h, w = 360, hgt = 200 }: { h: HousingOption; w?: number; hgt?: number }) {
  const r = seeded('room', h.id);
  const walls = ['#d6cfc4', '#e8dcc8', '#dfe7e2', '#e9e4f0', '#f3efe6'];
  const wall = walls[Math.min(walls.length - 1, h.quality)];
  const floor = ['#8a7a66', '#a0805c', '#b48a5e', '#c9a87c', '#d8c3a5'][h.quality];
  const win = 40 + h.quality * 22;
  const src = photo(h.id);
  if (src) return <img src={src} alt={h.name} loading="lazy" className="block w-full rounded-lg object-cover" style={{ height: hgt, maxWidth: w }} />;
  return (
    <svg viewBox="0 0 360 200" width={w} height={hgt} className="block rounded-lg" preserveAspectRatio="xMidYMid slice">
      <rect width="360" height="200" fill={wall} />
      <rect y="150" width="360" height="50" fill={floor} />
      <rect x={200 - win / 2} y="30" width={win * 1.4} height={80 + h.quality * 6} fill="#9fd3f5" stroke="#fff" strokeWidth="5" />
      {h.quality >= 3 && <path d={`M${200 - win / 2} ${110 + h.quality * 6} L${200 - win / 2 + 30} 80 L${200 - win / 2 + 60} 100 L${200 - win / 2 + win * 1.4} 70 L${200 - win / 2 + win * 1.4} ${110 + h.quality * 6} Z`} fill="#5b7fa3" opacity="0.6" />}
      <rect x="20" y="120" width={90 + h.quality * 10} height="34" rx="4" fill={['#6b7280', '#7c6f64', '#4f6d7a', '#3f5f4f', '#2f3e46'][h.quality]} />
      <rect x="20" y="110" width={90 + h.quality * 10} height="14" rx="4" fill="#f1f1f1" />
      {h.quality >= 1 && <rect x="290" y="110" width="40" height="44" fill="#8b5e3c" />}
      {h.quality >= 2 && <circle cx={300 + r.int(-5, 5)} cy="96" r="14" fill="#3f8f4f" />}
      {h.quality >= 4 && <rect x="140" y="160" width="120" height="8" rx="4" fill="#c7b299" />}
      {h.quality === 0 && <><rect x="250" y="120" width="30" height="34" fill="#9a8f80" /><line x1="0" y1="60" x2="360" y2="60" stroke="#c4bbae" strokeDasharray="4 6" /></>}
    </svg>
  );
}

const stars = (q: number) => Array.from({ length: 5 }, (_, i) => <Star key={i} size={12} fill={i <= q ? '#f59e0b' : 'none'} color="#f59e0b" />);
const AREA: Record<string, string> = {
  room: 'Eastgate: busy, cheap, a bus stop on every corner.', studio: 'Millbrook: quiet residential streets and a weekend market.',
  onebed: 'Riverside: cafés, a running path and quick links to the centre.', twobed: 'Old Harbour: cobbled streets, harbour views, good restaurants.',
  loft: 'Crown Quarter: the skyline address. Concierge, gym, rooftop terrace.', buy_condo: 'Millbrook: young families and first-time buyers.',
  buy_house: 'Linden Park: tree-lined streets, good schools, a park at the end of the road.', buy_villa: 'Cliffside: private roads above the sea.',
};

export function NestfindSite(p: SiteProps) {
  const { path, go } = p;
  const g = useGame((s) => s.game!);
  const parts = path.split('/').filter(Boolean);
  let page;
  if (path === '/') page = <Landing g={g} go={go} />;
  else if (path === '/rent') page = <List g={g} go={go} kind="rent" />;
  else if (path === '/buy') page = <List g={g} go={go} kind="buy" />;
  else if (parts[0] === 'listing' && ALL.some((h) => h.id === parts[1])) page = <Listing g={g} go={go} h={ALL.find((h) => h.id === parts[1])!} />;
  else if (path === '/my-home') page = <MyHome g={g} go={go} />;
  else if (path === '/guides') page = <Guides go={go} />;
  else page = <NotFound go={go} home="/" brand="Nestfind" color={C} />;
  const nav: [string, string][] = [['/rent', 'Rent'], ['/buy', 'Buy'], ['/my-home', 'My home'], ['/guides', 'Guides']];
  return (
    <div className="min-h-full bg-[#fbf7f2] text-[#2a1a12]" style={{ fontFamily: 'var(--site-body)' }}>
      <header className="border-b border-black/10 bg-white">
        <div className="mx-auto flex max-w-[1040px] items-center gap-6 px-5 py-3.5">
          <A to="/" go={go} className="flex items-center"><Logos.nestfind /></A>
          <nav className="flex gap-1 font-sans text-[13.5px]">
            {nav.map(([to, l]) => <A key={to} to={to} go={go} className={`rounded-full px-3.5 py-1.5 ${path === to || (to !== '/' && path.startsWith(to)) ? 'bg-[#fbe9dc] font-semibold' : 'hover:bg-black/5'}`}>{l}</A>)}
          </nav>
          <div className="ml-auto font-sans text-[12.5px] text-black/55">You live at: <b className="text-black/80">{housingOption(g.housing.id).name}</b></div>
        </div>
      </header>
      {page}
      <footer className="mt-10 border-t border-black/10 px-5 py-6 text-center font-sans text-[12px] text-black/50">Nestfind · homes across Port Halden · Insure your stuff with <A to="shieldwise.co" go={go} className="underline">Shieldwise</A> · Groceries by <A to="basketful.market" go={go} className="underline">Basketful</A></footer>
    </div>
  );
}

function Landing({ g, go }: { g: GameState; go: (u: string) => void }) {
  const cur = housingOption(g.housing.id);
  return (
    <div className="mx-auto max-w-[1040px] px-5 py-8">
      <div className="grid grid-cols-[1fr_380px] items-center gap-8">
        <div>
          <h1 className="display text-[46px] leading-[1.05]">A better place to come home to.</h1>
          <p className="mt-3 font-sans text-[15px] text-black/65">Where you live affects your health and happiness every week. Landlords ask for proof of income, so better places open up as your career grows.</p>
          <div className="mt-5 flex gap-3 font-sans">
            <button onClick={() => go('/rent')} className="flex items-center gap-2 rounded-full px-5 py-2.5 text-[14px] font-semibold text-white" style={{ background: C }}><KeyRound size={16} /> Homes to rent</button>
            <button onClick={() => go('/buy')} className="flex items-center gap-2 rounded-full border-2 px-5 py-2 text-[14px] font-semibold" style={{ borderColor: C, color: C }}><Building2 size={16} /> Homes to buy</button>
          </div>
        </div>
        <div className="overflow-hidden rounded-2xl bg-white shadow-md"><RoomArt h={HOUSING[3]} w={380} hgt={220} /></div>
      </div>
      <div className="mt-10 rounded-2xl bg-white p-5 font-sans shadow-sm">
        <div className="text-[12px] font-bold uppercase tracking-wider text-black/45">Your home now</div>
        <div className="mt-1 flex items-center gap-4">
          <div className="text-[18px] font-bold">{cur.name}</div>
          <div className="flex">{stars(cur.quality)}</div>
          <div className="ml-auto text-[13.5px]">{g.housing.owned ? 'Owned' : `$${g.housing.rent}/week rent`} · living costs {usd(weeklyCostTotal(g))}/week</div>
          <A to="/my-home" go={go} className="text-[13px] font-semibold underline" style={{ color: C }}>Details</A>
        </div>
      </div>
    </div>
  );
}

function List({ g, go, kind }: { g: GameState; go: (u: string) => void; kind: 'rent' | 'buy' }) {
  const stage = Math.max(playerStage(g), currentStage(g));
  const homes = kind === 'rent' ? HOUSING : HOMES_FOR_SALE;
  return (
    <div className="mx-auto max-w-[1040px] px-5 py-7">
      <h1 className="display text-[36px]">{kind === 'rent' ? 'Homes to rent' : 'Homes for sale'}</h1>
      <p className="mb-5 font-sans text-[14px] text-black/60">{kind === 'rent' ? 'Rent is charged weekly with your other bills. Moving costs the deposit plus $80 for a van; your old deposit comes back.' : 'Buying needs a down payment, 2% fees and a Harborline mortgage. No rent, but utilities still apply, and homes can gain or lose value.'}</p>
      <div className="grid grid-cols-2 gap-4">
        {homes.map((h) => {
          const locked = stage < h.minStage;
          const here = g.housing.id === h.id;
          return (
            <A key={h.id} to={'/listing/' + h.id} go={go} className="block overflow-hidden rounded-2xl bg-white shadow-sm transition hover:shadow-md">
              <div className="relative"><RoomArt h={h} w={500} hgt={190} />{here && <span className="absolute left-3 top-3 rounded-full bg-white px-2.5 py-1 font-sans text-[11px] font-bold" style={{ color: C }}>Your home</span>}</div>
              <div className="p-4 font-sans">
                <div className="flex items-center justify-between"><div className="text-[16px] font-bold">{h.name}</div><div className="flex">{stars(h.quality)}</div></div>
                <div className="mt-0.5 flex items-center gap-1 text-[12.5px] text-black/55"><MapPin size={12} /> {AREA[h.id]?.split(':')[0]}</div>
                <div className="mt-2 flex items-center justify-between">
                  <div className="text-[18px] font-bold">{h.price ? '$' + h.price.toLocaleString() : `$${h.rent}/week`}</div>
                  {locked ? <span className="flex items-center gap-1 text-[12px] font-semibold text-black/50"><Lock size={12} /> Needs stage {h.minStage} ({STAGES[h.minStage - 1].name})</span> : <span className="text-[12px] text-[#15803d]">You qualify</span>}
                </div>
              </div>
            </A>
          );
        })}
      </div>
    </div>
  );
}

function Listing({ g, go, h }: { g: GameState; go: (u: string) => void; h: HousingOption }) {
  const act = useGame((s) => s.act);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const minDown = h.id === 'buy_condo' ? 0.1 : h.id === 'buy_house' ? 0.15 : 0.2;
  const [down, setDown] = useState(minDown);
  const stage = Math.max(playerStage(g), currentStage(g));
  const here = g.housing.id === h.id;
  const old = housingOption(g.housing.id);
  const offer = loanOffer(g, 'harborline', 'mortgage');
  const r = offer.apr / 52;
  const n = 52 * 25;
  const loan = h.price ? h.price * (1 - down) : 0;
  const weekly = loan ? (loan * r) / (1 - Math.pow(1 + r, -n)) : 0;
  const upfront = h.price ? Math.round(h.price * down) + Math.round(h.price * 0.02) : h.deposit + 80;
  const run = (fn: () => { ok: boolean; message: string }) => { const res = fn(); setMsg({ ok: res.ok, text: res.message }); sfx(res.ok ? 'good' : 'bad'); };
  return (
    <div className="mx-auto max-w-[1040px] px-5 py-7">
      <div className="mb-3 font-sans text-[12px] text-black/50"><A to={h.price ? '/buy' : '/rent'} go={go} className="hover:underline">{h.price ? 'Buy' : 'Rent'}</A> › {h.name}</div>
      <div className="grid grid-cols-[1fr_340px] gap-7">
        <div>
          <div className="overflow-hidden rounded-2xl"><RoomArt h={h} w={660} hgt={320} /></div>
          <h1 className="mt-4 text-[30px] font-bold">{h.name}</h1>
          <div className="mt-1 flex items-center gap-3 font-sans text-[13px] text-black/60"><span className="flex">{stars(h.quality)}</span><span className="flex items-center gap-1"><BedDouble size={14} /> {['Shared', 'Studio', '1 bedroom', '2 bedrooms', 'Penthouse'][h.quality]}</span><span className="flex items-center gap-1"><MapPin size={13} /> {AREA[h.id]?.split(':')[0]}</span></div>
          <p className="mt-4 text-[16px] leading-relaxed">{h.desc}</p>
          <p className="mt-2 font-sans text-[14px] text-black/65">{AREA[h.id]}</p>
          <div className="mt-5 grid grid-cols-3 gap-3 font-sans">
            <div className="rounded-xl bg-white p-3 shadow-sm"><div className="text-[11.5px] uppercase text-black/45">Home quality</div><div className="text-[17px] font-bold">{h.quality} / 4</div><div className="text-[11.5px] text-black/50">Weekly health and happiness</div></div>
            <div className="rounded-xl bg-white p-3 shadow-sm"><div className="text-[11.5px] uppercase text-black/45">Utilities</div><div className="text-[17px] font-bold">{h.utilities ? `$${h.utilities}/wk` : 'Included'}</div><div className="text-[11.5px] text-black/50">Plus phone & internet</div></div>
            <div className="rounded-xl bg-white p-3 shadow-sm"><div className="text-[11.5px] uppercase text-black/45">Landlord wants</div><div className="text-[17px] font-bold">Stage {h.minStage}</div><div className="text-[11.5px] text-black/50">{STAGES[h.minStage - 1].name} income</div></div>
          </div>
        </div>
        <div className="h-fit rounded-2xl bg-white p-5 font-sans shadow-sm">
          {h.price ? (
            <>
              <div className="text-[26px] font-bold">${h.price.toLocaleString()}</div>
              <label className="mt-3 block text-[12.5px] font-semibold">Down payment: {Math.round(down * 100)}% (${Math.round(h.price * down).toLocaleString()})</label>
              <input type="range" min={minDown} max={0.6} step={0.01} value={down} onChange={(e) => setDown(Number(e.target.value))} className="w-full" />
              <div className="mt-2 space-y-1 text-[13px]">
                <div className="flex justify-between"><span>Fees (2%)</span><b>${Math.round(h.price * 0.02).toLocaleString()}</b></div>
                <div className="flex justify-between"><span>Mortgage</span><b>${Math.round(loan).toLocaleString()}</b></div>
                <div className="flex justify-between"><span>Rate (Harborline, 25 years)</span><b>{(offer.apr * 100).toFixed(1)}%</b></div>
                <div className="flex justify-between"><span>Weekly payment</span><b>{usd(weekly)}</b></div>
                <div className="flex justify-between"><span>Lender’s maximum for you</span><b>${offer.max.toLocaleString()}</b></div>
              </div>
              <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-[#fef3c7] px-2.5 py-2 text-[11.5px]"><Calculator size={13} className="mt-0.5 shrink-0" /> Lenders lend up to 4.5× your yearly income and want a credit score of 580+.</div>
            </>
          ) : (
            <>
              <div className="text-[26px] font-bold">${h.rent}<span className="text-[14px] font-normal text-black/50"> / week</span></div>
              <div className="mt-2 space-y-1 text-[13px]">
                <div className="flex justify-between"><span>Deposit</span><b>${h.deposit}</b></div>
                <div className="flex justify-between"><span>Moving van</span><b>$80</b></div>
                {!g.housing.owned && old.deposit > 0 && !here && <div className="flex justify-between text-[#15803d]"><span>Old deposit back</span><b>+${old.deposit}</b></div>}
                <div className="flex justify-between border-t border-black/10 pt-1"><span>Pay now</span><b>${upfront}</b></div>
              </div>
            </>
          )}
          <div className="mt-2 text-[12px] text-black/50">Main account: {usd(primary(g).balance)}</div>
          {here ? <div className="mt-4 flex items-center gap-2 rounded-lg bg-[#dcfce7] px-3 py-2 text-[13px] font-semibold text-[#166534]"><Check size={16} /> You live here</div>
            : stage < h.minStage ? <div className="mt-4 flex items-center gap-2 rounded-lg bg-black/5 px-3 py-2 text-[13px]"><Lock size={15} /> Reach career stage {h.minStage} to apply.</div>
            : <button onClick={() => run(() => act((s) => (h.price ? buyHome(s, h.id, down) : moveHousing(s, h.id))))} className="mt-4 w-full rounded-full py-2.5 text-[14px] font-semibold text-white" style={{ background: C }}>{h.price ? 'Make an offer at asking price' : 'Apply and move in'}</button>}
          {msg && <div className={`mt-3 rounded-lg px-3 py-2 text-[12.5px] font-semibold ${msg.ok ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fee2e2] text-[#991b1b]'}`}>{msg.text}</div>}
        </div>
      </div>
    </div>
  );
}

function MyHome({ g, go }: { g: GameState; go: (u: string) => void }) {
  const act = useGame((s) => s.act);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const h = housingOption(g.housing.id);
  const costs = weeklyCosts(g);
  const mortgage = g.loans.find((l) => l.id === g.housing.mortgageId);
  return (
    <div className="mx-auto max-w-[1040px] px-5 py-7 font-sans">
      <h1 className="font-serif text-[30px] font-bold">My home</h1>
      <div className="mt-4 grid grid-cols-[360px_1fr] gap-6">
        <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
          <RoomArt h={h} w={360} hgt={200} />
          <div className="p-4"><div className="text-[17px] font-bold">{h.name}</div><div className="mt-1 flex">{stars(h.quality)}</div><p className="mt-2 text-[13px] text-black/60">{h.desc}</p></div>
        </div>
        <div className="space-y-4">
          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <div className="mb-2 text-[15px] font-bold">Weekly living costs</div>
            {costs.map((c) => <div key={c.label} className="flex justify-between border-b border-black/5 py-1.5 text-[13.5px]"><span>{c.label}</span><b>{usd(c.amount)}</b></div>)}
            {mortgage && <div className="flex justify-between border-b border-black/5 py-1.5 text-[13.5px]"><span>Mortgage payment (Harborline)</span><b>{usd(mortgage.weeklyPayment)}</b></div>}
            <div className="flex justify-between pt-2 text-[14.5px]"><span className="font-bold">Total per week</span><b>{usd(weeklyCostTotal(g) + (mortgage?.weeklyPayment ?? 0))}</b></div>
            <div className="mt-2 flex gap-3 text-[12.5px]">
              <A to="basketful.market" go={go} className="underline" style={{ color: C }}>Change food plan</A>
              <A to="civic.gov.ph/transit" go={go} className="underline" style={{ color: C }}>Commute options</A>
              <A to="shieldwise.co" go={go} className="underline" style={{ color: C }}>Insurance</A>
            </div>
          </div>
          {g.housing.owned && g.housing.value ? (
            <div className="rounded-2xl bg-white p-5 shadow-sm">
              <div className="mb-2 text-[15px] font-bold">Your property</div>
              <div className="flex justify-between text-[13.5px]"><span>Estimated value</span><b>${Math.round(g.housing.value).toLocaleString()}</b></div>
              <div className="flex justify-between text-[13.5px]"><span>Mortgage left</span><b>${Math.round(mortgage?.balance ?? 0).toLocaleString()}</b></div>
              <div className="flex justify-between text-[13.5px]"><span>Your equity</span><b>${Math.round(g.housing.value - (mortgage?.balance ?? 0)).toLocaleString()}</b></div>
              {!confirm ? <button onClick={() => setConfirm(true)} className="mt-3 rounded-full border-2 px-4 py-1.5 text-[13px] font-semibold" style={{ borderColor: C, color: C }}>Sell this home</button> : (
                <div className="mt-3 rounded-lg bg-[#fef3c7] p-3 text-[13px]">Selling costs 3% in agent fees. You’ll move into a studio while you look. <div className="mt-2 flex gap-2"><button onClick={() => { const r = act((s) => sellHome(s)); setMsg({ ok: r.ok, text: r.message }); setConfirm(false); }} className="rounded-full px-4 py-1.5 font-semibold text-white" style={{ background: C }}>Sell now</button><button onClick={() => setConfirm(false)} className="rounded-full px-4 py-1.5">Cancel</button></div></div>
              )}
            </div>
          ) : (
            <div className="flex items-start gap-2 rounded-2xl bg-white p-5 text-[13.5px] shadow-sm"><Info size={16} className="mt-0.5 shrink-0" style={{ color: C }} /> You rent. Your deposit of ${h.deposit} comes back when you move out. <A to="/rent" go={go} className="ml-1 font-semibold underline" style={{ color: C }}>See other homes</A></div>
          )}
          {msg && <div className={`rounded-lg px-3 py-2 text-[13px] font-semibold ${msg.ok ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fee2e2] text-[#991b1b]'}`}>{msg.text}</div>}
        </div>
      </div>
    </div>
  );
}

function Guides({ go }: { go: (u: string) => void }) {
  const items: [string, string][] = [
    ['When should I move?', 'Moving up costs a deposit and more rent every week. A good rule: rent under a third of your weekly pay, and keep a month of costs saved after moving.'],
    ['Rent or buy?', 'Buying swaps rent for a mortgage payment and builds equity, but ties up a big down payment and costs 2% to buy and 3% to sell. Homes usually gain value slowly; sometimes they fall.'],
    ['Does my home matter?', 'Yes. Better homes add health and happiness every week. Very low happiness makes work harder.'],
    ['What do landlords check?', 'Proof of income: your career stage. Nobody checks your gambling winnings.'],
  ];
  return (
    <div className="mx-auto max-w-[760px] px-5 py-7">
      <h1 className="text-[30px] font-bold">Guides</h1>
      {items.map(([q, a]) => <div key={q} className="mt-4 rounded-2xl bg-white p-5 shadow-sm"><div className="text-[17px] font-bold">{q}</div><p className="mt-1 font-sans text-[14px] text-black/65">{a}</p></div>)}
      <p className="mt-5 font-sans text-[13px]">Ready to look? <A to="/rent" go={go} className="font-semibold underline" style={{ color: C }}>Browse rentals</A></p>
    </div>
  );
}
