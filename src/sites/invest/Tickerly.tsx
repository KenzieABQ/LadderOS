// Tickerly (shares, funds, bonds) and CoinCove (volatile coins). Play-simulated prices only.
import { useState } from 'react';
import { TrendingUp, TrendingDown, LineChart as LineIcon, Wallet, BookOpen, ShieldAlert, Coins, Lock, Crown } from 'lucide-react';
import { useGame } from '../../store/game';
import type { SiteProps } from '../types';
import type { GameState, Asset } from '../../engine/types';
import { A, AuthBox, NotFound, usd } from '../kit';
import { LineChart, Sparkline, Donut } from '../../ui/charts';
import { buyAsset, sellAsset, openBroker, openCoinWallet, canOpenBroker, portfolioValue, tradeFee, assetBySymbol } from '../../engine/market';
import { company } from '../../engine/jobs';
import { primary } from '../../engine/bank';
import { PATH_NAMES } from '../../config/skills';
import { CAPITAL_GAINS_RATE } from '../../config/economy';
import { fmtDate } from '../../engine/calendar';
import { sfx } from '../../os/sound';

type Msg = { ok: boolean; text: string } | null;
const Note = ({ m }: { m: Msg }) => (m ? <div className={`mt-3 rounded-md px-3 py-2 text-[12.5px] font-semibold ${m.ok ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fee2e2] text-[#991b1b]'}`}>{m.text}</div> : null);

const change = (a: Asset, days = 1) => {
  const h = a.history;
  if (h.length <= days) return 0;
  const prev = h[h.length - 1 - days];
  return prev ? (a.price - prev) / prev : 0;
};
const pct = (x: number) => `${x >= 0 ? '+' : '−'}${Math.abs(x * 100).toFixed(2)}%`;
const fmtPrice = (n: number) => (n < 1 ? '$' + n.toFixed(4) : usd(n));
const KIND_NAME: Record<Asset['kind'], string> = { stock: 'Share', fund: 'Index fund', bond: 'Bond', coin: 'Coin' };

function Chg({ x, className = '' }: { x: number; className?: string }) {
  return <span className={`font-semibold ${x >= 0 ? 'text-[#16a34a]' : 'text-[#dc2626]'} ${className}`}>{pct(x)}</span>;
}

/** Price chart with range buttons. */
function PriceChart({ a, color, light = true }: { a: Asset; color: string; light?: boolean }) {
  const [range, setRange] = useState(90);
  const data = a.history.slice(-range);
  return (
    <div>
      <div className="mb-2 flex gap-1">
        {[[30, '1M'], [90, '3M'], [180, '6M'], [360, '1Y']].map(([d, l]) => <button key={l} onClick={() => setRange(d as number)} className={`rounded px-2.5 py-1 text-[12px] font-semibold ${range === d ? 'text-white' : light ? 'text-black/60 hover:bg-black/5' : 'text-white/60 hover:bg-white/10'}`} style={range === d ? { background: color } : undefined}>{l}</button>)}
      </div>
      <LineChart data={data} height={220} color={color} format={(v) => fmtPrice(v)} light={light} />
    </div>
  );
}

/** Buy by dollar amount, sell by share of the holding. */
function TradePanel({ g, a, color, light = true }: { g: GameState; a: Asset; color: string; light?: boolean }) {
  const act = useGame((s) => s.act);
  const [amount, setAmount] = useState('100');
  const [frac, setFrac] = useState(1);
  const [msg, setMsg] = useState<Msg>(null);
  const h = g.holdings.find((x) => x.symbol === a.symbol);
  const amt = Number(amount) || 0;
  const fee = tradeFee(g, a.kind, amt);
  const field = light ? 'border-black/15 bg-white text-black' : 'border-white/15 bg-white/5 text-white';
  return (
    <div>
      <div className="text-[12px] font-bold uppercase tracking-wide opacity-60">Buy</div>
      <div className="mt-1 flex gap-2">
        <div className={`flex flex-1 items-center rounded-md border px-2 ${field}`}>$<input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} className="w-full bg-transparent px-1 py-2 text-[14px] outline-none" /></div>
        <button onClick={() => { const r = act((s) => buyAsset(s, a.symbol, amt)); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'coin' : 'bad'); }} className="rounded-md px-5 text-[14px] font-bold text-white" style={{ background: color }}>Buy</button>
      </div>
      <div className="mt-1 text-[11.5px] opacity-60">≈ {(amt / a.price).toFixed(a.price > 50 ? 3 : 2)} units · fee {usd(fee)} · cash {usd(primary(g).balance)}</div>
      {h && (
        <>
          <div className="mt-4 text-[12px] font-bold uppercase tracking-wide opacity-60">Sell · you own {h.qty < 1 ? h.qty.toFixed(4) : h.qty.toFixed(2)} ({usd(h.qty * a.price)})</div>
          <div className="mt-1 flex items-center gap-2">
            <select value={frac} onChange={(e) => setFrac(Number(e.target.value))} className={`flex-1 rounded-md border px-2 py-2 text-[13.5px] ${field}`}>
              {[[0.25, '25%'], [0.5, 'Half'], [1, 'Everything']].map(([v, l]) => <option key={l} value={v} className="text-black">{l} · {usd(h.qty * (v as number) * a.price)}</option>)}
            </select>
            <button onClick={() => { const r = act((s) => sellAsset(s, a.symbol, frac)); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'coin' : 'bad'); }} className={`rounded-md border px-5 py-2 text-[14px] font-bold ${light ? 'border-black/20' : 'border-white/25'}`}>Sell</button>
          </div>
          <div className="mt-1 text-[11.5px] opacity-60">Bought for {usd(h.cost)} · {h.qty * a.price - h.cost >= 0 ? 'gain' : 'loss'} {usd(Math.abs(h.qty * a.price - h.cost))} so far</div>
        </>
      )}
      <Note m={msg} />
    </div>
  );
}

// ================================================================ Tickerly
const T = '#0b3b2e';
const TG = '#22c55e';

export function TickerlySite(p: SiteProps) {
  const { path, go, session } = p;
  const g = useGame((s) => s.game!);
  const parts = path.split('/').filter(Boolean);
  const priv = ['/portfolio', '/activity', '/open'].includes(path);
  let page;
  if (priv && !session) page = <div className="mx-auto max-w-[420px] px-5 py-10"><div className="rounded-xl bg-white p-6 shadow"><AuthBox p={p} brand="Tickerly" color={T} initial={g.siteAccounts['tickerly.com'] ? 'signin' : 'signup'} /></div></div>;
  else if (path === '/') page = <THome g={g} go={go} />;
  else if (path === '/markets') page = <Markets g={g} go={go} kind={p.query.kind} />;
  else if (parts[0] === 'stock' && parts[1]) {
    const a = assetBySymbol(g, parts[1].toUpperCase());
    page = a && a.kind !== 'coin' ? <StockPage g={g} go={go} a={a} session={session} /> : <NotFound go={go} home="/" brand="Tickerly" color={T} />;
  } else if (path === '/portfolio') page = <Portfolio g={g} go={go} kinds={['stock', 'fund', 'bond']} color={T} link="/stock/" />;
  else if (path === '/activity') page = <Activity g={g} prefix="Tickerly" />;
  else if (path === '/open') page = <OpenBroker g={g} go={go} />;
  else if (path === '/learn') page = <Learn go={go} />;
  else page = <NotFound go={go} home="/" brand="Tickerly" color={T} />;
  return (
    <div className="min-h-full bg-[#f4f7f5] text-[#0f1f1a]" style={{ fontFamily: '"Helvetica Neue", Arial, sans-serif' }}>
      <header style={{ background: T }} className="text-white">
        <div className="mx-auto flex max-w-[1080px] items-center gap-6 px-5 py-3">
          <A to="/" go={go} className="flex items-center gap-2 text-[20px] font-bold"><LineIcon size={22} color={TG} /> tickerly{g.flags.brokerInvite && <span className="flex items-center gap-1 rounded-full bg-[#facc15] px-2 py-0.5 text-[10.5px] font-bold text-black"><Crown size={11} /> Premium</span>}</A>
          <nav className="flex gap-4 text-[13.5px]"><A to="/markets" go={go} className="hover:underline">Markets</A><A to="/portfolio" go={go} className="hover:underline">Portfolio</A><A to="/activity" go={go} className="hover:underline">Activity</A><A to="/learn" go={go} className="hover:underline">Learn</A></nav>
          <div className="ml-auto text-[12px]">{session ? <span>{session} · <button className="underline opacity-80" onClick={() => p.setSession(null)}>sign out</button></span> : <A to="/portfolio" go={go} className="rounded-full bg-white px-3 py-1 font-semibold text-[#0b3b2e]">Sign in</A>}</div>
        </div>
      </header>
      {page}
      <footer className="mt-10 px-5 py-6 text-center text-[11.5px] text-black/50">Tickerly · investing involves risk; prices go down as well as up · trading fee 0.2% (min $0.50), free with Premium · <A to="/learn" go={go} className="underline">Investing basics</A> · Coins: <A to="coincove.io" go={go} className="underline">CoinCove</A></footer>
    </div>
  );
}

function THome({ g, go }: { g: GameState; go: (u: string) => void }) {
  const idx = assetBySymbol(g, 'HALX')!;
  const stocks = g.assets.filter((a) => a.kind === 'stock');
  const movers = [...stocks].sort((a, b) => Math.abs(change(b)) - Math.abs(change(a))).slice(0, 6);
  const news = g.news.filter((n) => n.category === 'markets' || n.category === 'business').slice(-4).reverse();
  return (
    <div className="mx-auto max-w-[1080px] px-5 py-6">
      <div className="grid grid-cols-[1fr_320px] gap-5">
        <div className="rounded-2xl bg-white p-5 shadow-sm">
          <A to="/stock/HALX" go={go} className="text-[13px] text-black/55 hover:underline">{idx.name}</A>
          <div className="flex items-end gap-3"><div className="text-[30px] font-bold">{usd(idx.price)}</div><Chg x={change(idx)} className="mb-1.5 text-[14px]" /><span className="mb-1.5 text-[12px] text-black/50">today · <Chg x={change(idx, 360)} /> over a year</span></div>
          <PriceChart a={idx} color={T} />
        </div>
        <div className="space-y-4">
          <div className="rounded-2xl p-5 text-white shadow-sm" style={{ background: T }}>
            <div className="text-[18px] font-bold">Make your money work</div>
            <p className="mt-1 text-[13px] opacity-85">Index funds spread your money over every company in Port Halden. Over years, they usually grow; in any single month, anything can happen.</p>
            <button onClick={() => go(g.flags.brokerOpen ? '/portfolio' : '/open')} className="mt-3 rounded-full px-4 py-1.5 text-[13px] font-bold text-black" style={{ background: TG }}>{g.flags.brokerOpen ? 'My portfolio' : 'Open an account'}</button>
          </div>
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="mb-1 text-[13.5px] font-bold">Market news</div>
            {news.length ? news.map((n) => <A key={n.id} to={'dailyledger.news/article/' + n.id} go={go} className="block border-t border-black/5 py-1.5 text-[12.5px] hover:underline">{n.headline}</A>) : <div className="text-[12.5px] text-black/50">Quiet day.</div>}
          </div>
        </div>
      </div>
      <h2 className="mb-2 mt-6 text-[17px] font-bold">Biggest movers today</h2>
      <div className="grid grid-cols-3 gap-3">
        {movers.map((a) => (
          <A key={a.symbol} to={'/stock/' + a.symbol} go={go} className="flex items-center justify-between rounded-xl bg-white p-3 shadow-sm hover:shadow-md">
            <div><div className="text-[14px] font-bold">{a.symbol}</div><div className="max-w-[140px] truncate text-[11.5px] text-black/55">{a.name}</div></div>
            <Sparkline data={a.history.slice(-30)} w={80} h={28} color={change(a, 30) >= 0 ? '#16a34a' : '#dc2626'} />
            <div className="text-right"><div className="text-[13.5px] font-semibold">{usd(a.price)}</div><Chg x={change(a)} className="text-[12px]" /></div>
          </A>
        ))}
      </div>
    </div>
  );
}

function Markets({ g, go, kind }: { g: GameState; go: (u: string) => void; kind?: string }) {
  const k = (['stock', 'fund', 'bond'].includes(kind ?? '') ? kind : 'stock') as Asset['kind'];
  const list = g.assets.filter((a) => a.kind === k);
  return (
    <div className="mx-auto max-w-[1080px] px-5 py-6">
      <div className="mb-3 flex gap-2">
        {[['stock', 'Shares'], ['fund', 'Index funds'], ['bond', 'Bonds']].map(([v, l]) => <A key={v} to={'/markets?kind=' + v} go={go} className={`rounded-full px-4 py-1.5 text-[13px] font-semibold ${k === v ? 'text-white' : 'bg-white'}`} style={k === v ? { background: T } : undefined}>{l}</A>)}
      </div>
      <table className="w-full overflow-hidden rounded-xl bg-white text-[13px] shadow-sm">
        <thead className="bg-black/[0.03] text-left text-[11.5px] uppercase text-black/50"><tr><th className="px-4 py-2">Symbol</th><th>Name</th><th>Sector</th><th className="text-right">Price</th><th className="text-right">Today</th><th className="text-right">1 month</th><th className="px-4">Trend</th></tr></thead>
        <tbody>
          {list.map((a) => (
            <tr key={a.symbol} className="cursor-pointer border-t border-black/5 hover:bg-black/[0.02]" onClick={() => go('/stock/' + a.symbol)}>
              <td className="px-4 py-2 font-bold">{a.symbol}</td><td className="max-w-[260px] truncate">{a.name}</td><td className="text-black/55">{a.path ? PATH_NAMES[a.path] : 'All'}</td>
              <td className="text-right font-semibold">{usd(a.price)}</td><td className="text-right"><Chg x={change(a)} /></td><td className="text-right"><Chg x={change(a, 30)} /></td>
              <td className="px-4"><Sparkline data={a.history.slice(-30)} w={90} h={24} color={change(a, 30) >= 0 ? '#16a34a' : '#dc2626'} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StockPage({ g, go, a, session }: { g: GameState; go: (u: string) => void; a: Asset; session: string | null }) {
  const yr = a.history.slice(-360);
  const c = a.companyId ? company(g, a.companyId) : null;
  return (
    <div className="mx-auto max-w-[1080px] px-5 py-6">
      <div className="text-[12px] text-black/50"><A to={'/markets?kind=' + a.kind} go={go} className="hover:underline">Markets</A> › {a.symbol}</div>
      <div className="mt-1 flex items-end gap-3"><h1 className="text-[26px] font-bold">{a.name}</h1><span className="mb-1 rounded bg-black/5 px-2 py-0.5 text-[12px] font-semibold">{a.symbol} · {KIND_NAME[a.kind]}</span></div>
      <div className="flex items-end gap-3"><div className="text-[30px] font-bold">{usd(a.price)}</div><Chg x={change(a)} className="mb-1.5 text-[14px]" /></div>
      <div className="mt-3 grid grid-cols-[1fr_320px] gap-5">
        <div className="rounded-2xl bg-white p-5 shadow-sm">
          <PriceChart a={a} color={T} />
          <div className="mt-4 grid grid-cols-4 gap-3 text-[12.5px]">
            <div><div className="text-black/50">1-year high</div><b>{usd(Math.max(...yr))}</b></div>
            <div><div className="text-black/50">1-year low</div><b>{usd(Math.min(...yr))}</b></div>
            <div><div className="text-black/50">Dividend yield</div><b>{a.kind === 'bond' ? 'n/a' : (a.dividend * 100).toFixed(1) + '%'}</b></div>
            <div><div className="text-black/50">Daily swings</div><b>{a.kind === 'fund' ? 'Low (diversified)' : a.vol < 0.005 ? 'Very low' : a.vol < 0.016 ? 'Moderate' : 'High'}</b></div>
          </div>
          <p className="mt-4 text-[13px] text-black/65">{a.kind === 'stock' && c ? `${c.name} is a ${c.sector.toLowerCase()} company in ${c.city} with ${c.employees.toLocaleString()} employees. ${c.tagline} ` : a.kind === 'fund' ? 'An index fund holds every share in its group, so one bad company barely matters. Cheap and boring, which is the point. ' : 'Bonds pay a steady return and barely move. Good for money you need soon. '}{a.path ? `Sector: ${PATH_NAMES[a.path]}. Sector booms and slumps in the news move these prices.` : ''}</p>
          {c && <A to={c.domain} go={go} className="mt-2 inline-block text-[13px] font-semibold underline" style={{ color: T }}>Visit {c.domain}</A>}
        </div>
        <div className="h-fit rounded-2xl bg-white p-5 shadow-sm">
          {!session ? <div className="text-[13.5px]"><A to="/portfolio" go={go} className="font-bold underline" style={{ color: T }}>Sign in</A> to trade {a.symbol}.</div>
            : !g.flags.brokerOpen ? <div className="text-[13.5px]">You need a brokerage account. <A to="/open" go={go} className="font-bold underline" style={{ color: T }}>Open one</A></div>
            : <TradePanel g={g} a={a} color={T} />}
        </div>
      </div>
    </div>
  );
}

function Portfolio({ g, go, kinds, color, link, dark = false }: { g: GameState; go: (u: string) => void; kinds: Asset['kind'][]; color: string; link: string; dark?: boolean }) {
  const rows = g.holdings.map((h) => ({ h, a: assetBySymbol(g, h.symbol)! })).filter((r) => r.a && kinds.includes(r.a.kind));
  const value = rows.reduce((t, r) => t + r.h.qty * r.a.price, 0);
  const cost = rows.reduce((t, r) => t + r.h.cost, 0);
  const palette = ['#16a34a', '#2563eb', '#f59e0b', '#db2777', '#7c3aed', '#0891b2', '#dc2626', '#65a30d'];
  const card = dark ? 'bg-white/5' : 'bg-white shadow-sm';
  return (
    <div className="mx-auto max-w-[1080px] px-5 py-6">
      <div className="grid grid-cols-[1fr_300px] gap-5">
        <div className={`rounded-2xl p-5 ${card}`}>
          <div className="text-[13px] opacity-60">Portfolio value</div>
          <div className="text-[32px] font-bold">{usd(value)}</div>
          <div className="text-[13px]">{value - cost >= 0 ? 'Up' : 'Down'} {usd(Math.abs(value - cost))} on what you put in ({usd(cost)}) <Chg x={cost ? (value - cost) / cost : 0} /></div>
          <div className="mt-1 text-[12px] opacity-60">Whole investing record: {usd(g.stats.investedProfit, true)} realised · total across all apps {usd(portfolioValue(g))}</div>
        </div>
        <div className={`flex items-center gap-4 rounded-2xl p-4 ${card}`}>
          {rows.length ? <Donut parts={rows.map((r, i) => ({ value: r.h.qty * r.a.price, color: palette[i % palette.length], label: r.a.symbol }))} size={110} /> : <Wallet size={40} className="opacity-30" />}
          <div className="text-[12px]">{rows.length ? rows.slice(0, 6).map((r, i) => <div key={r.a.symbol} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: palette[i % palette.length] }} /> {r.a.symbol} {value ? Math.round((r.h.qty * r.a.price / value) * 100) : 0}%</div>) : 'No holdings yet'}</div>
        </div>
      </div>
      <table className={`mt-5 w-full overflow-hidden rounded-xl text-[13px] ${card}`}>
        <thead className="text-left text-[11.5px] uppercase opacity-60"><tr><th className="px-4 py-2">Holding</th><th className="text-right">Units</th><th className="text-right">Price</th><th className="text-right">Value</th><th className="text-right">Paid</th><th className="px-4 text-right">Gain / loss</th></tr></thead>
        <tbody>
          {rows.map(({ h, a }) => (
            <tr key={a.symbol} className="cursor-pointer border-t border-current/10 hover:opacity-80" style={{ borderColor: dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)' }} onClick={() => go(link + a.symbol)}>
              <td className="px-4 py-2"><b>{a.symbol}</b> <span className="opacity-60">{a.name}</span></td>
              <td className="text-right">{h.qty < 1 ? h.qty.toFixed(4) : h.qty.toFixed(2)}</td><td className="text-right">{fmtPrice(a.price)}</td><td className="text-right font-semibold">{usd(h.qty * a.price)}</td><td className="text-right">{usd(h.cost)}</td>
              <td className="px-4 text-right"><Chg x={h.cost ? (h.qty * a.price - h.cost) / h.cost : 0} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <div className="mt-3 text-center text-[13px] opacity-60">Nothing here yet. Pick something from <A to={kinds.includes('coin') ? '/' : '/markets?kind=fund'} go={go} className="underline" style={{ color }}>the market</A>.</div>}
      <div className="mt-3 text-[12px] opacity-60">Gains are taxed at {Math.round(CAPITAL_GAINS_RATE * 100)}% when you sell, in your yearly tax return on the Civic Portal. Dividends count as income.</div>
    </div>
  );
}

function Activity({ g, prefix }: { g: GameState; prefix: string }) {
  const tx = g.transactions.filter((t) => t.desc.startsWith(prefix)).slice(-60).reverse();
  return (
    <div className="mx-auto max-w-[860px] px-5 py-6">
      <h1 className="mb-3 text-[22px] font-bold">Activity</h1>
      {!tx.length && <div className="rounded-xl bg-white p-6 text-center text-[13.5px] text-black/60">No trades yet.</div>}
      {tx.map((t) => <div key={t.id} className="flex justify-between border-b border-black/5 bg-white px-4 py-2 text-[13px]"><span><span className="mr-3 text-black/45">{fmtDate(t.day)}</span>{t.desc}</span><b className={t.amount >= 0 ? 'text-[#16a34a]' : ''}>{usd(t.amount, true)}</b></div>)}
    </div>
  );
}

function OpenBroker({ g, go }: { g: GameState; go: (u: string) => void }) {
  const act = useGame((s) => s.act);
  const [msg, setMsg] = useState<Msg>(null);
  const chk = canOpenBroker(g);
  return (
    <div className="mx-auto max-w-[560px] px-5 py-10">
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h1 className="text-[22px] font-bold">Open a brokerage account</h1>
        {g.flags.brokerOpen ? <p className="mt-2 text-[14px]">Your account is open. <A to="/markets?kind=fund" go={go} className="font-semibold underline" style={{ color: T }}>Start with an index fund</A></p> : (
          <>
            <ul className="mt-3 space-y-1.5 text-[13.5px]">
              <li>• Buy shares, index funds and bonds from $1</li>
              <li>• Money comes from your main bank account; sales pay back into it</li>
              <li>• We need proof of regular income: career stage 2 or above</li>
            </ul>
            {chk.ok ? <button onClick={() => { const r = act((s) => openBroker(s)); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'level' : 'bad'); }} className="mt-4 rounded-full px-5 py-2.5 text-[14px] font-bold text-white" style={{ background: T }}>Open my account</button>
              : <div className="mt-4 flex items-start gap-2 rounded-lg bg-black/5 px-3 py-2 text-[13px]"><Lock size={14} className="mt-0.5" /> {chk.message}</div>}
          </>
        )}
        <Note m={msg} />
      </div>
    </div>
  );
}

function Learn({ go }: { go: (u: string) => void }) {
  const arts: [string, string][] = [
    ['Start with an index fund', 'HALX holds every company in Port Halden. You get the average, which beats most people who try to pick winners, and one company going bust barely matters.'],
    ['Keep an emergency fund first', 'Investments can drop 20% in a bad week. Keep a few weeks of bills in savings so you never have to sell at the bottom.'],
    ['Fees add up', 'Every trade costs 0.2% (min $0.50). Lots of small trades eat your returns. Buy, hold, add regularly.'],
    ['Crashes happen', 'About once every couple of years, markets fall hard. Historically they recover; selling in a panic locks in the loss.'],
    ['Bonds are for soon money', 'Treasury bonds move very little and pay about 4% a year. Good for money you need within a year.'],
    ['Taxes', `Profits are taxed at ${Math.round(CAPITAL_GAINS_RATE * 100)}% when you sell; dividends count as income. Both appear in your yearly return on the Civic Portal.`],
  ];
  return (
    <div className="mx-auto max-w-[860px] px-5 py-6">
      <h1 className="text-[26px] font-bold">Investing basics</h1>
      <div className="mt-4 grid grid-cols-2 gap-3">{arts.map(([t, b]) => <div key={t} className="rounded-xl bg-white p-4 shadow-sm"><div className="flex items-center gap-1.5 text-[15px] font-bold"><BookOpen size={15} color={T} /> {t}</div><p className="mt-1 text-[13px] text-black/65">{b}</p></div>)}</div>
      <p className="mt-4 text-[13px]">Coins are a different animal: read <A to="coincove.io/learn" go={go} className="underline" style={{ color: T }}>CoinCove’s risk page</A> first.</p>
    </div>
  );
}

// ================================================================ CoinCove
const V = '#a855f7';
const VD = '#0d0a1a';

export function CoinCoveSite(p: SiteProps) {
  const { path, go, session } = p;
  const g = useGame((s) => s.game!);
  const parts = path.split('/').filter(Boolean);
  const priv = ['/wallet', '/open'].includes(path) || parts[0] === 'coin';
  let page;
  if (priv && !session) page = <div className="mx-auto max-w-[420px] px-5 py-10"><div className="rounded-xl bg-white p-6 text-black shadow"><AuthBox p={p} brand="CoinCove" color={V} initial={g.siteAccounts['coincove.io'] ? 'signin' : 'signup'} /></div></div>;
  else if (path === '/') page = <Coins_ g={g} go={go} />;
  else if (parts[0] === 'coin' && parts[1]) {
    const a = assetBySymbol(g, parts[1].toUpperCase());
    page = a && a.kind === 'coin' ? <CoinPage g={g} go={go} a={a} /> : <NotFound go={go} home="/" brand="CoinCove" color={V} />;
  } else if (path === '/wallet') page = <Portfolio g={g} go={go} kinds={['coin']} color={V} link="/coin/" dark />;
  else if (path === '/open') page = <OpenWallet g={g} go={go} />;
  else if (path === '/learn') page = <Risk go={go} />;
  else page = <NotFound go={go} home="/" brand="CoinCove" color={V} />;
  return (
    <div className="min-h-full text-white" style={{ background: VD, fontFamily: '"Courier New", ui-monospace, monospace' }}>
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-[1080px] items-center gap-6 px-5 py-3">
          <A to="/" go={go} className="flex items-center gap-2 text-[20px] font-bold" style={{ color: V }}><Coins size={22} /> CoinCove</A>
          <nav className="flex gap-4 text-[13px]"><A to="/" go={go} className="hover:underline">Coins</A><A to="/wallet" go={go} className="hover:underline">Wallet</A><A to="/learn" go={go} className="hover:underline">Risks</A></nav>
          {session && <button className="ml-auto text-[12px] opacity-70 hover:underline" onClick={() => p.setSession(null)}>{session} · sign out</button>}
        </div>
      </header>
      <div className="bg-[#3b0a0a] py-1.5 text-center text-[12px] text-[#fecaca]"><ShieldAlert size={13} className="mr-1 inline" /> Coins are extremely volatile. Single-day drops of 20–45% happen. Only use money you can lose.</div>
      {page}
      <footer className="px-5 py-6 text-center text-[11px] text-white/40">CoinCove · 1.5% fee on every trade · not a bank, not insured · <A to="/learn" go={go} className="underline">Read the risks</A></footer>
    </div>
  );
}

function Coins_({ g, go }: { g: GameState; go: (u: string) => void }) {
  const coins = g.assets.filter((a) => a.kind === 'coin');
  return (
    <div className="mx-auto max-w-[1080px] px-5 py-6">
      <h1 className="text-[24px] font-bold">Today’s coins</h1>
      <div className="mt-4 grid grid-cols-5 gap-3">
        {coins.map((a) => (
          <A key={a.symbol} to={'/coin/' + a.symbol} go={go} className="rounded-xl border border-white/10 bg-white/5 p-4 hover:border-[#a855f7]">
            <div className="text-[16px] font-bold" style={{ color: V }}>{a.symbol}</div>
            <div className="text-[12px] opacity-60">{a.name}</div>
            <div className="mt-2 text-[17px] font-bold">{fmtPrice(a.price)}</div>
            <div className="flex items-center gap-1 text-[12px]">{change(a) >= 0 ? <TrendingUp size={13} color="#4ade80" /> : <TrendingDown size={13} color="#f87171" />}<span className={change(a) >= 0 ? 'text-[#4ade80]' : 'text-[#f87171]'}>{pct(change(a))}</span></div>
            <div className="mt-2"><Sparkline data={a.history.slice(-30)} w={150} h={30} color={V} /></div>
          </A>
        ))}
      </div>
      {!g.flags.coinOpen && <div className="mt-6 rounded-xl border border-white/10 p-5 text-[13.5px]">To buy coins you need a wallet. <A to="/open" go={go} className="font-bold underline" style={{ color: V }}>Create one</A> after reading the risks.</div>}
    </div>
  );
}

function CoinPage({ g, go, a }: { g: GameState; go: (u: string) => void; a: Asset }) {
  return (
    <div className="mx-auto max-w-[1080px] px-5 py-6">
      <div className="text-[12px] opacity-50"><A to="/" go={go} className="hover:underline">Coins</A> › {a.symbol}</div>
      <div className="mt-1 flex items-end gap-3"><h1 className="text-[26px] font-bold">{a.name}</h1><span className="mb-1 text-[13px] opacity-60">{a.symbol}</span></div>
      <div className="flex items-end gap-3"><div className="text-[30px] font-bold">{fmtPrice(a.price)}</div><Chg x={change(a)} className="mb-1.5" /><span className="mb-1.5 text-[12px] opacity-60">30 days <Chg x={change(a, 30)} /></span></div>
      <div className="mt-3 grid grid-cols-[1fr_320px] gap-5">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-5"><PriceChart a={a} color={V} light={false} /></div>
        <div className="h-fit rounded-2xl border border-white/10 bg-white/5 p-5">
          {g.flags.coinOpen ? <TradePanel g={g} a={a} color={V} light={false} /> : <div className="text-[13.5px]">You need a wallet first. <A to="/open" go={go} className="font-bold underline" style={{ color: V }}>Create one</A></div>}
        </div>
      </div>
    </div>
  );
}

function OpenWallet({ g, go }: { g: GameState; go: (u: string) => void }) {
  const act = useGame((s) => s.act);
  const [ticks, setTicks] = useState([false, false, false]);
  const [msg, setMsg] = useState<Msg>(null);
  const lines = ['I understand a coin can lose most of its value in a single day.', 'I will only use money I can afford to lose.', 'I know CoinCove balances are not insured like a bank.'];
  return (
    <div className="mx-auto max-w-[560px] px-5 py-10">
      <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
        <h1 className="text-[22px] font-bold">Create your wallet</h1>
        {g.flags.coinOpen ? <p className="mt-2 text-[14px]">Your wallet is ready. <A to="/" go={go} className="underline" style={{ color: V }}>Browse coins</A></p> : (
          <>
            <p className="mt-1 text-[13px] opacity-70">Before you start, confirm you understand the risks.</p>
            {lines.map((l, i) => <label key={l} className="mt-2 flex items-start gap-2 text-[13.5px]"><input type="checkbox" checked={ticks[i]} onChange={(e) => setTicks(ticks.map((t, j) => (j === i ? e.target.checked : t)))} className="mt-1" /> {l}</label>)}
            <button disabled={!ticks.every(Boolean)} onClick={() => { const r = act((s) => openCoinWallet(s)); setMsg({ ok: r.ok, text: r.message }); }} className="mt-4 rounded-full px-5 py-2.5 text-[14px] font-bold text-black disabled:opacity-30" style={{ background: V }}>Create wallet</button>
          </>
        )}
        <Note m={msg} />
      </div>
    </div>
  );
}

function Risk({ go }: { go: (u: string) => void }) {
  return (
    <div className="mx-auto max-w-[760px] px-5 py-8 text-[14px] leading-relaxed">
      <h1 className="text-[24px] font-bold">The risks, plainly</h1>
      <p className="mt-3">Coins have no company, profits or dividends behind them. Their price is whatever the next buyer will pay. That makes them swing wildly: on a bad day a coin can drop 20–45%; on a good day it can jump as much.</p>
      <p className="mt-3">Over long periods, most small coins in Port Halden have drifted <b>down</b>. Fees of 1.5% on every buy and sell make frequent trading even worse.</p>
      <p className="mt-3">If you want your money to grow steadily, an index fund on <A to="tickerly.com/learn" go={go} className="underline" style={{ color: V }}>Tickerly</A> is the calmer choice.</p>
    </div>
  );
}
