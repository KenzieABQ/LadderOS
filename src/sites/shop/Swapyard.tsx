import { useMemo, useState } from 'react';
import { Repeat, Search, ShieldCheck, ShieldAlert, Gavel, Star, Tag, Package, AlertTriangle, MessageCircle, Camera, Gamepad2, Disc3, Lamp, Layers, Watch, Bike, Music, BookOpen, Armchair, Laptop } from '../iconsets/bs';
import { useGame } from '../../store/game';
import type { SiteProps } from '../types';
import type { GameState, Delivery } from '../../engine/types';
import { A, AuthBox, NotFound, usd } from '../kit';
import { COLLECTIBLES } from '../../config/catalog';
import { flipDiminish } from '../../config/economy';
import { marketListings, marketListingsFor, buyMarket, haggle, placeBid, sellItem, openDispute, PROTECT_FEE, type MarketListing } from '../../engine/shop';
import { recentCount } from '../../engine/work';
import { fmtDate } from '../../engine/calendar';
import { seeded } from '../../engine/rng';
import { primary } from '../../engine/bank';
import { sfx } from '../../os/sound';
import { ReadMarker } from '../banks/Harborline';
import { Logos } from '../logos';
import { photo } from '../../assets/photos';

const C = '#0f766e';
const Y = '#facc15';
const FAM_ICON: Record<string, typeof Camera> = {
  'Vintage camera': Camera, 'Retro console': Gamepad2, 'Vinyl record': Disc3, 'Designer lamp': Lamp, 'Trading card lot': Layers, 'Mechanical watch': Watch,
  'Road bike': Bike, Synthesizer: Music, 'First-edition novel': BookOpen, 'Mid-century chair': Armchair,
};
const HUE: Record<string, string> = { 'Vintage camera': '#fde68a', 'Retro console': '#c7d2fe', 'Vinyl record': '#fbcfe8', 'Designer lamp': '#fed7aa', 'Trading card lot': '#bbf7d0', 'Mechanical watch': '#e5e7eb', 'Road bike': '#bae6fd', Synthesizer: '#ddd6fe', 'First-edition novel': '#fef3c7', 'Mid-century chair': '#d9f99d' };

const FAM_PHOTO: Record<string, string> = {
  'Vintage camera': 'col_camera', 'Retro console': 'col_console', 'Designer lamp': 'col_lamp', 'Mechanical watch': 'col_watch',
  'Road bike': 'col_bike', Synthesizer: 'col_synth', 'First-edition novel': 'col_novel', 'Mid-century chair': 'col_chair',
};

function Art({ l, size = 120 }: { l: Pick<MarketListing, 'family' | 'id'>; size?: number }) {
  const Icon = FAM_ICON[l.family] ?? Laptop;
  const r = seeded('sy-art', l.id);
  const src = FAM_PHOTO[l.family] ? photo(FAM_PHOTO[l.family]) : undefined;
  if (src) {
    // Second-hand listings are shot by their sellers: each one is framed, lit and warmed a little differently.
    const fx = r.int(20, 80), fy = r.int(25, 75), zoom = 1 + r.int(0, 30) / 100;
    const filter = `brightness(${0.92 + r.int(0, 14) / 100}) saturate(${0.85 + r.int(0, 30) / 100}) sepia(${r.int(0, 18) / 100})`;
    return (
      <div className="relative overflow-hidden rounded-lg bg-[#e2e8f0]" style={{ height: size }}>
        <img src={src} alt={l.family} loading="lazy" className="h-full w-full object-cover" style={{ objectPosition: `${fx}% ${fy}%`, transform: `scale(${zoom}) rotate(${r.int(-2, 2)}deg)`, filter }} />
      </div>
    );
  }
  return (
    <div className="relative flex items-center justify-center overflow-hidden rounded-lg" style={{ background: HUE[l.family] ?? '#e2e8f0', height: size }}>
      <div className="absolute rounded-full bg-white/40" style={{ width: size * 0.9, height: size * 0.9, left: r.int(-20, 40), top: r.int(-30, 20) }} />
      <Icon size={size * 0.45} strokeWidth={1.3} className="relative" style={{ transform: `rotate(${r.int(-8, 8)}deg)` }} />
    </div>
  );
}

function findListing(g: GameState, id: string): MarketListing | undefined {
  const m = /^s[yg](\d+)_/.exec(id);
  if (!m) return undefined;
  return marketListingsFor(g, Number(m[1])).find((x) => x.id === id);
}

export function SwapyardSite(p: SiteProps) {
  const { path, go, query, session } = p;
  const g = useGame((s) => s.game!);
  const parts = path.split('/').filter(Boolean);
  const [q, setQ] = useState(query.q ?? '');
  const needsAuth = ['/sell', '/orders'].includes(path);
  let page;
  if (needsAuth && !session) page = <div className="mx-auto max-w-[420px] px-5 py-10"><div className="rounded-xl bg-white p-6 shadow"><AuthBox p={p} brand="Swapyard" color={C} initial={g.siteAccounts['swapyard.com'] ? 'signin' : 'signup'} /></div></div>;
  else if (path === '/') page = <Browse g={g} go={go} query={query} />;
  else if (parts[0] === 'item' && parts[1]) page = <Item g={g} id={parts[1]} p={p} />;
  else if (parts[0] === 'seller' && parts[1]) page = <Seller name={decodeURIComponent(parts[1])} g={g} go={go} />;
  else if (path === '/sell') page = <Sell g={g} />;
  else if (path === '/orders') page = <Orders g={g} go={go} />;
  else if (path === '/safety') page = <Safety go={go} />;
  else if (path === '/terms') page = <Terms />;
  else page = <NotFound go={go} home="/" brand="Swapyard" color={C} />;
  return (
    <div className="min-h-full bg-[#f1f5f4] text-[#0b1f1c]" style={{ fontFamily: 'var(--site-body)' }}>
      <header className="border-b-4" style={{ background: C, borderColor: Y }}>
        <div className="mx-auto flex max-w-[1080px] items-center gap-5 px-5 py-3 text-white">
          <A to="/" go={go} className="flex items-center"><Logos.swapyard /></A>
          <form className="flex flex-1 overflow-hidden rounded-full bg-white" onSubmit={(e) => { e.preventDefault(); go('/?q=' + encodeURIComponent(q)); }}>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search second-hand finds" className="flex-1 px-4 py-2 text-[13px] text-black outline-none" />
            <button className="px-4 text-[#0f766e]" aria-label="Search"><Search size={17} /></button>
          </form>
          <A to="/sell" go={go} className="rounded-full px-4 py-1.5 text-[13px] font-bold text-[#0b1f1c]" style={{ background: Y }}>Sell</A>
          <A to="/orders" go={go} className="text-[13px] hover:underline">My orders</A>
          {session ? <button className="text-[12px] opacity-80 hover:underline" onClick={() => p.setSession(null)}>Sign out {session}</button> : <A to="/orders" go={go} className="text-[12px] opacity-80 hover:underline">Sign in</A>}
        </div>
      </header>
      {page}
      <footer className="mt-8 px-5 py-6 text-center text-[11.5px] text-black/50">Swapyard · people selling to people · <A to="/safety" go={go} className="underline">Stay safe</A> · <A to="/terms" go={go} className="underline">Terms</A> · New goods? <A to="crateful.shop" go={go} className="underline">Crateful</A></footer>
    </div>
  );
}

function ListingCard({ l, g, go }: { l: MarketListing; g: GameState; go: (u: string) => void }) {
  const bought = !!g.flags['bought_' + l.id];
  const myBid = Number(g.flags['bid_' + l.id] || 0);
  return (
    <A to={'/item/' + l.id} go={go} className="block rounded-xl bg-white p-2.5 shadow-sm hover:shadow-md">
      <Art l={l} size={120} />
      <div className="mt-2 line-clamp-1 text-[13px] font-semibold">{l.title}</div>
      <div className="flex items-center justify-between">
        <span className="text-[16px] font-bold">${l.price}</span>
        {l.auction ? <span className="flex items-center gap-1 rounded bg-[#fef9c3] px-1.5 py-0.5 text-[10.5px] font-bold"><Gavel size={11} /> {l.bids} bids</span> : <span className="text-[10.5px] text-black/50">{l.condition}</span>}
      </div>
      <div className="mt-0.5 flex items-center gap-1 text-[11px] text-black/55"><Star size={11} fill="#f59e0b" color="#f59e0b" /> {l.rating.toFixed(1)} · {l.reviews} reviews · {l.seller}</div>
      {(bought || myBid > 0) && <div className="mt-1 text-[11px] font-bold" style={{ color: C }}>{bought ? 'Bought' : `Your bid $${myBid}`}</div>}
    </A>
  );
}

function Browse({ g, go, query }: { g: GameState; go: (u: string) => void; query: Record<string, string> }) {
  const all = marketListings(g);
  const cat = query.cat ?? '';
  const words = (query.q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  const [mode, setMode] = useState<'all' | 'buy' | 'auction'>('all');
  const [sort, setSort] = useState<'new' | 'low' | 'high'>('new');
  let items = all.filter((l) => (!cat || (cat === 'gear' ? !!l.catalogId : l.family === cat)) && words.every((w) => `${l.title} ${l.desc} ${l.family}`.toLowerCase().includes(w)));
  if (mode === 'buy') items = items.filter((l) => !l.auction);
  if (mode === 'auction') items = items.filter((l) => l.auction);
  if (sort === 'low') items = [...items].sort((a, b) => a.price - b.price);
  if (sort === 'high') items = [...items].sort((a, b) => b.price - a.price);
  const cats = [...COLLECTIBLES.map((c) => c.family), 'gear'];
  return (
    <div className="mx-auto grid max-w-[1080px] grid-cols-[200px_1fr] gap-5 px-5 py-6">
      <aside className="text-[13px]">
        <div className="mb-2 font-bold">Categories</div>
        <A to="/" go={go} className={`block rounded px-2 py-1 ${!cat ? 'bg-white font-bold' : 'hover:bg-white/60'}`}>Everything</A>
        {cats.map((c) => <A key={c} to={'/?cat=' + encodeURIComponent(c)} go={go} className={`block rounded px-2 py-1 ${cat === c ? 'bg-white font-bold' : 'hover:bg-white/60'}`}>{c === 'gear' ? 'Used gear & electronics' : c + 's'}</A>)}
        <div className="mt-5 rounded-xl bg-white p-3 text-[12px] leading-relaxed shadow-sm">
          <div className="mb-1 flex items-center gap-1 font-bold"><ShieldCheck size={14} color={C} /> Flipper’s tip</div>
          Underpriced listings from sellers with many good reviews are your best buys. Resell what you buy under Sell. Flooding the market in one week lowers what buyers pay.
        </div>
      </aside>
      <div>
        <div className="mb-3 flex items-center gap-2 text-[12.5px]">
          <div className="flex overflow-hidden rounded-full bg-white shadow-sm">
            {(['all', 'buy', 'auction'] as const).map((m) => <button key={m} onClick={() => setMode(m)} className={`px-3 py-1.5 ${mode === m ? 'text-white' : ''}`} style={mode === m ? { background: C } : undefined}>{m === 'all' ? 'All' : m === 'buy' ? 'Buy now' : 'Auctions'}</button>)}
          </div>
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="rounded-full border border-black/10 bg-white px-3 py-1.5 text-black">
            <option value="new">Newest</option><option value="low">Lowest price</option><option value="high">Highest price</option>
          </select>
          <span className="ml-auto text-black/55">{items.length} listings · new listings every day</span>
        </div>
        {items.length ? <div className="grid grid-cols-4 gap-3">{items.map((l) => <ListingCard key={l.id} l={l} g={g} go={go} />)}</div> : <div className="rounded-xl bg-white p-8 text-center text-[13.5px] text-black/60">No listings match. New ones appear tomorrow.</div>}
      </div>
    </div>
  );
}

function Item({ g, id, p }: { g: GameState; id: string; p: SiteProps }) {
  const { go, session } = p;
  const act = useGame((s) => s.act);
  const l = findListing(g, id);
  const [offer, setOffer] = useState('');
  const [bid, setBid] = useState('');
  const [chat, setChat] = useState<{ me: boolean; text: string }[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (!l) return <NotFound go={go} home="/" brand="Swapyard" color={C} />;
  const ended = !l.id.startsWith(`sy${g.time.day}_`) && !l.id.startsWith(`sg${g.time.day}_`);
  const deal = Number(g.flags['deal_' + l.id] || 0) || l.price;
  const bought = !!g.flags['bought_' + l.id];
  const myBid = Number(g.flags['bid_' + l.id] || 0);
  const fee = Math.round(deal * PROTECT_FEE * 100) / 100;
  const buy = (protectedPay: boolean) => {
    const r = act((s) => buyMarket(s, l.id, deal, protectedPay));
    setMsg({ ok: r.ok, text: r.message });
    sfx(r.ok ? 'coin' : 'bad');
  };
  const sendOffer = () => {
    const n = Math.round(Number(offer));
    if (!(n > 0)) return;
    setChat((c) => [...c, { me: true, text: `Would you take $${n}?` }]);
    const r = act((s) => haggle(s, l.id, n), { quiet: true });
    setChat((c) => [...c, { me: false, text: r.message.replace(/^[^:]+: /, '') }]);
    setOffer('');
  };
  return (
    <div className="mx-auto max-w-[1080px] px-5 py-6">
      <div className="mb-3 text-[12px] text-black/50"><A to="/" go={go} className="hover:underline">Swapyard</A> › <A to={'/?cat=' + encodeURIComponent(l.catalogId ? 'gear' : l.family)} go={go} className="hover:underline">{l.catalogId ? 'Used gear' : l.family + 's'}</A></div>
      <div className="grid grid-cols-[1fr_360px] gap-6">
        <div>
          <Art l={l} size={340} />
          <h1 className="mt-4 text-[22px] font-bold">{l.title}</h1>
          <div className="mt-1 text-[13px] text-black/60">Condition: {l.condition} · listed {fmtDate(Number(/\d+/.exec(l.id)![0]))}</div>
          <p className="mt-3 rounded-lg bg-white p-4 text-[14px] shadow-sm">{l.desc}</p>
          <div className="mt-3 text-[12.5px] text-black/55">Similar items sold recently: about <b>${Math.round(l.value * 0.9)}–${Math.round(l.value * 1.1)}</b>. Prices vary by condition.</div>
        </div>
        <div className="space-y-3">
          <div className="rounded-xl bg-white p-4 shadow-sm">
            <A to={'/seller/' + encodeURIComponent(l.seller)} go={go} className="flex items-center gap-2 text-[14px] font-bold hover:underline"><span className="flex h-8 w-8 items-center justify-center rounded-full text-white" style={{ background: C }}>{l.seller[0].toUpperCase()}</span>{l.seller}</A>
            <div className="mt-1 flex items-center gap-1 text-[12.5px] text-black/60"><Star size={12} fill="#f59e0b" color="#f59e0b" /> {l.rating.toFixed(1)} from {l.reviews} reviews</div>
            {l.reviews < 4 && <div className="mt-2 flex items-center gap-1.5 rounded-md bg-[#fff7ed] px-2 py-1.5 text-[12px] text-[#9a3412]"><AlertTriangle size={13} /> New seller with few reviews</div>}
          </div>
          <div className="rounded-xl bg-white p-4 shadow-sm">
            {ended ? <div className="text-[13.5px] text-black/60">This listing has ended.</div> : bought ? <div className="text-[13.5px] font-semibold" style={{ color: C }}>You bought this. <A to="/orders" go={go} className="underline">Track it</A></div> : !session ? (
              <div className="text-[13.5px]"><A to="/orders" go={go} className="font-bold underline" style={{ color: C }}>Sign in</A> to buy, bid or message the seller.</div>
            ) : l.auction ? (
              <>
                <div className="flex items-center gap-1.5 text-[13px] font-bold"><Gavel size={15} /> Auction · ends {fmtDate(l.endsDay)}</div>
                <div className="mt-1 text-[26px] font-bold">${l.price}<span className="ml-2 text-[12px] font-normal text-black/50">current bid · {l.bids} bids</span></div>
                {myBid > 0 && <div className="text-[12.5px] font-semibold" style={{ color: C }}>Your maximum bid: ${myBid}</div>}
                <div className="mt-2 flex gap-2">
                  <input value={bid} onChange={(e) => setBid(e.target.value.replace(/[^0-9]/g, ''))} placeholder={`$${Math.round(l.price * 1.05)} or more`} className="w-full rounded-md border border-black/15 px-3 py-2 text-[13px]" />
                  <button onClick={() => { const r = act((s) => placeBid(s, l.id, Number(bid))); setMsg({ ok: r.ok, text: r.message }); }} className="rounded-md px-4 text-[13px] font-bold text-white" style={{ background: C }}>Bid</button>
                </div>
                <div className="mt-2 text-[11.5px] text-black/55">Enter the most you would pay. You pay $1 over the next-highest bid. Auction payments always go through Swapyard Protect.</div>
              </>
            ) : (
              <>
                <div className="text-[26px] font-bold">${deal}{deal !== l.price && <span className="ml-2 text-[14px] font-normal text-black/40 line-through">${l.price}</span>}</div>
                <button onClick={() => buy(true)} className="mt-2 flex w-full items-center justify-center gap-2 rounded-md py-2.5 text-[13.5px] font-bold text-white" style={{ background: C }}><ShieldCheck size={16} /> Buy with Protect · {usd(deal + fee)}</button>
                <div className="mt-1 text-[11.5px] text-black/55">Includes {Math.round(PROTECT_FEE * 100)}% buyer protection. Disputes on protected orders are usually won.</div>
                <button onClick={() => buy(false)} className="mt-2 flex w-full items-center justify-center gap-2 rounded-md border border-black/15 py-2 text-[13px] font-semibold"><ShieldAlert size={15} /> Pay seller by bank transfer · {usd(deal)}</button>
                <div className="mt-1 text-[11.5px] text-black/55">No protection. If the item never arrives, getting money back is hard.</div>
                <div className="mt-2 text-[11.5px] text-black/45">Main account: {usd(primary(g).balance)}</div>
              </>
            )}
            {msg && <div className={`mt-3 rounded-md px-3 py-2 text-[12.5px] font-semibold ${msg.ok ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fee2e2] text-[#991b1b]'}`}>{msg.text}</div>}
          </div>
          {session && !ended && !bought && !l.auction && (
            <div className="rounded-xl bg-white p-4 shadow-sm">
              <div className="mb-2 flex items-center gap-1.5 text-[13.5px] font-bold"><MessageCircle size={15} /> Make an offer</div>
              <div className="max-h-[160px] space-y-1.5 overflow-auto">
                {chat.map((m, i) => <div key={i} className={`w-fit max-w-[85%] rounded-xl px-3 py-1.5 text-[12.5px] ${m.me ? 'ml-auto text-white' : 'bg-[#eef2f1]'}`} style={m.me ? { background: C } : undefined}>{m.text}</div>)}
              </div>
              <div className="mt-2 flex gap-2">
                <input value={offer} onChange={(e) => setOffer(e.target.value.replace(/[^0-9]/g, ''))} onKeyDown={(e) => e.key === 'Enter' && sendOffer()} placeholder="Your offer in $" className="w-full rounded-md border border-black/15 px-3 py-2 text-[13px]" />
                <button onClick={sendOffer} className="rounded-md px-3 text-[13px] font-bold text-white" style={{ background: C }}>Send</button>
              </div>
              <div className="mt-1.5 text-[11.5px] text-black/50">Sellers answer up to three offers. An agreed price is kept for checkout. Negotiation skill helps.</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Seller({ name, g, go }: { name: string; g: GameState; go: (u: string) => void }) {
  const mine = marketListings(g).filter((l) => l.seller === name);
  const r = seeded('seller', name);
  const since = r.int(1, 9);
  const reviews = useMemo(() => {
    const rr = seeded('seller-rev', name);
    const good = ['Fast shipping, as described.', 'Great communication!', 'Item even better than the photos.', 'Would buy from again.'];
    const bad = ['Never received it. Seller stopped replying.', 'Asked me to pay outside Swapyard.', 'Item was not as described.'];
    const scammy = mine.some((l) => l.scam);
    return rr.sample(scammy ? [...bad, good[0]] : good, 3);
  }, [name, mine]);
  return (
    <div className="mx-auto max-w-[860px] px-5 py-6">
      <div className="flex items-center gap-3"><span className="flex h-12 w-12 items-center justify-center rounded-full text-[20px] font-bold text-white" style={{ background: C }}>{name[0].toUpperCase()}</span><div><h1 className="text-[22px] font-bold">{name}</h1><div className="text-[12.5px] text-black/55">Member for {since} year{since > 1 ? 's' : ''}</div></div></div>
      <h2 className="mb-2 mt-5 text-[15px] font-bold">Recent reviews</h2>
      {reviews.map((t) => <div key={t} className="mb-2 rounded-lg bg-white px-4 py-2.5 text-[13px] shadow-sm">“{t}”</div>)}
      <h2 className="mb-2 mt-5 text-[15px] font-bold">Listings today</h2>
      {mine.length ? <div className="grid grid-cols-4 gap-3">{mine.map((l) => <ListingCard key={l.id} l={l} g={g} go={go} />)}</div> : <div className="text-[13px] text-black/55">Nothing listed today.</div>}
    </div>
  );
}

function Sell({ g }: { g: GameState }) {
  const act = useGame((s) => s.act);
  const [asks, setAsks] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const items = g.items;
  const recent = recentCount(g.stats.flipLog, g.time.day);
  const mult = flipDiminish(recent);
  return (
    <div className="mx-auto max-w-[860px] px-5 py-6">
      <h1 className="text-[24px] font-bold">Sell your stuff</h1>
      <p className="mb-3 text-[13.5px] text-black/60">Buyers pay up to about what an item is worth. Ask too much and nobody bites. Swapyard keeps 5%.</p>
      <div className={`mb-4 rounded-lg px-4 py-2.5 text-[12.5px] ${mult < 1 ? 'bg-[#fff7ed] text-[#9a3412]' : 'bg-white text-black/60'}`}>
        {recent} collectible{recent === 1 ? '' : 's'} sold in the last 7 days. {mult < 1 ? `Buyers are getting scarce: collectible offers are at about ${Math.round((mult + (1 - mult) * 0.4) * 100)}% of normal this week.` : 'Buyers are keen right now.'}
      </div>
      {msg && <div className={`mb-3 rounded-md px-3 py-2 text-[13px] font-semibold ${msg.ok ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fee2e2] text-[#991b1b]'}`}>{msg.text}</div>}
      {!items.length && <div className="rounded-xl bg-white p-8 text-center text-[13.5px] text-black/60">You don’t own anything to sell yet.</div>}
      <div className="space-y-2">
        {items.map((it) => {
          const ask = asks[it.id] ?? String(Math.round(it.value));
          return (
            <div key={it.id} className="flex items-center gap-4 rounded-xl bg-white p-3 shadow-sm">
              <div className="w-[64px]"><Art l={{ family: it.category === 'collectible' ? it.catalogId.split(':')[1] ?? '' : '', id: it.id }} size={56} /></div>
              <div className="flex-1">
                <div className="text-[14px] font-semibold">{it.name}</div>
                <div className="text-[12px] text-black/55">Paid ${Math.round(it.boughtFor)} · worth about ${Math.round(it.value)} · condition {Math.round(it.condition * 100)}%</div>
              </div>
              <div className="flex items-center gap-1 text-[13px]"><Tag size={14} /> $<input value={ask} onChange={(e) => setAsks({ ...asks, [it.id]: e.target.value.replace(/[^0-9]/g, '') })} className="w-[80px] rounded-md border border-black/15 px-2 py-1.5" /></div>
              <button onClick={() => { const r = act((s) => sellItem(s, it.id, Number(ask))); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'coin' : 'bad'); }} className="rounded-md px-4 py-2 text-[13px] font-bold text-white" style={{ background: C }}>Sell</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const LABEL: Record<Delivery['status'], string> = { ordered: 'Paid, waiting for seller', shipped: 'Shipped', out: 'Out for delivery', delivered: 'Delivered', lost: 'Never arrived', wrong: 'Not as described', refunded: 'Refunded' };

function Orders({ g, go }: { g: GameState; go: (u: string) => void }) {
  const act = useGame((s) => s.act);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const orders = g.deliveries.filter((d) => d.seller !== 'Crateful').slice().reverse();
  const bids = Object.keys(g.flags).filter((k) => k.startsWith('bid_')).map((k) => ({ l: findListing(g, k.slice(4)), amount: Number(g.flags[k]) })).filter((b) => b.l);
  return (
    <div className="mx-auto max-w-[860px] px-5 py-6">
      <h1 className="mb-4 text-[24px] font-bold">My orders</h1>
      {msg && <div className={`mb-3 rounded-md px-3 py-2 text-[13px] font-semibold ${msg.ok ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fee2e2] text-[#991b1b]'}`}>{msg.text}</div>}
      {bids.length > 0 && (
        <div className="mb-4 rounded-xl bg-white p-4 shadow-sm">
          <div className="mb-1 flex items-center gap-1.5 text-[14px] font-bold"><Gavel size={15} /> Active bids</div>
          {bids.map((b) => <div key={b.l!.id} className="flex justify-between border-t border-black/5 py-1.5 text-[13px]"><A to={'/item/' + b.l!.id} go={go} className="hover:underline">{b.l!.title}</A><span>your max ${b.amount} · ends {fmtDate(b.l!.endsDay)}</span></div>)}
        </div>
      )}
      {!orders.length && <div className="rounded-xl bg-white p-8 text-center text-[13.5px] text-black/60">No purchases yet. <A to="/" go={go} className="font-bold underline" style={{ color: C }}>Browse listings</A></div>}
      <div className="space-y-2">
        {orders.map((d) => (
          <div key={d.id} className="flex items-center gap-3 rounded-xl bg-white p-3 shadow-sm">
            <Package size={22} color={C} />
            <div className="flex-1">
              <div className="text-[14px] font-semibold">{d.itemName}</div>
              <div className="text-[12px] text-black/55">from {d.seller} · ${d.price} · ordered {fmtDate(d.orderDay)}{['ordered', 'shipped', 'out'].includes(d.status) ? ` · expected ${fmtDate(d.etaDay)}` : ''}</div>
            </div>
            <div className={`text-[12.5px] font-bold ${d.status === 'lost' || d.status === 'wrong' ? 'text-[#b91c1c]' : ''}`}>{LABEL[d.status]}{d.dispute ? ` · dispute ${d.dispute}` : ''}</div>
            {(d.status === 'lost' || d.status === 'wrong') && !d.dispute && <button onClick={() => { const r = act((s) => openDispute(s, d.id)); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'coin' : 'bad'); }} className="rounded-md px-3 py-1.5 text-[12.5px] font-bold text-white" style={{ background: '#b91c1c' }}>Open dispute</button>}
          </div>
        ))}
      </div>
      <div className="mt-4 text-[12px] text-black/55">Collectibles you receive show up under <A to="/sell" go={go} className="underline">Sell</A>, ready to flip.</div>
    </div>
  );
}

function Safety({ go }: { go: (u: string) => void }) {
  const signs = [
    ['Price far below similar items', 'If a $400 watch is listed for $150, ask why. Most real bargains are 15–40% under value, not 60%.'],
    ['“Transfer only” or “contact me off-site”', 'Scammers avoid Swapyard Protect because it lets you get your money back.'],
    ['Brand-new seller, few reviews', 'Everyone starts somewhere, but scammers make new accounts often.'],
    ['Urgency', '“Moving abroad tomorrow”, “need money fast”: pressure is a tactic.'],
  ];
  return (
    <div className="mx-auto max-w-[760px] px-5 py-6">
      <h1 className="text-[24px] font-bold">Stay safe on Swapyard</h1>
      <p className="mb-4 text-[13.5px] text-black/60">Most sellers are honest. Here is how to spot the rest.</p>
      {signs.map(([t, d]) => <div key={t} className="mb-2 flex gap-3 rounded-xl bg-white p-4 shadow-sm"><AlertTriangle size={18} className="mt-0.5 shrink-0 text-[#d97706]" /><div><div className="text-[14px] font-bold">{t}</div><div className="text-[13px] text-black/65">{d}</div></div></div>)}
      <p className="mt-4 text-[13px]">Paid already and nothing came? Open a dispute from <A to="/orders" go={go} className="font-bold underline" style={{ color: C }}>My orders</A>. Protected payments are refunded far more often. Read the <A to="/terms" go={go} className="underline">terms</A> for the details.</p>
    </div>
  );
}

function Terms() {
  const act = useGame((s) => s.act);
  return (
    <div className="mx-auto max-w-[760px] px-5 py-6 text-[13.5px] leading-relaxed">
      <h1 className="mb-3 text-[24px] font-bold">Swapyard terms of use</h1>
      <p><b>1. What we are.</b> Swapyard connects private buyers and sellers. We do not own the items listed.</p>
      <p className="mt-2"><b>2. Fees.</b> Sellers pay 5% of the sale price. Buyers who choose Swapyard Protect pay {Math.round(PROTECT_FEE * 100)}%.</p>
      <p className="mt-2"><b>3. Listings.</b> New listings are posted daily. Auctions end on the date shown; the highest bidder pays $1 over the second-highest bid.</p>
      <p className="mt-2"><b>4. Payments.</b> Protected payments are held until delivery. Direct bank transfers go straight to the seller and are outside our control.</p>
      <p className="mt-2"><b>5. Prohibited items.</b> Weapons, live animals, stolen goods, accounts and passwords.</p>
      <p className="mt-2"><b>6. Flipping.</b> Resale is welcome. Collectors notice when the same items keep reappearing, and offers drop for a while.</p>
      <p className="mt-2"><b>7. Disputes.</b> Open a dispute from My orders if an item never arrives or is not as described.</p>
      <p className="mt-2"><b>7.3. Evidence.</b> Buyers who have read these terms and quote section 7.3 in their dispute have their case reviewed by a senior agent, and win far more often, even for direct transfers.</p>
      <p className="mt-2"><b>8. Changes.</b> We may update these terms. Continued use means you accept the changes.</p>
      <ReadMarker onSeen={() => act((s) => { s.flags.readSwapyardTerms = true; }, { quiet: true })} />
    </div>
  );
}
