import { useGame } from '../../store/game';
import type { NewsItem } from '../../engine/types';
import type { SiteProps } from '../types';
import { A, NotFound } from '../kit';
import { fmtDate, dateOf } from '../../engine/calendar';
import { MONTHS } from '../../config/economy';
import { Logos } from '../logos';
import { photo, PHOTO_CREDITS } from '../../assets/photos';

const PICS: Record<NewsItem['category'], string[]> = {
  business: ['n_towers', 'n_build', 'n_cash'],
  markets: ['n_coins', 'n_cash', 'n_towers'],
  jobs: ['n_build', 'n_street', 'n_city'],
  tech: ['n_tech'],
  local: ['n_harbor', 'n_street', 'n_city', 'n_road', 'n_hospital'],
  world: ['n_city', 'n_harbor', 'n_road'],
  sports: ['n_road', 'n_street'],
};
// A photo that matches the story's words, else one for its section.
const WORDS: [RegExp, string[]][] = [
  [/ferr|harbou?r|port\b|ship|dock|sail/i, ['n_harbor']],
  [/hospital|clinic|nurs|doctor|health|patient|medic/i, ['n_hospital']],
  [/bakery|bread|caf[eé]|coffee|restaurant|food|grocer/i, ['g_bread', 'g_store']],
  [/tech|software|app\b|chip|data|cyber|robot|\bai\b|startup|digital|online/i, ['n_tech']],
  [/road|traffic|transit|bus\b|commut|fare|cars?\b|motor|bridge/i, ['n_road']],
  [/build|construct|housing|rent|home|tower|office|property/i, ['n_build', 'n_city']],
  [/coin|crypto|gold|inflation|rate|bank|interest|saving/i, ['n_coins', 'n_cash']],
  [/pay|wage|salar|cash|price|cost|tax|bonus|fund/i, ['n_cash', 'n_coins']],
  [/share|stock|market|index|profit|earning|merger|listing|hiring|jobs?\b|staff/i, ['n_towers', 'n_city', 'n_build']],
  [/street|shop|store|festival|park|city|council|mayor/i, ['n_street', 'n_city']],
];
function picFor(n: NewsItem): string {
  const hit = WORDS.find(([re]) => re.test(n.headline));
  const list = hit ? hit[1] : PICS[n.category] ?? ['n_city'];
  let h = 0;
  for (const ch of n.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}
function Pic({ n, h, caption }: { n: NewsItem; h: number; caption?: boolean }) {
  const key = picFor(n);
  const c = PHOTO_CREDITS[key];
  return (
    <figure>
      <div className="w-full bg-black/5" style={{ height: h, background: `url(${photo(key)}) center/cover` }} />
      {caption && c && <figcaption className="mt-1 text-[11px] text-black/50">Photo: {c.author} ({c.license})</figcaption>}
    </figure>
  );
}

const SECTIONS: { id: NewsItem['category']; name: string }[] = [
  { id: 'business', name: 'Business' },
  { id: 'markets', name: 'Markets' },
  { id: 'jobs', name: 'Jobs' },
  { id: 'tech', name: 'Tech' },
  { id: 'local', name: 'Port Halden' },
  { id: 'world', name: 'World' },
  { id: 'sports', name: 'Sport' },
];

function Ticker() {
  const assets = useGame((s) => s.game!.assets);
  const list = assets.filter((a) => a.kind === 'stock' || a.symbol === 'HALX').slice(0, 14);
  return (
    <div className="flex gap-6 overflow-hidden whitespace-nowrap bg-[#111] px-6 py-1.5 font-mono text-[11.5px] text-white">
      {list.map((a) => {
        const prev = a.history[a.history.length - 2] ?? a.price;
        const ch = (a.price / prev - 1) * 100;
        return <span key={a.symbol}>{a.symbol} {a.price.toFixed(2)} <span className={ch >= 0 ? 'text-[#4ade80]' : 'text-[#f87171]'}>{ch >= 0 ? '▲' : '▼'}{Math.abs(ch).toFixed(2)}%</span></span>;
      })}
    </div>
  );
}

export function DailyLedgerSite(p: SiteProps) {
  const { path, go } = p;
  const g = useGame((s) => s.game!);
  const d = dateOf(g.time.day);
  const news = g.news.slice().reverse();
  const masthead = (
    <>
      <Ticker />
      <header className="border-b-4 border-double border-[#111] px-8 pt-5 text-center">
        <div className="text-[11px] uppercase tracking-[0.25em] text-black/60">{fmtDate(g.time.day, true)} · Port Halden edition</div>
        <A to="/" go={go} className="block py-2"><Logos.ledger /></A>
        <nav className="flex justify-center gap-5 border-t border-black/20 py-2 text-[13px] font-semibold uppercase tracking-wide">
          {SECTIONS.map((s) => <A key={s.id} to={'/section/' + s.id} go={go} className={`hover:underline ${path === '/section/' + s.id ? 'text-[#b4261b]' : ''}`}>{s.name}</A>)}
          <A to="/markets" go={go} className="hover:underline">Data</A>
        </nav>
      </header>
    </>
  );
  let body: React.ReactNode;
  if (path === '/') {
    const lead = news[0];
    const rest = news.slice(1, 13);
    body = lead ? (
      <div className="grid grid-cols-[2fr_1fr] gap-8 px-8 py-6">
        <div>
          <A to={'/article/' + lead.id} go={go} className="mb-3 block"><Pic n={lead} h={300} caption /></A>
          <A to={'/article/' + lead.id} go={go} className="block"><h1 className="text-[34px] font-bold leading-tight hover:underline" style={{ fontFamily: 'var(--site-display)' }}>{lead.headline}</h1></A>
          <p className="mt-3 text-[16px] leading-relaxed text-black/75" style={{ fontFamily: 'var(--site-display)' }}>{lead.body}</p>
          <div className="mt-6 grid grid-cols-2 gap-6">
            {rest.slice(0, 6).map((n, i) => <Story key={n.id} n={n} go={go} pic={i < 2} />)}
          </div>
        </div>
        <aside className="border-l border-black/15 pl-6">
          <div className="mb-3 text-[12px] font-bold uppercase tracking-widest text-[#b4261b]">Latest</div>
          {rest.slice(6).map((n) => <div key={n.id} className="mb-3 border-b border-black/10 pb-3"><A to={'/article/' + n.id} go={go} className="text-[14.5px] font-semibold leading-snug hover:underline" >{n.headline}</A><div className="text-[11px] text-black/50">{fmtDate(n.day)}</div></div>)}
          <div className="mt-4 bg-[#f4efe6] p-4 text-[12.5px]"><b>Opinion:</b> “The jobs section is the best predictor of next season’s pay. Read it before you negotiate.”</div>
        </aside>
      </div>
    ) : <div className="p-10 text-center">No news yet today.</div>;
  } else if (path.startsWith('/section/')) {
    const cat = path.slice(9) as NewsItem['category'];
    const sec = SECTIONS.find((s) => s.id === cat);
    const list = news.filter((n) => n.category === cat).slice(0, 40);
    body = sec ? (
      <div className="px-8 py-6">
        <h2 className="mb-4 text-[28px] font-bold" style={{ fontFamily: 'var(--site-display)' }}>{sec.name}</h2>
        <div className="grid grid-cols-2 gap-6">{list.map((n) => <Story key={n.id} n={n} go={go} />)}</div>
        {!list.length && <div className="text-black/60">No stories in this section yet.</div>}
      </div>
    ) : <NotFound go={go} home="/" brand="The Daily Ledger" color="#111" />;
  } else if (path.startsWith('/article/')) {
    const n = g.news.find((x) => x.id === path.slice(9));
    const co = n?.companyId ? g.companies.find((c) => c.id === n.companyId) : null;
    body = n ? (
      <article className="mx-auto max-w-[680px] px-8 py-8">
        <div className="text-[12px] font-bold uppercase tracking-widest text-[#b4261b]">{SECTIONS.find((s) => s.id === n.category)?.name}</div>
        <h1 className="mt-2 text-[34px] font-bold leading-tight" style={{ fontFamily: 'var(--site-display)' }}>{n.headline}</h1>
        <div className="mt-2 text-[12.5px] text-black/55">By Ledger staff · {fmtDate(n.day, true)}</div>
        <div className="mt-5"><Pic n={n} h={340} caption /></div>
        <p className="mt-5 text-[17px] leading-relaxed" style={{ fontFamily: 'var(--site-display)' }}>{n.body}</p>
        {n.effect !== undefined && n.symbol && <p className="mt-4 rounded bg-[#f4efe6] p-3 text-[13px]">Shares of <b>{n.symbol}</b> moved {n.effect >= 0 ? 'up' : 'down'} {Math.abs(n.effect * 100).toFixed(1)}% on the news.</p>}
        {co && <p className="mt-4 text-[13.5px] text-black/70">{co.name} ({co.sector}) employs around {co.employees.toLocaleString()} people and was founded in {co.founded}. {co.ceo} is chief executive.</p>}
        <div className="mt-8 border-t border-black/15 pt-4"><div className="mb-2 text-[12px] font-bold uppercase tracking-widest">More stories</div>{news.filter((x) => x.id !== n.id && x.category === n.category).slice(0, 4).map((x) => <div key={x.id} className="mb-1"><A to={'/article/' + x.id} go={go} className="text-[14.5px] hover:underline">{x.headline}</A></div>)}</div>
      </article>
    ) : <NotFound go={go} home="/" brand="The Daily Ledger" color="#111" />;
  } else if (path === '/markets') {
    body = (
      <div className="px-8 py-6">
        <h2 className="mb-4 text-[28px] font-bold" style={{ fontFamily: 'var(--site-display)' }}>Market data · {d.dom} {MONTHS[d.month]}</h2>
        <table className="w-full text-[13px]">
          <thead><tr className="border-b-2 border-black text-left"><th className="py-1">Symbol</th><th>Name</th><th>Type</th><th className="text-right">Price</th><th className="text-right">Day</th><th className="text-right">30 days</th></tr></thead>
          <tbody>{g.assets.map((a) => {
            const prev = a.history[a.history.length - 2] ?? a.price;
            const m = a.history[a.history.length - 31] ?? a.history[0];
            const ch = (a.price / prev - 1) * 100;
            const ch30 = (a.price / m - 1) * 100;
            return <tr key={a.symbol} className="border-b border-black/10"><td className="py-1.5 font-mono font-bold">{a.symbol}</td><td>{a.name}</td><td className="capitalize text-black/60">{a.kind}</td><td className="text-right tabular-nums">{a.price.toFixed(2)}</td><td className={`text-right tabular-nums ${ch >= 0 ? 'text-[#15803d]' : 'text-[#b91c1c]'}`}>{ch >= 0 ? '+' : ''}{ch.toFixed(2)}%</td><td className={`text-right tabular-nums ${ch30 >= 0 ? 'text-[#15803d]' : 'text-[#b91c1c]'}`}>{ch30 >= 0 ? '+' : ''}{ch30.toFixed(1)}%</td></tr>;
          })}</tbody>
        </table>
        <p className="mt-3 text-[12px] text-black/50">Prices are end of day. Past performance does not predict future results.</p>
      </div>
    );
  } else body = <NotFound go={go} home="/" brand="The Daily Ledger" color="#111" />;
  return (
    <div className="min-h-full bg-[#fbf9f4] text-[#111]" style={{ fontFamily: 'var(--site-body)' }}>
      {masthead}
      {body}
      <footer className="border-t border-black/20 px-8 py-5 text-[11.5px] text-black/50">© The Daily Ledger, Port Halden. A fictional newspaper.</footer>
    </div>
  );
}

function Story({ n, go, pic }: { n: NewsItem; go: (u: string) => void; pic?: boolean }) {
  return (
    <div className="border-t border-black/15 pt-3">
      {pic && <A to={'/article/' + n.id} go={go} className="mb-2 block"><Pic n={n} h={130} /></A>}
      <div className="text-[10.5px] font-bold uppercase tracking-widest text-[#b4261b]">{n.category}</div>
      <A to={'/article/' + n.id} go={go} className="mt-1 block text-[18px] font-bold leading-snug hover:underline"><span style={{ fontFamily: 'var(--site-display)' }}>{n.headline}</span></A>
      <p className="mt-1 line-clamp-3 text-[13.5px] text-black/70">{n.body}</p>
      <div className="mt-1 text-[11px] text-black/45">{fmtDate(n.day)}</div>
    </div>
  );
}
