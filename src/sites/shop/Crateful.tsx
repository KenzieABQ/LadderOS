import { useMemo, useState } from 'react';
import { Package, Shirt, Laptop, Cpu, Headphones, Lamp, Search, Truck, Check, ShoppingBag, LifeBuoy, Star, CreditCard, Landmark, MemoryStick, HardDrive, MonitorSpeaker, Bike, Calculator, Stethoscope, PenTool, Wrench, Armchair, Coffee, Speaker, Monitor, Image as ImageIcon, BookOpen, Sprout } from '../iconsets/fa';
import { useGame } from '../../store/game';
import type { SiteProps } from '../types';
import type { GameState, Delivery } from '../../engine/types';
import { A, NotFound, usd } from '../kit';
import { CATALOG, CATALOG_BY_ID, type CatalogItem } from '../../config/catalog';
import { buyCatalog, openDispute } from '../../engine/shop';
import { fmtDate } from '../../engine/calendar';
import { seeded } from '../../engine/rng';
import { primary } from '../../engine/bank';
import { sfx } from '../../os/sound';
import { ReadMarker } from '../banks/Harborline';
import { Logos } from '../logos';
import { photo } from '../../assets/photos';

const C = '#e8590c';
const INK = '#1f2a37';

const DEPTS: { id: string; name: string; cats: string[]; icon: typeof Package; blurb: string }[] = [
  { id: 'clothing', name: 'Workwear', cats: ['clothing'], icon: Shirt, blurb: 'Dress for the job you want.' },
  { id: 'computers', name: 'Computers', cats: ['computer'], icon: Laptop, blurb: 'From refurbished to ridiculous.' },
  { id: 'parts', name: 'PC parts', cats: ['part'], icon: Cpu, blurb: 'Memory, storage, graphics, CPUs.' },
  { id: 'gear', name: 'Work gear', cats: ['equipment'], icon: Headphones, blurb: 'Tools that pay for themselves.' },
  { id: 'home', name: 'Home & office', cats: ['decor', 'furniture', 'electronics'], icon: Lamp, blurb: 'Make your room worth coming home to.' },
];

const ICON: Record<string, typeof Package> = {
  cl_smart: Shirt, cl_suit: Shirt, cl_exec: Shirt, pc_refurb: Laptop, pc_mid: Laptop, pc_pro: Monitor, pc_elite: MonitorSpeaker,
  pt_ram: MemoryStick, pt_ram2: MemoryStick, pt_ssd: HardDrive, pt_ssd2: HardDrive, pt_gpu: Cpu, pt_gpu2: Cpu, pt_cpu: Cpu,
  eq_headset: Headphones, eq_webcam: ImageIcon, eq_toolkit: Wrench, eq_tablet: PenTool, eq_stethoscope: Stethoscope, eq_calc: Calculator, eq_bike: Bike,
  dc_plant: Sprout, dc_lamp: Lamp, dc_desk: Armchair, dc_chair: Armchair, dc_poster: ImageIcon, dc_shelf: BookOpen, dc_speaker: Speaker, dc_monitor: Monitor, dc_coffee: Coffee,
};
const DEPT_PIC: Record<string, string> = { clothing: 'cl_suit', computers: 'pc_mid', parts: 'pt_gpu', gear: 'eq_headset', home: 'dc_desk' };
const TINT: Record<string, string> = { clothing: '#fde2cf', computer: '#dbe8ff', part: '#e3e0ff', equipment: '#d9f3e6', decor: '#fbe4ef', furniture: '#f3ead9', electronics: '#e0f0f7' };

function ProductArt({ c, size = 120 }: { c: CatalogItem; size?: number }) {
  const Icon = ICON[c.id] ?? Package;
  const src = photo(c.id);
  if (src) return <div className="overflow-hidden rounded-xl bg-[#f1efeb]" style={{ height: size }}><img src={src} alt={c.name} loading="lazy" className="h-full w-full object-cover" /></div>;
  return (
    <div className="flex items-center justify-center rounded-xl" style={{ background: TINT[c.category] ?? '#eee', height: size }}>
      <Icon size={size * 0.42} strokeWidth={1.4} color={INK} />
    </div>
  );
}

function rating(id: string) {
  const r = seeded('crateful', id);
  return { stars: Math.round((3.9 + r.float(0, 1.05)) * 10) / 10, count: r.int(18, 2400) };
}

const owned = (g: GameState, id: string) => g.items.some((i) => i.catalogId === id) || g.deliveries.some((d) => d.catalogId === id && ['ordered', 'shipped', 'out'].includes(d.status));

export function CratefulSite(p: SiteProps) {
  const { path, go, query } = p;
  const g = useGame((s) => s.game!);
  const parts = path.split('/').filter(Boolean);
  const [q, setQ] = useState(query.q ?? '');
  let page;
  if (path === '/') page = <Home g={g} go={go} />;
  else if (parts[0] === 'dept' && DEPTS.some((d) => d.id === parts[1])) page = <Dept id={parts[1]} g={g} go={go} />;
  else if (parts[0] === 'product' && CATALOG_BY_ID[parts[1]]) page = <Product c={CATALOG_BY_ID[parts[1]]} g={g} go={go} />;
  else if (path === '/search') page = <Results q={query.q ?? ''} g={g} go={go} />;
  else if (path === '/orders') page = <Orders g={g} go={go} />;
  else if (path === '/support') page = <Support g={g} go={go} />;
  else if (path === '/terms') page = <Terms />;
  else page = <NotFound go={go} home="/" brand="Crateful" color={C} />;
  const active = g.deliveries.filter((d) => d.seller === 'Crateful' && ['ordered', 'shipped', 'out'].includes(d.status)).length;
  return (
    <div className="min-h-full bg-[#f7f5f2] text-[#1f2a37]" style={{ fontFamily: 'var(--site-body)' }}>
      <header className="bg-[#1f2a37] text-white">
        <div className="mx-auto flex max-w-[1080px] items-center gap-5 px-5 py-3">
          <A to="/" go={go} className="flex items-center"><Logos.crateful /></A>
          <form className="flex flex-1 overflow-hidden rounded-md bg-white" onSubmit={(e) => { e.preventDefault(); go('/search?q=' + encodeURIComponent(q)); }}>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search suits, laptops, desks…" className="flex-1 px-3 py-2 text-[13.5px] text-black outline-none" />
            <button className="px-4" style={{ background: C }} aria-label="Search"><Search size={17} /></button>
          </form>
          <A to="/orders" go={go} className="flex items-center gap-1.5 text-[13px] font-semibold hover:underline"><Truck size={17} /> Orders{active ? <span className="rounded-full bg-white px-1.5 text-[11px] font-bold text-[#1f2a37]">{active}</span> : null}</A>
          <A to="/support" go={go} className="flex items-center gap-1.5 text-[13px] font-semibold hover:underline"><LifeBuoy size={17} /> Help</A>
        </div>
        <nav className="bg-[#2b3848]">
          <div className="mx-auto flex max-w-[1080px] gap-1 px-4 py-1.5 text-[13px]">
            {DEPTS.map((d) => <A key={d.id} to={'/dept/' + d.id} go={go} className={`rounded px-3 py-1 hover:bg-white/10 ${path === '/dept/' + d.id ? 'bg-white/15 font-semibold' : ''}`}>{d.name}</A>)}
          </div>
        </nav>
      </header>
      {page}
      <footer className="mt-10 border-t border-black/10 bg-white px-5 py-6 text-center text-[12px] text-black/55">
        Crateful · Free delivery in 1 to 3 days across Port Halden · <A to="/terms" go={go} className="underline">Returns & terms</A> · <A to="/support" go={go} className="underline">Customer support</A> · Selling used? Try <A to="swapyard.com" go={go} className="underline">Swapyard</A>
      </footer>
    </div>
  );
}

function Card({ c, g, go }: { c: CatalogItem; g: GameState; go: (u: string) => void }) {
  const r = rating(c.id);
  return (
    <A to={'/product/' + c.id} go={go} className="block rounded-xl bg-white p-3 shadow-sm transition hover:shadow-md">
      <ProductArt c={c} size={110} />
      <div className="mt-2.5 line-clamp-2 min-h-[38px] text-[13.5px] font-semibold leading-snug">{c.name}</div>
      <div className="mt-1 flex items-center gap-1 text-[11.5px] text-black/55"><Star size={12} fill="#f59f00" color="#f59f00" /> {r.stars} ({r.count.toLocaleString()})</div>
      <div className="mt-1 flex items-center justify-between">
        <span className="text-[17px] font-bold">${c.price.toLocaleString()}</span>
        {owned(g, c.id) && <span className="rounded bg-[#e6f6ec] px-1.5 py-0.5 text-[10.5px] font-bold text-[#1d7a46]">Owned</span>}
      </div>
    </A>
  );
}

function Home({ g, go }: { g: GameState; go: (u: string) => void }) {
  const picks = ['cl_smart', 'pc_refurb', 'eq_headset', 'dc_plant', 'pt_ram', 'eq_webcam', 'dc_desk', 'cl_suit'].map((id) => CATALOG_BY_ID[id]);
  return (
    <div className="mx-auto max-w-[1080px] px-5 py-6">
      <div className="flex min-h-[230px] items-center justify-between gap-6 overflow-hidden rounded-2xl px-8 py-7 text-white" style={{ background: `linear-gradient(110deg, ${C}, #f08c00)` }}>
        <div>
          <div className="text-[13px] font-bold uppercase tracking-wider opacity-85">Interview season</div>
          <div className="display mt-1 text-[34px] font-extrabold leading-tight">Look the part.<br />Get the part.</div>
          <div className="mt-2 max-w-[420px] text-[14px] opacity-90">Higher-level roles expect sharper outfits. A smart casual outfit is enough for most first jobs.</div>
          <button onClick={() => go('/dept/clothing')} className="mt-4 rounded-md bg-white px-4 py-2 text-[13.5px] font-bold" style={{ color: C }}>Shop workwear</button>
        </div>
        <div className="flex shrink-0 gap-3">
          {(['cl_suit', 'cl_smart', 'cl_exec'] as const).map((id, i) => (
            <A key={id} to={'/product/' + id} go={go} className="block w-[150px] rounded-xl bg-white p-2 text-[#1f2a37] shadow-lg" style={{ transform: `rotate(${[-3, 1.5, -1][i]}deg) translateY(${[6, -6, 4][i]}px)` }}>
              <img src={photo(id)} alt="" className="h-[130px] w-full rounded-lg object-cover" />
              <div className="mt-1.5 truncate text-[12px] font-semibold">{CATALOG_BY_ID[id].name}</div>
              <div className="text-[13px] font-bold" style={{ color: C }}>${CATALOG_BY_ID[id].price}</div>
            </A>
          ))}
        </div>
      </div>
      <h2 className="mb-3 mt-7 text-[18px] font-bold">Shop by department</h2>
      <div className="grid grid-cols-5 gap-3">
        {DEPTS.map((d) => (
          <A key={d.id} to={'/dept/' + d.id} go={go} className="overflow-hidden rounded-xl bg-white shadow-sm hover:shadow-md">
            <div className="h-[96px] bg-[#f1efeb]" style={{ background: `url(${photo(DEPT_PIC[d.id])}) center/cover` }} />
            <div className="p-3 pt-2.5"><div className="flex items-center gap-1.5 text-[14px] font-bold"><d.icon size={15} color={C} />{d.name}</div>
            <div className="text-[12px] text-black/55">{d.blurb}</div></div>
          </A>
        ))}
      </div>
      <h2 className="mb-3 mt-7 text-[18px] font-bold">Popular right now</h2>
      <div className="grid grid-cols-4 gap-3">{picks.map((c) => <Card key={c.id} c={c} g={g} go={go} />)}</div>
      <div className="mt-7 grid grid-cols-3 gap-3 text-[13px]">
        {[[Truck, 'Free delivery', '1 to 3 days, every order.'], [LifeBuoy, 'Wrong item? Full refund', 'Report it in Help, no questions asked.'], [CreditCard, 'Pay your way', 'Bank account or any credit card.']].map(([I, t, d]) => {
          const Icon = I as typeof Truck;
          return <div key={t as string} className="flex items-start gap-3 rounded-xl bg-white p-4 shadow-sm"><Icon size={20} color={C} /><div><div className="font-bold">{t as string}</div><div className="text-black/55">{d as string}</div></div></div>;
        })}
      </div>
    </div>
  );
}

function Dept({ id, g, go }: { id: string; g: GameState; go: (u: string) => void }) {
  const d = DEPTS.find((x) => x.id === id)!;
  const [sort, setSort] = useState<'price' | 'priceDesc' | 'name'>('price');
  const items = CATALOG.filter((c) => d.cats.includes(c.category)).sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : sort === 'price' ? a.price - b.price : b.price - a.price));
  return (
    <div className="mx-auto max-w-[1080px] px-5 py-6">
      <div className="mb-4 flex items-end justify-between">
        <div>
          <div className="text-[12px] text-black/50"><A to="/" go={go} className="hover:underline">Home</A> › {d.name}</div>
          <h1 className="text-[26px] font-extrabold">{d.name}</h1>
          <div className="text-[13.5px] text-black/60">{d.blurb} {items.length} products.</div>
        </div>
        <label className="text-[13px]">Sort{' '}
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="ml-1 rounded-md border border-black/15 bg-white px-2 py-1.5 text-black">
            <option value="price">Price: low to high</option>
            <option value="priceDesc">Price: high to low</option>
            <option value="name">Name</option>
          </select>
        </label>
      </div>
      <div className="grid grid-cols-4 gap-3">{items.map((c) => <Card key={c.id} c={c} g={g} go={go} />)}</div>
    </div>
  );
}

function Results({ q, g, go }: { q: string; g: GameState; go: (u: string) => void }) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const items = CATALOG.filter((c) => words.length && words.every((w) => `${c.name} ${c.desc} ${c.category} ${c.effect ?? ''}`.toLowerCase().includes(w)));
  return (
    <div className="mx-auto max-w-[1080px] px-5 py-6">
      <h1 className="mb-4 text-[20px] font-bold">{items.length} result{items.length === 1 ? '' : 's'} for “{q}”</h1>
      {items.length ? <div className="grid grid-cols-4 gap-3">{items.map((c) => <Card key={c.id} c={c} g={g} go={go} />)}</div> : <div className="rounded-xl bg-white p-8 text-center text-[14px] text-black/60">Nothing matched. Try “suit”, “laptop”, “desk” or browse a department above.</div>}
    </div>
  );
}

const PERKS: Record<string, string> = {
  clothing: 'Interviewers notice. Roles at a higher dress level lose points if you are underdressed.',
  computer: 'Your computer tier unlocks better software and some higher-level jobs. Browsing gets faster too.',
  part: 'Upgrades add to your current machine. Check System Monitor after it arrives.',
  equipment: 'Equipment bonuses apply automatically once delivered.',
  decor: 'Decor makes your room nicer: a little happiness every week.',
  furniture: 'Furniture helps health and focus over time.',
  electronics: 'Electronics bonuses apply automatically once delivered.',
};

function Product({ c, g, go }: { c: CatalogItem; g: GameState; go: (u: string) => void }) {
  const act = useGame((s) => s.act);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [method, setMethod] = useState<'bank' | 'card'>('bank');
  const r = rating(c.id);
  const reviews = useMemo(() => {
    const rr = seeded('crateful-rev', c.id);
    const lines = ['Exactly as described. Arrived a day early.', 'Good value for the price.', 'Solid. Would buy again.', 'Packaging was a bit beaten up but the item was fine.', 'Made a real difference to my work days.', 'Not luxury, but it does the job.'];
    return rr.sample(lines, 3).map((t) => ({ t, n: rr.pick(['Mira', 'Tobias', 'Ines', 'Kwame', 'Lena', 'Ravi', 'Jun']) + ' ' + rr.pick(['A.', 'B.', 'K.', 'M.', 'S.']), s: rr.int(3, 5) }));
  }, [c.id]);
  const card = g.cards.find((x) => x.limit - x.balance >= c.price);
  const own = owned(g, c.id);
  const unique = c.category === 'clothing' || !!c.room;
  const buy = () => {
    const res = act((s) => buyCatalog(s, c.id, method === 'card'));
    setMsg({ ok: res.ok, text: res.message });
    sfx(res.ok ? 'coin' : 'bad');
  };
  const dept = DEPTS.find((d) => d.cats.includes(c.category))!;
  return (
    <div className="mx-auto max-w-[1080px] px-5 py-6">
      <div className="mb-3 text-[12px] text-black/50"><A to="/" go={go} className="hover:underline">Home</A> › <A to={'/dept/' + dept.id} go={go} className="hover:underline">{dept.name}</A> › {c.name}</div>
      <div className="grid grid-cols-[1fr_1fr_300px] gap-6">
        <ProductArt c={c} size={320} />
        <div>
          <h1 className="text-[24px] font-extrabold leading-tight">{c.name}</h1>
          <div className="mt-1 flex items-center gap-1 text-[13px] text-black/60"><Star size={14} fill="#f59f00" color="#f59f00" /> {r.stars} · {r.count.toLocaleString()} ratings</div>
          <p className="mt-3 text-[14.5px]">{c.desc}</p>
          {c.effect && <div className="mt-3 rounded-lg bg-[#fff4e6] px-3 py-2 text-[13px]"><b>In-game effect:</b> {c.effect}</div>}
          <p className="mt-3 text-[13px] text-black/60">{PERKS[c.category]}</p>
          <h3 className="mt-6 text-[15px] font-bold">Reviews</h3>
          {reviews.map((x, i) => (
            <div key={i} className="mt-2 border-b border-black/5 pb-2 text-[13px]">
              <div className="flex items-center gap-1">{Array.from({ length: 5 }, (_, k) => <Star key={k} size={11} fill={k < x.s ? '#f59f00' : 'none'} color="#f59f00" />)} <b className="ml-1">{x.n}</b></div>
              <div className="text-black/70">{x.t}</div>
            </div>
          ))}
        </div>
        <div className="h-fit rounded-xl bg-white p-4 shadow-sm">
          <div className="text-[28px] font-extrabold">${c.price.toLocaleString()}</div>
          <div className="mt-1 flex items-center gap-1.5 text-[12.5px] text-[#1d7a46]"><Truck size={14} /> Free delivery in 1 to 3 days</div>
          {own && unique ? (
            <div className="mt-4 flex items-center gap-2 rounded-lg bg-[#e6f6ec] px-3 py-2 text-[13px] font-semibold text-[#1d7a46]"><Check size={16} /> You already own this or it is on the way.</div>
          ) : (
            <>
              <div className="mt-4 text-[12px] font-bold uppercase tracking-wide text-black/50">Pay with</div>
              <label className="mt-1.5 flex cursor-pointer items-center gap-2 rounded-lg border border-black/10 px-3 py-2 text-[13px]">
                <input type="radio" checked={method === 'bank'} onChange={() => setMethod('bank')} /> <Landmark size={15} /> Bank account <span className="ml-auto text-black/50">{usd(primary(g).balance)}</span>
              </label>
              <label className={`mt-1.5 flex items-center gap-2 rounded-lg border border-black/10 px-3 py-2 text-[13px] ${card ? 'cursor-pointer' : 'opacity-50'}`}>
                <input type="radio" disabled={!card} checked={method === 'card'} onChange={() => setMethod('card')} /> <CreditCard size={15} /> {card ? 'Credit card' : 'Credit card (none with room)'}
              </label>
              {method === 'card' && <div className="mt-1 text-[11.5px] text-black/55">Card balances charge interest if you don’t pay them off on time.</div>}
              <button onClick={buy} className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-[14px] font-bold text-white" style={{ background: C }}><ShoppingBag size={16} /> Buy now</button>
            </>
          )}
          {msg && <div className={`mt-3 rounded-lg px-3 py-2 text-[12.5px] font-semibold ${msg.ok ? 'bg-[#e6f6ec] text-[#1d7a46]' : 'bg-[#ffe8e8] text-[#b42318]'}`}>{msg.text} {msg.ok && <A to="/orders" go={go} className="underline">Track order</A>}</div>}
          <div className="mt-3 text-[11.5px] text-black/45">Sold and shipped by Crateful. Wrong item? Full refund through Help.</div>
        </div>
      </div>
    </div>
  );
}

const STEPS: Delivery['status'][] = ['ordered', 'shipped', 'out', 'delivered'];
const LABEL: Record<Delivery['status'], string> = { ordered: 'Ordered', shipped: 'Shipped', out: 'Out for delivery', delivered: 'Delivered', lost: 'Lost in transit', wrong: 'Wrong item delivered', refunded: 'Refunded' };

function Orders({ g, go }: { g: GameState; go: (u: string) => void }) {
  const orders = g.deliveries.filter((d) => d.seller === 'Crateful').slice().reverse();
  return (
    <div className="mx-auto max-w-[860px] px-5 py-6">
      <h1 className="mb-4 text-[24px] font-extrabold">Your orders</h1>
      {!orders.length && <div className="rounded-xl bg-white p-8 text-center text-[14px] text-black/60">No orders yet. <A to="/" go={go} className="font-semibold underline" style={{ color: C }}>Start shopping</A></div>}
      <div className="space-y-3">
        {orders.map((d) => {
          const c = CATALOG_BY_ID[d.catalogId];
          const step = STEPS.indexOf(d.status);
          return (
            <div key={d.id} className="rounded-xl bg-white p-4 shadow-sm">
              <div className="flex items-center gap-4">
                {c && <div className="w-[70px]"><ProductArt c={c} size={60} /></div>}
                <div className="flex-1">
                  <div className="text-[14.5px] font-bold">{d.itemName}</div>
                  <div className="text-[12.5px] text-black/55">Order {d.id.toUpperCase()} · placed {fmtDate(d.orderDay)} · ${d.price.toLocaleString()}</div>
                </div>
                <div className={`text-[13px] font-bold ${d.status === 'wrong' || d.status === 'lost' ? 'text-[#b42318]' : d.status === 'delivered' || d.status === 'refunded' ? 'text-[#1d7a46]' : ''}`}>{LABEL[d.status]}</div>
              </div>
              {step >= 0 && (
                <div className="mt-3 flex items-center gap-1">
                  {STEPS.map((st, i) => (
                    <div key={st} className="flex flex-1 flex-col gap-1">
                      <div className="h-1.5 rounded-full" style={{ background: i <= step ? C : '#e5e7eb' }} />
                      <div className={`text-[11px] ${i <= step ? 'font-semibold' : 'text-black/40'}`}>{LABEL[st]}{st === 'delivered' && step < 3 ? ` · ${fmtDate(d.etaDay)}` : ''}</div>
                    </div>
                  ))}
                </div>
              )}
              {d.status === 'wrong' && <div className="mt-3 flex items-center justify-between rounded-lg bg-[#fff4e6] px-3 py-2 text-[13px]">You received {d.wrongItem}. <A to="/support" go={go} className="font-bold underline" style={{ color: C }}>Get a refund</A></div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Support({ g, go }: { g: GameState; go: (u: string) => void }) {
  const act = useGame((s) => s.act);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const problems = g.deliveries.filter((d) => d.seller === 'Crateful' && (d.status === 'wrong' || d.status === 'lost'));
  const faq: [string, string][] = [
    ['When will my order arrive?', 'Every order arrives in 1 to 3 days. Track it under Orders.'],
    ['Can I return something?', 'Items you no longer want can be resold on Swapyard. Crateful refunds wrong or missing deliveries in full.'],
    ['Do clothes help in interviews?', 'Yes. Each job has a dress level. Being underdressed costs interview points.'],
    ['How do PC parts work?', 'Parts add to the computer you own. Your computer tier is shown in System Monitor and Control Panel › About.'],
  ];
  return (
    <div className="mx-auto max-w-[860px] px-5 py-6">
      <h1 className="text-[24px] font-extrabold">Customer support</h1>
      <p className="mb-4 text-[13.5px] text-black/60">Most problems are solved in one click.</p>
      {msg && <div className={`mb-3 rounded-lg px-3 py-2 text-[13px] font-semibold ${msg.ok ? 'bg-[#e6f6ec] text-[#1d7a46]' : 'bg-[#ffe8e8] text-[#b42318]'}`}>{msg.text}</div>}
      <div className="rounded-xl bg-white p-4 shadow-sm">
        <div className="mb-2 text-[15px] font-bold">Problems with an order</div>
        {!problems.length && <div className="text-[13px] text-black/55">No problem orders. Everything you ordered arrived correctly.</div>}
        {problems.map((d) => (
          <div key={d.id} className="flex items-center gap-3 border-t border-black/5 py-2.5 text-[13px]">
            <div className="flex-1"><b>{d.itemName}</b> · {LABEL[d.status]}{d.wrongItem ? `: you got ${d.wrongItem}` : ''}</div>
            <button onClick={() => { const r = act((s) => openDispute(s, d.id)); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'coin' : 'bad'); }} className="rounded-md px-3 py-1.5 font-bold text-white" style={{ background: C }}>Request refund</button>
          </div>
        ))}
      </div>
      <h2 className="mb-2 mt-6 text-[16px] font-bold">Frequently asked</h2>
      {faq.map(([q, a]) => <details key={q} className="mb-2 rounded-lg bg-white px-4 py-3 shadow-sm"><summary className="cursor-pointer text-[13.5px] font-semibold">{q}</summary><p className="mt-2 text-[13px] text-black/65">{a}</p></details>)}
      <div className="mt-4 text-[12.5px] text-black/55">Bought from a private seller? Crateful can’t help with those: use <A to="swapyard.com/orders" go={go} className="underline">Swapyard disputes</A>.</div>
    </div>
  );
}

function Terms() {
  const act = useGame((s) => s.act);
  return (
    <div className="mx-auto max-w-[760px] px-5 py-6 text-[13.5px] leading-relaxed">
      <h1 className="mb-3 text-[24px] font-extrabold">Returns, delivery and terms</h1>
      <p><b>1. Delivery.</b> Orders ship within one working day and arrive within three.</p>
      <p className="mt-2"><b>2. Wrong or missing items.</b> If we send the wrong item, we refund the full price and you keep what you received.</p>
      <p className="mt-2"><b>3. Payment.</b> We accept bank payments and credit cards. Card purchases are subject to your card’s interest rate.</p>
      <p className="mt-2"><b>4. Pricing.</b> Prices are fixed and the same for everyone. We do not run fake countdown sales.</p>
      <p className="mt-2"><b>5. Resale.</b> You may resell anything you buy. Used goods typically sell for about 55–60% of the new price.</p>
      <p className="mt-2"><b>6. Your data.</b> Crateful never asks for passwords from other sites. If an email claiming to be us does, it is a scam: report it.</p>
      <ReadMarker onSeen={() => act((s) => { s.flags.readTerms_crateful = true; }, { quiet: true })} />
    </div>
  );
}
