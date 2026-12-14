// The layout both casino sites share: a top bar with the wallet, a collapsible sidebar, the lobby
// (banners, live wins, game rows, latest bets) and the frame every game page sits in.
// Play money only. The other players in the feeds are made up; their results follow the same odds as yours.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { IconType } from 'react-icons';
import {
  PiListBold, PiMagnifyingGlassBold, PiStarFill, PiStarBold, PiCaretLeftBold, PiCaretRightBold, PiCoinsFill, PiPlayFill,
  PiClockCounterClockwiseFill, PiHouseFill, PiSignOutBold, PiCaretDownBold, PiWalletFill, PiShieldCheckFill, PiReceiptFill, PiUsersThreeFill,
} from 'react-icons/pi';
import type { SiteProps } from '../types';
import { useGame } from '../../store/game';
import { A, usd } from '../kit';
import { GameArt, type ArtId } from './art';
import { WalletStrip, type Theme } from './common';

export interface GameInfo {
  id: string;
  path: string;
  name: string;
  art: ArtId;
  cat: string;
  /** Return to player shown on the tile (the best-known setting for games with choices). */
  rtp: number;
  blurb: string;
  tag?: 'New' | 'Hot';
  /** How rounds of this game are named in the wallet history. */
  history: string;
}
export interface NavItem { label: string; to: string; icon: IconType }
export interface CatInfo { id: string; label: string; icon: IconType }
export interface Banner { kicker: string; title: string; sub: string; small?: string; cta: string; to: string; art: ArtId; from: string; via: string }
export interface SiteCfg {
  t: Theme;
  logo: ReactNode;
  provider: string;
  games: GameInfo[];
  cats: CatInfo[];
  banners: Banner[];
  account: NavItem[];
  footer: ReactNode;
}

const pct = (x: number) => (x * 100).toFixed(2) + '%';
const noBar = '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden';
const narrowPref: Record<string, boolean> = {};

// ---------------------------------------------------------------- made-up players (cosmetic only)
function hash(n: number): number {
  let x = n | 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
const NA = ['pier', 'gull', 'tide', 'salt', 'neon', 'north', 'copper', 'mint', 'velvet', 'storm', 'late', 'blue', 'quay', 'rusty', 'lucky', 'night'];
const NB = ['runner', 'fox', 'kid', 'queen', 'owl', 'wave', 'baker', 'miner', 'skipper', 'ace', 'moth', 'pilot', 'otter', 'crow', 'deckhand', 'shark'];
const BETS = [0.5, 1, 1, 2, 2, 5, 5, 10, 10, 20, 25, 50, 100, 250];
const TARGETS = [1.2, 1.5, 2, 2, 3, 5, 10, 25, 100];
export interface FakeBet { n: number; user: string; game: GameInfo; bet: number; mult: number; payout: number }
/** Bet number `n` on the site. The edge matches the real games: P(win at x) = 0.95 ÷ x. */
export function fakeBet(n: number, games: GameInfo[], salt: number): FakeBet {
  const h = (k: number) => hash(n * 7919 + k * 104729 + salt);
  const hidden = h(1) < 0.28;
  const raw = `${NA[Math.floor(h(2) * NA.length)]}_${NB[Math.floor(h(3) * NB.length)]}${h(4) < 0.5 ? Math.floor(h(5) * 99) : ''}`;
  const user = hidden ? 'Hidden' : raw.slice(0, 3) + '•••' + raw.slice(-2);
  const game = games[Math.floor(h(6) * games.length)];
  const bet = BETS[Math.floor(h(7) * BETS.length)];
  const target = TARGETS[Math.floor(h(8) * TARGETS.length)];
  const win = h(9) < 0.95 / target;
  return { n, user, game, bet, mult: win ? target : 0, payout: win ? Math.round(bet * target * 100) / 100 : 0 };
}
function useTick(ms: number) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / ms));
  useEffect(() => {
    const id = window.setInterval(() => setNow(Math.floor(Date.now() / ms)), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}
const playing = (i: number, salt: number) => 30 + Math.floor(hash(i * 31 + Math.floor(Date.now() / 600000) + salt) * 420);
const saltOf = (s: string) => [...s].reduce((t, c) => (t * 31 + c.charCodeAt(0)) | 0, 7);

// ---------------------------------------------------------------- favourites and recent games
function useFavs(domain: string) {
  const flags = useGame((s) => s.game!.flags);
  const act = useGame((s) => s.act);
  const key = (id: string) => `fav:${domain}:${id}`;
  return {
    has: (id: string) => !!flags[key(id)],
    toggle: (id: string) => act((s) => { if (s.flags[key(id)]) delete s.flags[key(id)]; else s.flags[key(id)] = true; }, { quiet: true }),
  };
}
function recentGames(history: { game: string }[] | undefined, games: GameInfo[]): GameInfo[] {
  const out: GameInfo[] = [];
  for (const h of [...(history ?? [])].reverse()) {
    const gi = games.find((x) => h.game.startsWith(x.history));
    if (gi && !out.includes(gi)) out.push(gi);
    if (out.length >= 8) break;
  }
  return out;
}

// ================================================================ shell
export function CasinoShell({ cfg, p, children, wide = false }: { cfg: SiteCfg; p: SiteProps; children: ReactNode; wide?: boolean }) {
  const { t } = cfg;
  const g = useGame((s) => s.game!);
  const acc = g.casino[p.domain];
  const [narrow, setNarrow] = useState(narrowPref[p.domain] ?? false);
  const [q, setQ] = useState(p.query.q ?? '');
  const [menu, setMenu] = useState(false);
  const cat = p.path === '/' ? p.query.cat ?? 'lobby' : null;
  const toggle = () => { narrowPref[p.domain] = !narrow; setNarrow(!narrow); };
  const item = (to: string, label: string, Icon: IconType, active: boolean) => (
    <A key={to + label} to={to} go={p.go} className={`flex items-center gap-3 rounded-md px-3 py-2 text-[13.5px] font-semibold transition hover:brightness-125 ${narrow ? 'justify-center px-0' : ''}`}
      style={active ? { background: t.raised, color: t.text, boxShadow: `inset 3px 0 0 ${t.accent}` } : { color: t.muted }}>
      <Icon size={18} style={{ color: active ? t.accent : undefined }} className="shrink-0" />{!narrow && <span className="truncate">{label}</span>}
    </A>
  );
  const head = (label: string) => !narrow && <div className="px-3 pb-1 pt-4 text-[10.5px] font-bold uppercase tracking-[0.14em]" style={{ color: t.muted, opacity: 0.7 }}>{label}</div>;
  return (
    <div className="flex h-full flex-col font-sans" style={{ background: t.bg, color: t.text }}>
      <header className="z-20 flex h-[60px] shrink-0 items-center gap-3 border-b px-3" style={{ background: t.side, borderColor: t.line }}>
        <button onClick={toggle} aria-label="Toggle menu" className="flex h-9 w-9 items-center justify-center rounded-md hover:brightness-125" style={{ background: t.raised }}><PiListBold size={18} /></button>
        <A to="/" go={p.go} className="flex items-center pr-2">{cfg.logo}</A>
        <form onSubmit={(e) => { e.preventDefault(); p.go(q.trim() ? `/?q=${encodeURIComponent(q.trim())}` : '/'); }} className="ml-2 flex h-9 w-[300px] items-center gap-2 rounded-md px-3" style={{ background: t.raised }}>
          <PiMagnifyingGlassBold size={15} style={{ color: t.muted }} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search games" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:opacity-60" aria-label="Search games" />
        </form>
        <div className="ml-auto flex items-center gap-2">
          {acc ? (
            <>
              <A to={t.cashier} go={p.go} className="flex h-9 items-center gap-2 rounded-l-md pl-3 pr-3 text-[14px] font-bold" style={{ background: t.raised }}>
                <PiCoinsFill size={17} style={{ color: t.accent }} />{usd(acc.wallet)}{acc.bonus > 0 && <span className="text-[11px] font-semibold" style={{ color: t.muted }}>+{usd(acc.bonus)} bonus</span>}
              </A>
              <A to={t.cashier} go={p.go} className="-ml-2 flex h-9 items-center gap-1.5 rounded-r-md px-4 text-[13.5px] font-black" style={{ background: t.accent, color: t.onAccent }}><PiWalletFill size={16} /> Wallet</A>
              <div className="relative">
                <button onClick={() => setMenu(!menu)} className="flex h-9 items-center gap-1.5 rounded-md pl-1 pr-2 hover:brightness-125" style={{ background: t.raised }}>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-black uppercase" style={{ background: t.accent, color: t.onAccent }}>{(p.session ?? '?')[0]}</span>
                  <PiCaretDownBold size={12} style={{ color: t.muted }} />
                </button>
                {menu && (
                  <div className="absolute right-0 top-11 z-30 w-[210px] overflow-hidden rounded-lg border py-1 text-[13px]" style={{ background: t.side, borderColor: t.line }} onMouseLeave={() => setMenu(false)}>
                    <div className="border-b px-3 py-2" style={{ borderColor: t.line }}><div className="font-bold">{p.session}</div><div className="text-[11.5px]" style={{ color: t.muted }}>Play money account</div></div>
                    {([[t.cashier, 'Wallet', PiWalletFill], [`${t.cashier}?tab=history`, 'Bet history', PiReceiptFill], ['/limits', 'Limits & breaks', PiShieldCheckFill]] as const).map(([to, l, I]) => (
                      <A key={l} to={to} go={(u) => { setMenu(false); p.go(u); }} className="flex items-center gap-2.5 px-3 py-2 hover:brightness-125" style={{ color: t.text }}><I size={16} style={{ color: t.muted }} />{l}</A>
                    ))}
                    <button onClick={() => { setMenu(false); p.setSession(null); p.go('/'); }} className="flex w-full items-center gap-2.5 border-t px-3 py-2 text-left hover:brightness-125" style={{ borderColor: t.line }}><PiSignOutBold size={16} style={{ color: t.muted }} />Sign out</button>
                  </div>
                )}
              </div>
            </>
          ) : p.session ? (
            <A to={t.cashier} go={p.go} className="flex h-9 items-center rounded-md px-4 text-[13.5px] font-black" style={{ background: t.accent, color: t.onAccent }}>Open wallet</A>
          ) : (
            <>
              <A to="/signin" go={p.go} className="flex h-9 items-center rounded-md px-4 text-[13.5px] font-bold" style={{ background: t.raised }}>Sign in</A>
              <A to="/signin" go={p.go} className="flex h-9 items-center rounded-md px-4 text-[13.5px] font-black" style={{ background: t.accent, color: t.onAccent }}>Register</A>
            </>
          )}
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        <aside className={`${narrow ? 'w-[60px] px-1.5' : 'w-[214px] px-2.5'} flex shrink-0 flex-col overflow-y-auto border-r pb-3 pt-2 ${noBar}`} style={{ background: t.side, borderColor: t.line }}>
          {item('/', 'Lobby', PiHouseFill, cat === 'lobby')}
          {item('/?cat=fav', 'Favourites', PiStarFill, cat === 'fav')}
          {item('/?cat=recent', 'Recently played', PiClockCounterClockwiseFill, cat === 'recent')}
          {head('Games')}
          {cfg.cats.map((c) => item(`/?cat=${c.id}`, c.label, c.icon, cat === c.id || (!cat && cfg.games.some((x) => x.path === p.path && x.cat === c.id))))}
          {head('Account')}
          {cfg.account.map((n) => item(n.to, n.label, n.icon, p.path === n.to))}
          {!narrow && (
            <div className="mt-auto rounded-lg border p-3 text-[11.5px] leading-snug" style={{ borderColor: t.line, color: t.muted }}>
              <div className="mb-1 flex items-center gap-1.5 font-bold" style={{ color: t.text }}><span className="rounded border px-1 text-[10px]" style={{ borderColor: t.muted }}>18+</span> Play money only</div>
              No real money, prizes or cash-out. Lifetime result, all casinos: <b style={{ color: g.stats.gamblingNet < 0 ? t.lose : t.win }}>{usd(g.stats.gamblingNet, true)}</b>
            </div>
          )}
        </aside>
        <main className="min-w-0 flex-1 overflow-y-auto">
          <div className={`mx-auto px-6 py-5 ${wide ? 'max-w-[1240px]' : 'max-w-[1180px]'}`}>{children}</div>
          <footer className="mt-6 border-t px-6 py-6 text-[12px]" style={{ borderColor: t.line, color: t.muted, background: t.side }}>
            <div className="mx-auto grid max-w-[1180px] grid-cols-[1.4fr_1fr_1fr] gap-6">
              <div>{cfg.logo}<div className="mt-2 max-w-[360px]">{cfg.footer}</div></div>
              <div><div className="mb-2 font-bold" style={{ color: t.text }}>Games</div>{cfg.cats.map((c) => <A key={c.id} to={`/?cat=${c.id}`} go={p.go} className="block py-0.5 hover:underline">{c.label}</A>)}</div>
              <div><div className="mb-2 font-bold" style={{ color: t.text }}>Help</div>{cfg.account.map((n) => <A key={n.to} to={n.to} go={p.go} className="block py-0.5 hover:underline">{n.label}</A>)}</div>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}

// ================================================================ tiles and rows
export function GameTile({ g: gi, p, t, salt, idx }: { g: GameInfo; p: SiteProps; t: Theme; salt: number; idx: number }) {
  const fav = useFavs(p.domain);
  const on = fav.has(gi.id);
  return (
    <div className="group relative w-full">
      <A to={gi.path} go={p.go} className="relative block aspect-[3/4] overflow-hidden rounded-lg transition duration-200 group-hover:-translate-y-1">
        <GameArt id={gi.art} />
        <div className="absolute inset-x-0 bottom-0 px-2.5 pb-2.5 pt-10" style={{ background: 'linear-gradient(transparent, rgba(0,0,0,.78))' }}>
          <div className="font-serif text-[17px] font-black uppercase italic leading-[1.05] text-white" style={{ textShadow: '0 2px 0 rgba(0,0,0,.5)' }}>{gi.name}</div>
          <div className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-white/70">RTP {pct(gi.rtp)}</div>
        </div>
        {gi.tag && <span className="absolute left-2 top-2 rounded px-1.5 py-0.5 text-[10px] font-black uppercase" style={{ background: gi.tag === 'New' ? t.accent : '#ff4d4d', color: gi.tag === 'New' ? t.onAccent : '#fff' }}>{gi.tag}</span>}
        <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition group-hover:opacity-100">
          <span className="flex h-12 w-12 items-center justify-center rounded-full" style={{ background: t.accent, color: t.onAccent }}><PiPlayFill size={22} /></span>
        </div>
      </A>
      <button onClick={() => fav.toggle(gi.id)} aria-label={on ? 'Remove from favourites' : 'Add to favourites'} className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/45 text-white opacity-80 hover:opacity-100">
        {on ? <PiStarFill size={14} color="#ffd34d" /> : <PiStarBold size={14} />}
      </button>
      <div className="mt-1.5 flex items-center gap-1.5 text-[11px]" style={{ color: t.muted }}>
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: t.win }} />{playing(idx, salt)} playing
      </div>
    </div>
  );
}

function Row({ title, icon: Icon, games, p, cfg, all }: { title: string; icon: IconType; games: GameInfo[]; p: SiteProps; cfg: SiteCfg; all?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const salt = saltOf(p.domain);
  const { t } = cfg;
  if (!games.length) return null;
  const scroll = (d: number) => ref.current?.scrollBy({ left: d * 480, behavior: 'smooth' });
  return (
    <section className="mt-7">
      <div className="mb-2.5 flex items-center gap-2">
        <Icon size={18} style={{ color: t.accent }} />
        <h2 className="text-[16px] font-bold">{title}</h2>
        <div className="ml-auto flex items-center gap-1.5">
          {all && <A to={all} go={p.go} className="mr-1 rounded-md px-3 py-1.5 text-[12px] font-bold" style={{ background: t.raised }}>View all</A>}
          <button onClick={() => scroll(-1)} aria-label="Scroll left" className="flex h-7 w-7 items-center justify-center rounded-md" style={{ background: t.raised }}><PiCaretLeftBold size={13} /></button>
          <button onClick={() => scroll(1)} aria-label="Scroll right" className="flex h-7 w-7 items-center justify-center rounded-md" style={{ background: t.raised }}><PiCaretRightBold size={13} /></button>
        </div>
      </div>
      <div ref={ref} className={`grid auto-cols-[148px] grid-flow-col gap-3 overflow-x-auto pb-1 ${noBar}`}>
        {games.map((x) => <GameTile key={x.id} g={x} p={p} t={t} salt={salt} idx={cfg.games.indexOf(x)} />)}
      </div>
    </section>
  );
}

function Grid({ games, p, cfg, empty }: { games: GameInfo[]; p: SiteProps; cfg: SiteCfg; empty: ReactNode }) {
  const salt = saltOf(p.domain);
  if (!games.length) return <div className="mt-6 rounded-lg border px-6 py-12 text-center text-[13.5px]" style={{ borderColor: cfg.t.line, color: cfg.t.muted }}>{empty}</div>;
  return <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(148px,1fr))] gap-3">{games.map((x) => <GameTile key={x.id} g={x} p={p} t={cfg.t} salt={salt} idx={cfg.games.indexOf(x)} />)}</div>;
}

function Banners({ cfg, p }: { cfg: SiteCfg; p: SiteProps }) {
  const [off, setOff] = useState(0);
  const n = cfg.banners.length;
  const show = [0, 1, 2].map((i) => cfg.banners[(off + i) % n]);
  const { t } = cfg;
  return (
    <div className="relative">
      <div className="grid grid-cols-3 gap-3">
        {show.map((b, i) => (
          <div key={b.title + i} className="relative h-[200px] overflow-hidden rounded-xl" style={{ background: `linear-gradient(120deg, ${b.from}, ${b.via})` }}>
            <div className="absolute -right-6 bottom-[-40px] h-[230px] w-[170px] rotate-[8deg] overflow-hidden rounded-xl opacity-95 shadow-2xl"><GameArt id={b.art} /></div>
            <div className="relative z-10 flex h-full max-w-[62%] flex-col p-5">
              <div className="text-[10.5px] font-black uppercase tracking-[0.16em] text-white/75">{b.kicker}</div>
              <div className="mt-1 font-serif text-[22px] font-black leading-[1.08] text-white">{b.title}</div>
              <div className="mt-1 text-[12px] leading-snug text-white/85">{b.sub}</div>
              <div className="mt-auto flex items-center gap-2">
                <A to={b.to} go={p.go} className="rounded-md px-4 py-2 text-[12.5px] font-black" style={{ background: '#fff', color: '#111' }}>{b.cta}</A>
              </div>
              {b.small && <div className="mt-1.5 text-[9.5px] leading-tight text-white/70">{b.small}</div>}
            </div>
          </div>
        ))}
      </div>
      {n > 3 && <>
        <button onClick={() => setOff((off + n - 1) % n)} aria-label="Previous banner" className="absolute -left-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border" style={{ background: t.side, borderColor: t.line }}><PiCaretLeftBold size={14} /></button>
        <button onClick={() => setOff((off + 1) % n)} aria-label="Next banner" className="absolute -right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border" style={{ background: t.side, borderColor: t.line }}><PiCaretRightBold size={14} /></button>
      </>}
    </div>
  );
}

function LiveWins({ cfg, p }: { cfg: SiteCfg; p: SiteProps }) {
  const tick = useTick(2600);
  const salt = saltOf(p.domain);
  const mine = useGame((s) => s.game!.casino[p.domain]?.history.at(-1));
  const { t } = cfg;
  const wins: FakeBet[] = [];
  for (let n = tick; wins.length < 14 && n > tick - 400; n--) {
    const b = fakeBet(n, cfg.games, salt);
    if (b.payout > b.bet) wins.push(b);
  }
  const myGame = mine && mine.payout > mine.stake ? cfg.games.find((x) => mine.game.startsWith(x.history)) : undefined;
  return (
    <section className="mt-6">
      <div className="mb-2.5 flex items-center gap-2">
        <span className="relative flex h-2.5 w-2.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60" style={{ background: t.win }} /><span className="relative inline-flex h-2.5 w-2.5 rounded-full" style={{ background: t.win }} /></span>
        <h2 className="text-[16px] font-bold">Live wins</h2>
        <span className="text-[11.5px]" style={{ color: t.muted }}>Other players are simulated with the same odds as you.</span>
      </div>
      <div className={`flex gap-2 overflow-x-auto ${noBar}`}>
        {myGame && mine && (
          <A to={myGame.path} go={p.go} className="w-[92px] shrink-0">
            <div className="relative aspect-[3/4] overflow-hidden rounded-md ring-2" style={{ ['--tw-ring-color' as string]: t.accent }}><GameArt id={myGame.art} /></div>
            <div className="mt-1 truncate text-[11px] font-bold" style={{ color: t.accent }}>You</div>
            <div className="text-[11.5px] font-bold" style={{ color: t.win }}>{usd(mine.payout)}</div>
          </A>
        )}
        {wins.map((b) => (
          <A key={b.n} to={b.game.path} go={p.go} className="w-[92px] shrink-0">
            <div className="relative aspect-[3/4] overflow-hidden rounded-md"><GameArt id={b.game.art} /></div>
            <div className="mt-1 truncate text-[11px]" style={{ color: t.muted }}>{b.user}</div>
            <div className="text-[11.5px] font-bold" style={{ color: t.win }}>{usd(b.payout)}</div>
          </A>
        ))}
      </div>
    </section>
  );
}

function LatestBets({ cfg, p }: { cfg: SiteCfg; p: SiteProps }) {
  const tick = useTick(1800);
  const [tab, setTab] = useState<'all' | 'mine' | 'big'>('all');
  const history = useGame((s) => s.game!.casino[p.domain]?.history);
  const salt = saltOf(p.domain);
  const { t } = cfg;
  let rows: { key: string; game: string; user: string; bet: number; mult: number; payout: number; you?: boolean }[] = [];
  if (tab === 'mine') {
    rows = [...(history ?? [])].reverse().slice(0, 10).map((h, i) => ({ key: 'm' + i, game: h.game, user: p.session ?? 'You', bet: h.stake, mult: h.stake ? h.payout / h.stake : 0, payout: h.payout, you: true }));
  } else {
    for (let n = tick; rows.length < 10 && n > tick - 2000; n--) {
      const b = fakeBet(n, cfg.games, salt);
      if (tab === 'big' && b.bet < 50) continue;
      rows.push({ key: String(n), game: b.game.name, user: b.user, bet: b.bet, mult: b.mult, payout: b.payout });
    }
  }
  return (
    <section className="mt-8 overflow-hidden rounded-xl border" style={{ borderColor: t.line, background: t.side }}>
      <div className="flex items-center gap-1 border-b p-2" style={{ borderColor: t.line }}>
        {([['all', 'All bets'], ['big', 'High rollers'], ['mine', 'My bets']] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className="rounded-md px-3.5 py-1.5 text-[12.5px] font-bold" style={tab === k ? { background: t.raised, color: t.text } : { color: t.muted }}>{l}</button>
        ))}
        <span className="ml-auto flex items-center gap-1.5 pr-2 text-[11.5px]" style={{ color: t.muted }}><PiUsersThreeFill size={14} /> {cfg.games.reduce((s, _, i) => s + playing(i, salt), 0).toLocaleString()} players online</span>
      </div>
      {rows.length === 0 ? <div className="px-4 py-8 text-center text-[13px]" style={{ color: t.muted }}>{tab === 'mine' ? 'You have not played here yet.' : 'No bets yet.'}</div> : (
        <table className="w-full text-[12.5px]">
          <thead><tr className="text-left" style={{ color: t.muted }}><th className="px-4 py-2 font-semibold">Game</th><th className="font-semibold">Player</th><th className="text-right font-semibold">Bet</th><th className="text-right font-semibold">Multiplier</th><th className="px-4 text-right font-semibold">Payout</th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.key} style={{ background: i % 2 ? 'transparent' : t.card }}>
                <td className="px-4 py-2 font-semibold">{r.game}</td>
                <td style={{ color: r.you ? t.accent : t.muted }}>{r.user}</td>
                <td className="text-right">{usd(r.bet)}</td>
                <td className="text-right">{r.mult.toFixed(2)}×</td>
                <td className="px-4 text-right font-bold" style={{ color: r.payout > r.bet ? t.win : r.payout > 0 ? t.text : t.muted }}>{r.payout > 0 ? usd(r.payout) : `−${usd(r.bet)}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

// ================================================================ lobby
export function Lobby({ cfg, p, intro }: { cfg: SiteCfg; p: SiteProps; intro?: ReactNode }) {
  const g = useGame((s) => s.game!);
  const fav = useFavs(p.domain);
  const { t } = cfg;
  const cat = p.query.cat ?? 'lobby';
  const q = (p.query.q ?? '').trim().toLowerCase();
  const recent = recentGames(g.casino[p.domain]?.history, cfg.games);
  const tabs = [{ id: 'lobby', label: 'Lobby', icon: PiHouseFill }, ...cfg.cats];
  const pill = (id: string, label: string, Icon: IconType) => (
    <A key={id} to={id === 'lobby' ? '/' : `/?cat=${id}`} go={p.go} className="flex shrink-0 items-center gap-2 rounded-md px-3.5 py-2 text-[13px] font-bold"
      style={cat === id && !q ? { background: t.accent, color: t.onAccent } : { background: t.raised, color: t.muted }}>
      <Icon size={15} />{label}
    </A>
  );
  let body: ReactNode;
  if (q) {
    const hits = cfg.games.filter((x) => (x.name + ' ' + x.blurb + ' ' + x.cat).toLowerCase().includes(q));
    body = <><h2 className="mt-6 text-[16px] font-bold">Results for “{p.query.q}”</h2><Grid games={hits} p={p} cfg={cfg} empty={<>No games match “{p.query.q}”. <A to="/" go={p.go} className="underline">Back to the lobby</A></>} /></>;
  } else if (cat === 'fav') {
    body = <><h2 className="mt-6 text-[16px] font-bold">Favourites</h2><Grid games={cfg.games.filter((x) => fav.has(x.id))} p={p} cfg={cfg} empty="Tap the star on any game to keep it here." /></>;
  } else if (cat === 'recent') {
    body = <><h2 className="mt-6 text-[16px] font-bold">Recently played</h2><Grid games={recent} p={p} cfg={cfg} empty="Games you play will show up here." /></>;
  } else if (cat !== 'lobby') {
    const c = cfg.cats.find((x) => x.id === cat);
    body = <><h2 className="mt-6 text-[16px] font-bold">{c?.label ?? 'Games'}</h2><Grid games={cfg.games.filter((x) => x.cat === cat)} p={p} cfg={cfg} empty="No games here yet." /></>;
  } else {
    body = (
      <>
        <LiveWins cfg={cfg} p={p} />
        {recent.length > 0 && <Row title="Continue playing" icon={PiClockCounterClockwiseFill} games={recent} p={p} cfg={cfg} all="/?cat=recent" />}
        <Row title={cfg.provider} icon={PiStarFill} games={cfg.games} p={p} cfg={cfg} />
        {cfg.cats.map((c) => <Row key={c.id} title={c.label} icon={c.icon} games={cfg.games.filter((x) => x.cat === c.id)} p={p} cfg={cfg} all={`/?cat=${c.id}`} />)}
        {intro}
        <LatestBets cfg={cfg} p={p} />
      </>
    );
  }
  return (
    <div>
      {(cat === 'lobby' && !q) && <Banners cfg={cfg} p={p} />}
      {g.casino[p.domain] && <div className="mt-4"><WalletStrip domain={p.domain} t={t} /></div>}
      <div className={`mt-5 flex gap-2 overflow-x-auto ${noBar}`}>
        {tabs.map((c) => pill(c.id, c.label, c.icon))}
        {pill('fav', 'Favourites', PiStarFill)}
      </div>
      {body}
    </div>
  );
}

// ================================================================ the frame around a game
export function GamePage({ cfg, p, id, controls, stage, footer }: { cfg: SiteCfg; p: SiteProps; id: string; controls: ReactNode; stage: ReactNode; footer?: ReactNode }) {
  const { t } = cfg;
  const gi = cfg.games.find((x) => x.id === id)!;
  const fav = useFavs(p.domain);
  const on = fav.has(id);
  const cat = cfg.cats.find((c) => c.id === gi.cat);
  const others = cfg.games.filter((x) => x.id !== id);
  return (
    <div>
      <div className="mb-3 flex items-center gap-2 text-[12.5px]" style={{ color: t.muted }}>
        <A to="/" go={p.go} className="hover:underline">Lobby</A><PiCaretRightBold size={10} />
        {cat && <><A to={`/?cat=${cat.id}`} go={p.go} className="hover:underline">{cat.label}</A><PiCaretRightBold size={10} /></>}
        <span style={{ color: t.text }}>{gi.name}</span>
      </div>
      <div className="overflow-hidden rounded-xl border" style={{ borderColor: t.line }}>
        <div className="grid min-h-[500px] grid-cols-[300px_1fr]">
          <div className="flex flex-col gap-3.5 border-r p-4" style={{ background: t.side, borderColor: t.line }}>{controls}</div>
          <div className="relative min-w-0" style={{ background: t.bg }}>{stage}</div>
        </div>
        <div className="flex items-center gap-3 border-t px-4 py-2.5 text-[12.5px]" style={{ background: t.side, borderColor: t.line }}>
          <span className="font-serif text-[15px] font-black">{gi.name}</span>
          <span style={{ color: t.muted }}>{cfg.provider}</span>
          <span className="rounded px-2 py-0.5 text-[11px] font-bold" style={{ background: t.raised }}>RTP {pct(gi.rtp)}</span>
          <button onClick={() => fav.toggle(id)} className="ml-auto flex items-center gap-1.5 rounded-md px-2.5 py-1 font-semibold" style={{ background: t.raised }}>
            {on ? <PiStarFill size={14} color="#ffd34d" /> : <PiStarBold size={14} />}{on ? 'Favourite' : 'Add to favourites'}
          </button>
        </div>
      </div>
      <div className="mt-3"><WalletStrip domain={p.domain} t={t} /></div>
      {footer && <div className="mt-4 text-[12.5px] leading-relaxed" style={{ color: t.muted }}>{footer}</div>}
      <Row title={`More from ${cfg.provider}`} icon={PiStarFill} games={others} p={p} cfg={cfg} />
    </div>
  );
}

/** "/signin": shows the gate, then returns to the lobby. */
export function SignedIn({ p, t }: { p: SiteProps; t: Theme }) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    p.go('/');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <div className="py-16 text-center text-[13px]" style={{ color: t.muted }}>Signed in. Taking you to the lobby…</div>;
}
