// gildedgull.bet: a fictional harbour-front casino. Play money only.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Anchor, Bell, Bird, Cherry, Citrus, Spade, CircleDot, Ticket, Landmark, Lightbulb } from 'lucide-react';
import type { SiteProps } from '../types';
import { useGame } from '../../store/game';
import { A, NotFound, usd } from '../kit';
import { ReadMarker } from '../banks/Harborline';
import { Gate, WalletStrip, StakeInput, Cashier, SafePlay, Card, Note, type Theme, type Msg } from './common';
import { playSlots, playRoulette, bjStart, bjMove, buyScratchTicket, revealScratch } from '../../engine/casino/play';
import {
  slotsExactRTP, handValue, betWins, bjBasicStrategy, bjCanDouble, bjCanSplit, pocketColor, pocketLabel, rouletteExactRTP, scratchExactRTP,
  type BJState, type Card as PlayingCard, type RouletteBet, type SlotSpin,
} from '../../engine/casino/games';
import { SLOT_STRIP, SLOT_PAYS, SLOT_LINES, SLOT_CHERRY_PARTIAL, SCRATCH_TICKETS, BONUS_MAX, BONUS_WAGER_MULT, type SlotSymbol, type ScratchKind } from '../../config/casino';
import { sfx } from '../../os/sound';

const T: Theme = { brand: 'Gilded Gull', accent: '#d4af37', card: '#10302a', line: '#24493f', text: '#f5efe0', muted: '#a9b8ad' };
const BG = '#0a1f1b';
const pct = (x: number) => (x * 100).toFixed(2) + '%';

const NAV: [string, string][] = [['/slots', 'Slots'], ['/blackjack', 'Blackjack'], ['/roulette', 'Roulette'], ['/scratch', 'Scratch cards'], ['/cashier', 'Cashier'], ['/rules', 'Odds & rules'], ['/limits', 'Play safe']];

export function GildedGullSite(p: SiteProps) {
  const { path, go, session, setSession } = p;
  const g = useGame((s) => s.game!);
  let page;
  if (path === '/') page = <Lobby p={p} />;
  else if (path === '/slots') page = <Gate p={p} t={T}><Slots p={p} /></Gate>;
  else if (path === '/blackjack') page = <Gate p={p} t={T}><Blackjack p={p} /></Gate>;
  else if (path === '/roulette') page = <Gate p={p} t={T}><Roulette p={p} /></Gate>;
  else if (path === '/scratch') page = <Gate p={p} t={T}><Scratch p={p} /></Gate>;
  else if (path === '/cashier') page = session && g.casino[p.domain] ? <Cashier p={p} t={T} allowBonus /> : <Gate p={p} t={T}><div /></Gate>;
  else if (path === '/rules') page = <Rules />;
  else if (path === '/limits') page = <SafePlay t={T} />;
  else if (path === '/terms') page = <Terms />;
  else page = <NotFound go={go} home="/" brand="Gilded Gull" color={T.accent} />;
  return (
    <div className="min-h-full" style={{ background: BG, color: T.text }}>
      <div className="py-1 text-center text-[11.5px]" style={{ background: '#06140f', color: T.muted }}>
        Play money only · no real money, prizes or cash-out · lifetime result across all casinos: <b style={{ color: g.stats.gamblingNet < 0 ? '#fca5a5' : '#86efac' }}>{usd(g.stats.gamblingNet, true)}</b>
      </div>
      <header className="border-b" style={{ borderColor: T.line }}>
        <div className="mx-auto flex max-w-[1080px] items-center gap-6 px-5 py-3">
          <A to="/" go={go} className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border-2" style={{ borderColor: T.accent }}><Bird size={20} color={T.accent} /></span>
            <span className="font-serif text-[22px] tracking-wide" style={{ color: T.accent }}>Gilded Gull</span>
          </A>
          <nav className="flex flex-1 flex-wrap gap-4 text-[13px]">
            {NAV.map(([to, label]) => <A key={to} to={to} go={go} className={`hover:text-white ${path === to ? 'font-bold text-white' : ''}`} style={{ color: path === to ? undefined : T.muted }}>{label}</A>)}
          </nav>
          {session ? <span className="text-[12.5px]" style={{ color: T.muted }}>{session} · <button onClick={() => setSession(null)} className="underline">sign out</button></span>
            : <A to="/cashier" go={go} className="rounded-full px-4 py-1.5 text-[13px] font-bold text-black" style={{ background: T.accent }}>Join</A>}
        </div>
      </header>
      <main className="mx-auto max-w-[1080px] px-5 py-6">
        {page}
      </main>
      <footer className="border-t py-5 text-center text-[11.5px]" style={{ borderColor: T.line, color: T.muted }}>
        Gilded Gull · Pier 4, Port Halden · <A to="/rules" go={go} className="underline">Odds & rules</A> · <A to="/limits" go={go} className="underline">Play safe</A> · <A to="/terms" go={go} className="underline">Terms</A> · Play money only. Over 18s.
      </footer>
    </div>
  );
}

// ================================================================ lobby
function Lobby({ p }: { p: SiteProps }) {
  const g = useGame((s) => s.game!);
  const games = [
    { to: '/slots', icon: Bird, name: 'Harbour Reels', blurb: 'Three reels, five lines, one golden gull.', rtp: slotsExactRTP() },
    { to: '/blackjack', icon: Spade, name: 'Gull 21', blurb: 'Blackjack pays 2 to 1. A dealer 22 pushes.', rtp: 0.953 },
    { to: '/roulette', icon: CircleDot, name: 'Double-Zero Wheel', blurb: '38 pockets: 0, 00 and 1 to 36.', rtp: rouletteExactRTP() },
    { to: '/scratch', icon: Ticket, name: 'Scratch Gulls', blurb: 'Match three amounts. From $2.', rtp: scratchExactRTP('penny') },
  ];
  return (
    <div>
      <div className="relative overflow-hidden rounded-2xl border p-8" style={{ borderColor: T.line, background: 'linear-gradient(135deg,#123a31,#0a1f1b 60%)' }}>
        <div className="absolute -right-10 -top-10 h-56 w-56 rounded-full opacity-20" style={{ background: `radial-gradient(${T.accent}, transparent 70%)` }} />
        <div className="text-[12px] font-bold uppercase tracking-[0.25em]" style={{ color: T.accent }}>Est. on Pier 4</div>
        <h1 className="mt-2 max-w-[560px] font-serif text-[40px] leading-tight">An evening on the pier, with the odds printed on the wall.</h1>
        <p className="mt-3 max-w-[560px] text-[14px]" style={{ color: T.muted }}>Every game shows its exact return to player. The house keeps between 3% and 6% of everything staked over time, so play for the fun of it, not for the rent.</p>
        <div className="mt-5 flex gap-3">
          <A to="/slots" go={p.go} className="rounded-full px-5 py-2.5 text-[14px] font-bold text-black" style={{ background: T.accent }}>Play Harbour Reels</A>
          <A to="/rules" go={p.go} className="rounded-full border px-5 py-2.5 text-[14px] font-semibold" style={{ borderColor: T.accent, color: T.accent }}>See the odds</A>
        </div>
      </div>
      {p.session && g.casino[p.domain] && <div className="mt-4"><WalletStrip domain={p.domain} t={T} /></div>}
      <div className="mt-6 grid grid-cols-4 gap-4">
        {games.map((x) => (
          <A key={x.to} to={x.to} go={p.go} className="group block rounded-xl border p-5 transition hover:-translate-y-0.5" style={{ background: T.card, borderColor: T.line }}>
            <x.icon size={30} color={T.accent} />
            <div className="mt-3 font-serif text-[19px]">{x.name}</div>
            <div className="mt-1 text-[12.5px]" style={{ color: T.muted }}>{x.blurb}</div>
            <div className="mt-3 text-[11.5px] font-bold uppercase tracking-wider" style={{ color: T.accent }}>Returns {pct(x.rtp)}</div>
          </A>
        ))}
      </div>
      <div className="mt-6 grid grid-cols-[2fr_1fr] gap-4">
        <Card t={T}>
          <div className="font-serif text-[20px]" style={{ color: T.accent }}>Welcome bonus: 100% up to ${BONUS_MAX}*</div>
          <p className="mt-1 text-[13px]" style={{ color: T.muted }}>*Bonus money must be wagered {BONUS_WAGER_MULT} times before you can withdraw anything, including your own deposit. On a $100 bonus that is $3,000 of bets, which costs about $150 on average. Read the <A to="/terms" go={p.go} className="underline">terms</A> before you tick the box.</p>
        </Card>
        <Card t={T}>
          <div className="text-[15px] font-bold">Play safe</div>
          <p className="mt-1 text-[12.5px]" style={{ color: T.muted }}>Daily limits, breaks and your lifetime result.</p>
          <A to="/limits" go={p.go} className="mt-2 inline-block text-[13px] font-bold underline" style={{ color: T.accent }}>Your limits</A>
        </Card>
      </div>
    </div>
  );
}

// ================================================================ Harbour Reels
const SYM: Record<SlotSymbol, { label: string; color: string; draw: (size: number) => ReactNode }> = {
  gull: { label: 'Gull', color: '#f4d77a', draw: (z) => <Bird size={z} color="#f4d77a" strokeWidth={2.2} /> },
  seven: { label: 'Seven', color: '#ef4444', draw: (z) => <span className="font-serif font-black" style={{ fontSize: z * 1.05, color: '#ef4444', lineHeight: 1 }}>7</span> },
  bell: { label: 'Bell', color: '#fbbf24', draw: (z) => <Bell size={z} color="#fbbf24" strokeWidth={2.2} /> },
  anchor: { label: 'Anchor', color: '#7dd3fc', draw: (z) => <Anchor size={z} color="#7dd3fc" strokeWidth={2.2} /> },
  lemon: { label: 'Lemon', color: '#fde047', draw: (z) => <Citrus size={z} color="#fde047" strokeWidth={2.2} /> },
  cherry: { label: 'Cherry', color: '#fb7185', draw: (z) => <Cherry size={z} color="#fb7185" strokeWidth={2.2} /> },
};
const SYMBOLS = Object.keys(SYM) as SlotSymbol[];
const LINE_NAMES = ['Middle row', 'Top row', 'Bottom row', 'Diagonal ↘', 'Diagonal ↗'];

function Slots({ p }: { p: SiteProps }) {
  const act = useGame((s) => s.act);
  const wallet = useGame((s) => s.game!.casino[p.domain]?.wallet ?? 0);
  const [stake, setStake] = useState('5');
  const [grid, setGrid] = useState<SlotSymbol[][]>(() => [0, 1, 2].map((r) => [0, 7, 13].map((st) => SLOT_STRIP[(st + r) % SLOT_STRIP.length])));
  const [stopped, setStopped] = useState([true, true, true]);
  const [result, setResult] = useState<SlotSpin | null>(null);
  const [hold, setHold] = useState<number | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const timers = useRef<number[]>([]);
  const stopRef = useRef([true, true, true]);
  useEffect(() => () => timers.current.forEach((x) => clearTimeout(x)), []);
  const spinning = stopped.some((x) => !x);

  const spin = () => {
    const amt = Number(stake);
    const before = wallet;
    const r = act((s) => playSlots(s, p.domain, amt));
    if (!r.ok) { setMsg({ ok: false, text: r.message }); sfx('bad'); return; }
    const res = r.data!.spin as SlotSpin;
    setMsg(null);
    setResult(null);
    setHold(Math.max(0, before - amt));
    setStopped([false, false, false]);
    stopRef.current = [false, false, false];
    sfx('spin');
    // cosmetic blur while the reels turn; the result was already decided by the seeded engine
    const shuffle = window.setInterval(() => {
      setGrid((old) => old.map((row) => row.map((cell, reel) => (stopRef.current[reel] ? cell : SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]))));
    }, 70);
    timers.current.push(shuffle);
    [0, 1, 2].forEach((reel) => {
      timers.current.push(window.setTimeout(() => {
        stopRef.current = stopRef.current.map((v, i) => (i === reel ? true : v));
        setStopped([...stopRef.current]);
        setGrid((old) => old.map((row, ri) => row.map((cell, i) => (i === reel ? res.grid[ri][reel] : cell))));
        sfx('tick');
        if (reel === 2) {
          clearInterval(shuffle);
          setGrid(res.grid);
          setResult(res);
          setHold(null);
          sfx(res.payout > amt ? 'win' : res.payout > 0 ? 'coin' : 'lose');
        }
      }, 600 + reel * 320));
    });
  };

  const winCells = new Set<string>();
  result?.wins.forEach((w) => {
    const rows = SLOT_LINES[w.line];
    for (let reel = 0; reel < w.count; reel++) winCells.add(`${rows[reel]}-${reel}`);
  });

  return (
    <div>
      <WalletStrip domain={p.domain} t={T} hold={hold} />
      <div className="mt-5 grid grid-cols-[1fr_300px] gap-5">
        <div className="rounded-2xl border-4 p-5" style={{ borderColor: T.accent, background: 'linear-gradient(#0d2823,#081814)' }}>
          <div className="text-center font-serif text-[24px] tracking-widest" style={{ color: T.accent }}>HARBOUR REELS</div>
          <div className="mx-auto mt-4 grid w-fit grid-cols-3 gap-2 rounded-xl bg-black/40 p-3">
            {[0, 1, 2].map((row) => [0, 1, 2].map((reel) => {
              const sym = grid[row][reel];
              const win = winCells.has(`${row}-${reel}`) && !spinning;
              return (
                <div key={`${row}-${reel}`} className={`flex h-[104px] w-[120px] items-center justify-center rounded-lg border-2 transition ${!stopped[reel] ? 'blur-[1.5px]' : ''}`}
                  style={{ background: win ? '#2a2410' : '#f8f4e8', borderColor: win ? T.accent : 'transparent', boxShadow: win ? `0 0 18px ${T.accent}` : undefined }}>
                  <div className="flex h-[64px] w-[64px] items-center justify-center rounded-full" style={{ background: win ? 'transparent' : '#10302a' }}>{SYM[sym].draw(40)}</div>
                </div>
              );
            }))}
          </div>
          <div className="mt-5 flex items-end justify-center gap-4">
            <StakeInput value={stake} onChange={setStake} t={T} presets={[1, 2, 5, 10, 20]} disabled={spinning} />
            <button onClick={spin} disabled={spinning} className="rounded-full px-10 py-3 text-[16px] font-black tracking-wider text-black disabled:opacity-50" style={{ background: `linear-gradient(${T.accent},#a8841f)` }}>{spinning ? 'SPINNING…' : 'SPIN'}</button>
          </div>
          <div className="mt-3 min-h-[44px] text-center text-[14px]">
            {result && !spinning && (result.payout > 0
              ? <div><b style={{ color: T.accent }}>Paid {usd(result.payout)}</b> <span style={{ color: T.muted }}>· {result.wins.map((w) => `${LINE_NAMES[w.line]}: ${w.count} × ${SYM[w.symbol].label}`).join(' · ')}</span></div>
              : <span style={{ color: T.muted }}>No win this spin.</span>)}
            <Note msg={msg} />
          </div>
        </div>
        <Card t={T}>
          <div className="font-serif text-[18px]" style={{ color: T.accent }}>Pays per line</div>
          <p className="text-[12px]" style={{ color: T.muted }}>Your stake is split across 5 lines. Wins pay a multiple of the line stake, stake included.</p>
          <table className="mt-2 w-full text-[13px]">
            <tbody>
              {SYMBOLS.map((k) => (
                <tr key={k} className="border-t" style={{ borderColor: T.line }}>
                  <td className="flex items-center gap-1 py-1.5">{SYM[k].draw(18)}{SYM[k].draw(18)}{SYM[k].draw(18)}</td>
                  <td className="text-right font-bold">{SLOT_PAYS[k]}×</td>
                </tr>
              ))}
              <tr className="border-t" style={{ borderColor: T.line }}><td className="flex items-center gap-1 py-1.5">{SYM.cherry.draw(18)}{SYM.cherry.draw(18)} <span style={{ color: T.muted }}>from left</span></td><td className="text-right font-bold">{SLOT_CHERRY_PARTIAL.two}×</td></tr>
              <tr className="border-t" style={{ borderColor: T.line }}><td className="flex items-center gap-1 py-1.5">{SYM.cherry.draw(18)} <span style={{ color: T.muted }}>first reel</span></td><td className="text-right font-bold">{SLOT_CHERRY_PARTIAL.one}×</td></tr>
            </tbody>
          </table>
          <div className="mt-3 text-[12px]" style={{ color: T.muted }}>Return to player: <b style={{ color: T.text }}>{pct(slotsExactRTP())}</b>, worked out exactly from the reel strips on the <A to="/rules" go={p.go} className="underline">odds page</A>.</div>
        </Card>
      </div>
    </div>
  );
}

// ================================================================ Gull 21
const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

function PlayCard({ c, hidden = false }: { c: PlayingCard; hidden?: boolean }) {
  if (hidden) return <div className="flex h-[104px] w-[74px] items-center justify-center rounded-lg border-2 border-white/80 shadow-lg" style={{ background: `repeating-linear-gradient(45deg,#7f1d1d,#7f1d1d 6px,#991b1b 6px,#991b1b 12px)` }}><Bird size={26} color="#fde68a" /></div>;
  const red = c.suit === 1 || c.suit === 2;
  return (
    <div className="relative h-[104px] w-[74px] rounded-lg bg-white shadow-lg" style={{ color: red ? '#c81e1e' : '#111' }}>
      <div className="absolute left-1.5 top-1 text-[16px] font-bold leading-none">{RANKS[c.rank]}<div className="text-[14px]">{SUITS[c.suit]}</div></div>
      <div className="flex h-full items-center justify-center text-[34px]">{SUITS[c.suit]}</div>
      <div className="absolute bottom-1 right-1.5 rotate-180 text-[16px] font-bold leading-none">{RANKS[c.rank]}<div className="text-[14px]">{SUITS[c.suit]}</div></div>
    </div>
  );
}

const OUTCOME: Record<string, string> = { blackjack: 'Blackjack! Pays 2 to 1', win: 'Win', push: 'Push', push22: 'Dealer 22: push', lose: 'Lose', bust: 'Bust' };

function Blackjack({ p }: { p: SiteProps }) {
  const act = useGame((s) => s.act);
  const live = useGame((s) => s.game!.casinoPending?.bj);
  const [stake, setStake] = useState('10');
  const [last, setLast] = useState<BJState | null>(null);
  const [hint, setHint] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const st = live?.state ?? last;
  const playing = !!live && live.state.phase === 'player';

  const deal = () => {
    const r = act((s) => bjStart(s, p.domain, Number(stake)));
    setMsg(r.ok && r.data?.done ? { ok: true, text: r.message } : r.ok ? null : { ok: false, text: r.message });
    if (r.ok) { sfx('open'); if (r.data?.done) { setLast(r.data.state as BJState); sfx((r.data.state as BJState).payout > 0 ? 'win' : 'lose'); } else setLast(null); }
    else sfx('bad');
  };
  const move = (a: 'hit' | 'stand' | 'double' | 'split') => {
    const r = act((s) => bjMove(s, a));
    if (!r.ok) { setMsg({ ok: false, text: r.message }); sfx('bad'); return; }
    sfx('click');
    if (r.data?.done) {
      setLast(r.data.state as BJState);
      setMsg({ ok: true, text: r.message });
      const res = r.data.state as BJState;
      const staked = res.hands.reduce((t, h) => t + h.stake, 0);
      sfx(res.payout > staked ? 'win' : res.payout === staked ? 'coin' : 'lose');
    } else setMsg(null);
  };
  const advice = playing && st ? bjBasicStrategy(st) : null;
  const dv = st ? handValue(st.phase === 'done' ? st.dealer : [st.dealer[0]]).total : 0;

  return (
    <div>
      <WalletStrip domain={p.domain} t={T} />
      <div className="mt-5 rounded-[40px] border-[10px] p-6" style={{ borderColor: '#4a2f12', background: 'radial-gradient(ellipse at center,#16653f,#0b3b25 75%)' }}>
        <div className="text-center font-serif text-[14px] tracking-[0.3em] text-[#fde68a]/80">BLACKJACK PAYS 2 TO 1 · DEALER STANDS ON 17 · DEALER 22 PUSHES</div>
        <div className="mt-4 min-h-[150px] text-center">
          <div className="text-[12px] font-bold uppercase tracking-wider text-white/70">Dealer {st ? `· ${dv}` : ''}</div>
          <div className="mt-2 flex justify-center gap-2">
            {st ? st.dealer.map((c, i) => <PlayCard key={i} c={c} hidden={i === 1 && st.phase === 'player'} />) : <div className="h-[104px]" />}
          </div>
        </div>
        <div className="mt-6 flex min-h-[170px] justify-center gap-10">
          {st ? st.hands.map((h, i) => {
            const v = handValue(h.cards);
            const active = playing && st.active === i;
            const res = st.phase === 'done' ? st.results[i] : null;
            return (
              <div key={i} className={`rounded-xl p-3 text-center ${active ? 'ring-2 ring-[#fde68a]' : ''}`}>
                <div className="flex justify-center">{h.cards.map((c, j) => <div key={j} style={{ marginLeft: j ? -26 : 0 }}><PlayCard c={c} /></div>)}</div>
                <div className="mt-2 text-[13px] font-bold text-white">{v.soft && v.total <= 21 ? 'Soft ' : ''}{v.total} · stake {usd(h.stake)}{h.doubled ? ' (doubled)' : ''}</div>
                {res && <div className="mt-1 text-[13px] font-black" style={{ color: res.payout > h.stake ? '#fde68a' : res.payout === h.stake ? '#e5e7eb' : '#fca5a5' }}>{OUTCOME[res.outcome]}{res.payout ? ` · ${usd(res.payout)}` : ''}</div>}
              </div>
            );
          }) : <div className="self-center text-[14px] text-white/70">Place your stake and deal.</div>}
        </div>
        <div className="mt-4 flex items-end justify-center gap-3">
          {playing ? (
            <>
              <button onClick={() => move('hit')} className="rounded-full bg-white px-6 py-2.5 text-[14px] font-bold text-black">Hit</button>
              <button onClick={() => move('stand')} className="rounded-full bg-white px-6 py-2.5 text-[14px] font-bold text-black">Stand</button>
              <button disabled={!bjCanDouble(st!)} onClick={() => move('double')} className="rounded-full px-6 py-2.5 text-[14px] font-bold text-black disabled:opacity-40" style={{ background: T.accent }}>Double</button>
              <button disabled={!bjCanSplit(st!)} onClick={() => move('split')} className="rounded-full px-6 py-2.5 text-[14px] font-bold text-black disabled:opacity-40" style={{ background: T.accent }}>Split</button>
            </>
          ) : (
            <>
              <StakeInput value={stake} onChange={setStake} t={{ ...T, line: '#ffffff55', muted: '#ffffffaa' }} presets={[5, 10, 25, 50]} />
              <button onClick={deal} className="rounded-full px-10 py-2.5 text-[15px] font-black text-black" style={{ background: T.accent }}>Deal</button>
            </>
          )}
        </div>
        <div className="mt-3 flex items-center justify-center gap-3 text-[12.5px] text-white/80">
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={hint} onChange={(e) => setHint(e.target.checked)} /> Show the basic-strategy tip</label>
          {hint && advice && <span className="flex items-center gap-1 rounded-full bg-black/30 px-3 py-1"><Lightbulb size={13} color="#fde68a" /> The chart says: <b className="capitalize">{advice}</b></span>}
        </div>
        <div className="mx-auto max-w-[520px]"><Note msg={msg} /></div>
      </div>
      <p className="mt-3 text-[12px]" style={{ color: T.muted }}>Cards come from a fresh shoe every hand, so counting does not help. Double on any first two cards, split a pair once; split aces take one card each. With perfect basic strategy the game returns about 95.3%.</p>
    </div>
  );
}

// ================================================================ Double-Zero Wheel
const WHEEL = [0, 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1, 37, 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2];
const POCKET_BG = { green: '#15803d', red: '#b91c1c', black: '#111827' };
type BetKey = string;
function toBet(key: BetKey, amount: number): RouletteBet {
  const [kind, n] = key.split(':');
  if (kind === 'number') return { kind: 'number', n: Number(n), amount };
  if (kind === 'dozen' || kind === 'column') return { kind, n: Number(n) as 1 | 2 | 3, amount };
  return { kind: kind as 'red', amount };
}

function Wheel({ angle, spinning }: { angle: number; spinning: boolean }) {
  const R = 130;
  const seg = 360 / WHEEL.length;
  return (
    <div className="relative h-[300px] w-[300px]">
      <div className="absolute left-1/2 top-0 z-10 h-0 w-0 -translate-x-1/2 border-x-[10px] border-t-[18px] border-x-transparent" style={{ borderTopColor: T.accent }} />
      <svg viewBox="-150 -150 300 300" className="h-full w-full" style={{ transform: `rotate(${angle}deg)`, transition: spinning ? 'transform 3.2s cubic-bezier(.15,.7,.2,1)' : 'none' }}>
        <circle r="148" fill="#4a2f12" />
        {WHEEL.map((n, i) => {
          const a0 = ((i * seg - seg / 2 - 90) * Math.PI) / 180;
          const a1 = ((i * seg + seg / 2 - 90) * Math.PI) / 180;
          const mid = ((i * seg - 90) * Math.PI) / 180;
          return (
            <g key={i}>
              <path d={`M0 0 L${R * Math.cos(a0)} ${R * Math.sin(a0)} A${R} ${R} 0 0 1 ${R * Math.cos(a1)} ${R * Math.sin(a1)} Z`} fill={POCKET_BG[pocketColor(n)]} stroke="#d4af37" strokeWidth="0.6" />
              <text x={(R - 14) * Math.cos(mid)} y={(R - 14) * Math.sin(mid)} fill="#fff" fontSize="9" fontWeight="700" textAnchor="middle" dominantBaseline="middle" transform={`rotate(${i * seg} ${(R - 14) * Math.cos(mid)} ${(R - 14) * Math.sin(mid)})`}>{pocketLabel(n)}</text>
            </g>
          );
        })}
        <circle r="70" fill="#0d2823" stroke="#d4af37" strokeWidth="2" />
        <circle r="10" fill="#d4af37" />
      </svg>
    </div>
  );
}

function Roulette({ p }: { p: SiteProps }) {
  const act = useGame((s) => s.act);
  const wallet = useGame((s) => s.game!.casino[p.domain]?.wallet ?? 0);
  const [chip, setChip] = useState(1);
  const [bets, setBets] = useState<Record<BetKey, number>>({});
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<{ pocket: number; payout: number; total: number } | null>(null);
  const [hold, setHold] = useState<number | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const total = Object.values(bets).reduce((t, x) => t + x, 0);
  const place = (k: BetKey) => { if (spinning) return; setBets((b) => ({ ...b, [k]: (b[k] ?? 0) + chip })); sfx('coin'); };
  const won = (k: BetKey) => !!result && !spinning && betWins(toBet(k, 1), result.pocket);

  const spin = () => {
    const list = Object.entries(bets).map(([k, v]) => toBet(k, v));
    const before = wallet;
    const r = act((s) => playRoulette(s, p.domain, list));
    if (!r.ok) { setMsg({ ok: false, text: r.message }); sfx('bad'); return; }
    setMsg(null);
    const pocket = r.data!.pocket as number;
    const idx = WHEEL.indexOf(pocket);
    const target = 360 * 5 - idx * (360 / WHEEL.length);
    setHold(Math.max(0, before - total));
    setResult(null);
    setSpinning(true);
    sfx('spin');
    setAngle((a) => a - (a % 360) + target + 360);
    window.setTimeout(() => {
      setSpinning(false);
      setHold(null);
      setResult({ pocket, payout: r.data!.payout as number, total });
      sfx((r.data!.payout as number) > total ? 'win' : (r.data!.payout as number) > 0 ? 'coin' : 'lose');
    }, 3300);
  };

  const cell = (k: BetKey, label: ReactNode, bg: string, cls = '') => (
    <button key={k} onClick={() => place(k)} className={`relative flex items-center justify-center border text-[13px] font-bold text-white ${cls} ${won(k) ? 'ring-2 ring-[#fde68a] ring-inset' : ''}`} style={{ background: bg, borderColor: '#d4af3766' }}>
      {label}
      {bets[k] ? <span className="absolute -right-1 -top-1 z-10 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-white px-1 text-[10px] font-black text-black" style={{ background: T.accent }}>{bets[k]}</span> : null}
    </button>
  );
  const rows = [3, 2, 1];
  return (
    <div>
      <WalletStrip domain={p.domain} t={T} hold={hold} />
      <div className="mt-5 grid grid-cols-[300px_1fr] items-start gap-6">
        <div>
          <Wheel angle={angle} spinning={spinning} />
          <div className="mt-2 h-[54px] text-center">
            {result && !spinning && <>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[16px] font-black text-white" style={{ background: POCKET_BG[pocketColor(result.pocket)] }}>{pocketLabel(result.pocket)}</span>
              <div className="text-[13px]">{result.payout > 0 ? <b style={{ color: T.accent }}>Paid {usd(result.payout)}</b> : <span style={{ color: T.muted }}>No winning bets</span>}</div>
            </>}
          </div>
        </div>
        <div>
          <div className="grid grid-cols-[52px_repeat(12,1fr)_52px] grid-rows-[repeat(3,48px)] rounded-lg p-2" style={{ background: '#0b3b25' }}>
            <div className="row-span-3 grid grid-rows-2">
              {cell('number:0', '0', POCKET_BG.green)}
              {cell('number:37', '00', POCKET_BG.green)}
            </div>
            {rows.map((r) => [...Array(12)].map((_, c) => { const n = c * 3 + r; return cell(`number:${n}`, n, POCKET_BG[pocketColor(n)]); }))}
            {rows.map((r, i) => <div key={r} style={{ gridColumn: 14, gridRow: i + 1 }} className="grid">{cell(`column:${r}`, '2:1', '#0b3b25')}</div>)}
          </div>
          <div className="mt-1 grid grid-cols-3 gap-0 px-[60px]">
            {[1, 2, 3].map((d) => <div key={d} className="grid h-10">{cell(`dozen:${d}`, `${d === 1 ? '1st' : d === 2 ? '2nd' : '3rd'} 12`, '#0b3b25')}</div>)}
          </div>
          <div className="mt-1 grid grid-cols-6 gap-0 px-[60px]">
            {([['low', '1–18', '#0b3b25'], ['even', 'Even', '#0b3b25'], ['red', 'Red', POCKET_BG.red], ['black', 'Black', POCKET_BG.black], ['odd', 'Odd', '#0b3b25'], ['high', '19–36', '#0b3b25']] as const).map(([k, l, bg]) => <div key={k} className="grid h-10">{cell(k, l, bg)}</div>)}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="text-[12px] font-bold uppercase tracking-wider" style={{ color: T.muted }}>Chip</span>
            {[1, 5, 10, 25].map((v) => <button key={v} onClick={() => setChip(v)} className={`h-10 w-10 rounded-full border-4 border-dashed text-[12px] font-black ${chip === v ? 'scale-110' : 'opacity-70'}`} style={{ background: v === 1 ? '#e5e7eb' : v === 5 ? '#dc2626' : v === 10 ? '#2563eb' : '#16a34a', borderColor: '#fff', color: v === 1 ? '#111' : '#fff' }}>{v}</button>)}
            <span className="ml-2 text-[13px]">On the table: <b>{usd(total)}</b></span>
            <button disabled={spinning || !total} onClick={() => setBets({})} className="rounded-md border px-3 py-1.5 text-[12.5px] disabled:opacity-40" style={{ borderColor: T.line }}>Clear</button>
            <button disabled={spinning || !total} onClick={spin} className="ml-auto rounded-full px-8 py-2.5 text-[15px] font-black text-black disabled:opacity-40" style={{ background: T.accent }}>{spinning ? 'No more bets…' : 'Spin'}</button>
          </div>
          <Note msg={msg} />
          <p className="mt-3 text-[12px]" style={{ color: T.muted }}>Click a spot to add a chip. Single number pays 35 to 1, dozens and columns 2 to 1, red/black, odd/even and halves 1 to 1. 0 and 00 lose every outside bet. Every bet returns {pct(rouletteExactRTP())}. Bets stay on the table for the next spin.</p>
        </div>
      </div>
    </div>
  );
}

// ================================================================ Scratch Gulls
function Scratch({ p }: { p: SiteProps }) {
  const act = useGame((s) => s.act);
  const pend = useGame((s) => s.game!.casinoPending?.scratch);
  const [open, setOpen] = useState<boolean[]>(Array(9).fill(false));
  const [done, setDone] = useState<{ prize: number; kind: ScratchKind } | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const ticket = pend?.ticket;

  const buy = (k: ScratchKind) => {
    const r = act((s) => buyScratchTicket(s, p.domain, k));
    if (!r.ok) { setMsg({ ok: false, text: r.message }); sfx('bad'); return; }
    setOpen(Array(9).fill(false));
    setDone(null);
    setMsg(null);
    sfx('coin');
  };
  const finish = () => {
    const kind = ticket!.kind;
    const r = act((s) => revealScratch(s));
    setDone({ prize: (r.data?.prize as number) ?? 0, kind });
    sfx(r.data?.prize ? 'win' : 'lose');
  };
  const scratch = (i: number) => {
    if (!ticket || open[i]) return;
    const next = open.map((v, j) => v || j === i);
    setOpen(next);
    sfx('tick');
    if (next.every(Boolean)) finish();
  };
  const revealAll = () => { setOpen(Array(9).fill(true)); finish(); };

  return (
    <div>
      <WalletStrip domain={p.domain} t={T} />
      <div className="mt-5 grid grid-cols-[1fr_340px] gap-6">
        <div className="flex flex-col items-center">
          {ticket ? (
            <div className="w-[420px] rounded-2xl p-5 shadow-2xl" style={{ background: `linear-gradient(160deg,${SCRATCH_TICKETS[ticket.kind].color},#8a6a17)` }}>
              <div className="flex items-center justify-between text-black"><span className="font-serif text-[22px] font-bold">{SCRATCH_TICKETS[ticket.kind].name}</span><span className="text-[13px] font-bold">${SCRATCH_TICKETS[ticket.kind].price}</span></div>
              <div className="text-[12px] font-semibold text-black/70">Match three amounts to win that amount.</div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {ticket.cells.map((c, i) => (
                  <button key={i} onClick={() => scratch(i)} className="flex h-[92px] items-center justify-center rounded-lg text-[22px] font-black transition"
                    style={open[i] ? { background: '#fffbea', color: '#3b2f0b' } : { background: 'repeating-linear-gradient(135deg,#b8b8b8,#b8b8b8 4px,#cfcfcf 4px,#cfcfcf 8px)', color: '#555' }}>
                    {open[i] ? `$${c}` : <Bird size={26} color="#8a8a8a" />}
                  </button>
                ))}
              </div>
              <div className="mt-3 flex justify-between">
                <span className="text-[12px] text-black/70">Click a panel to scratch it.</span>
                <button onClick={revealAll} className="rounded-md bg-black/80 px-3 py-1.5 text-[12.5px] font-bold text-white">Reveal all</button>
              </div>
            </div>
          ) : done ? (
            <div className="w-[420px] rounded-2xl border p-8 text-center" style={{ borderColor: T.line, background: T.card }}>
              <div className="font-serif text-[30px]" style={{ color: done.prize ? T.accent : T.text }}>{done.prize ? `You won ${usd(done.prize)}!` : 'No match this time'}</div>
              <div className="mt-2 text-[13px]" style={{ color: T.muted }}>{SCRATCH_TICKETS[done.kind].name} · {done.prize ? 'paid into your wallet' : `about ${Math.round((1 - SCRATCH_TICKETS[done.kind].table.reduce((t, [, q]) => t + q, 0)) * 100)}% of tickets win nothing`}</div>
              <button onClick={() => buy(done.kind)} className="mt-4 rounded-full px-6 py-2.5 text-[14px] font-bold text-black" style={{ background: T.accent }}>Buy another ({usd(SCRATCH_TICKETS[done.kind].price)})</button>
            </div>
          ) : (
            <div className="w-[420px] rounded-2xl border p-8 text-center text-[14px]" style={{ borderColor: T.line, background: T.card, color: T.muted }}>Choose a ticket on the right.</div>
          )}
          <div className="w-[420px]"><Note msg={msg} /></div>
        </div>
        <div className="space-y-3">
          {(Object.keys(SCRATCH_TICKETS) as ScratchKind[]).map((k) => {
            const t = SCRATCH_TICKETS[k];
            const any = t.table.reduce((x, [, q]) => x + q, 0);
            return (
              <Card key={k} t={T}>
                <div className="flex items-baseline justify-between"><span className="font-serif text-[18px]" style={{ color: t.color }}>{t.name}</span><b>{usd(t.price)}</b></div>
                <div className="mt-1 text-[12.5px]" style={{ color: T.muted }}>Top prize {usd(t.table.at(-1)![0] * t.price)} · wins 1 in {(1 / any).toFixed(1)} · returns {pct(scratchExactRTP(k))}</div>
                <button disabled={!!ticket} onClick={() => buy(k)} className="mt-3 w-full rounded-md py-2 text-[13.5px] font-bold text-black disabled:opacity-40" style={{ background: T.accent }}>Buy ticket</button>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ================================================================ odds and rules
function Rules() {
  const n = SLOT_STRIP.length;
  const count = (k: SlotSymbol) => SLOT_STRIP.filter((x) => x === k).length;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif text-[32px]" style={{ color: T.accent }}>Odds & rules</h1>
        <p className="text-[13.5px]" style={{ color: T.muted }}>Return to player (RTP) is the share of all stakes a game pays back over a very long run. The rest is the house edge. Short runs swing both ways; long runs do not. Every figure here is checked by simulating at least a million rounds.</p>
      </div>
      <Card t={T}>
        <h2 className="flex items-center gap-2 font-serif text-[20px]"><Bird size={18} color={T.accent} /> Harbour Reels · RTP {pct(slotsExactRTP())}</h2>
        <p className="mt-1 text-[13px]" style={{ color: T.muted }}>Each reel has {n} stops. A spin picks a stop on each reel at random; the window shows that stop and the two below it. Five lines pay independently and your stake is split evenly across them.</p>
        <table className="mt-2 w-full text-[13px]">
          <thead><tr className="text-left" style={{ color: T.muted }}><th className="py-1">Symbol</th><th className="text-right">Stops per reel</th><th className="text-right">Three on a line</th><th className="text-right">Chance per line</th></tr></thead>
          <tbody>{SYMBOLS.map((k) => <tr key={k} className="border-t" style={{ borderColor: T.line }}><td className="py-1">{SYM[k].label}</td><td className="text-right">{count(k)}</td><td className="text-right">{SLOT_PAYS[k]}×</td><td className="text-right">1 in {Math.round((n / count(k)) ** 3).toLocaleString()}</td></tr>)}</tbody>
        </table>
      </Card>
      <Card t={T}>
        <h2 className="flex items-center gap-2 font-serif text-[20px]"><Spade size={18} color={T.accent} /> Gull 21 · RTP about 95.3% with basic strategy</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px]">
          <li>Every hand is dealt from a freshly shuffled shoe. Dealer peeks for blackjack and stands on all 17s.</li>
          <li>Blackjack pays 2 to 1 (better than the usual 3 to 2). In exchange, when the dealer finishes on exactly 22 every hand still standing is a push. That rule is the house edge.</li>
          <li>Double on any first two cards, also after a split. Split a pair once. Split aces get one card each, and 21 after a split is not a blackjack.</li>
          <li>Basic strategy in short: stand on 12–16 against a dealer 2–6, hit them against 7 or higher, always split aces and eights, double 11 against anything but an ace.</li>
        </ul>
      </Card>
      <Card t={T}>
        <h2 className="flex items-center gap-2 font-serif text-[20px]"><CircleDot size={18} color={T.accent} /> Double-Zero Wheel · RTP {pct(rouletteExactRTP())}</h2>
        <table className="mt-2 w-full text-[13px]">
          <thead><tr className="text-left" style={{ color: T.muted }}><th className="py-1">Bet</th><th className="text-right">Pays</th><th className="text-right">Wins on</th><th className="text-right">RTP</th></tr></thead>
          <tbody>
            {[['Single number (incl. 0 and 00)', '35 to 1', 1], ['Dozen or column', '2 to 1', 12], ['Red, black, odd, even, 1–18, 19–36', '1 to 1', 18]].map(([b, pays, w]) => (
              <tr key={b as string} className="border-t" style={{ borderColor: T.line }}><td className="py-1">{b}</td><td className="text-right">{pays}</td><td className="text-right">{w} of 38</td><td className="text-right">{pct(rouletteExactRTP())}</td></tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card t={T}>
        <h2 className="flex items-center gap-2 font-serif text-[20px]"><Ticket size={18} color={T.accent} /> Scratch Gulls</h2>
        <div className="mt-2 grid grid-cols-3 gap-4 text-[12.5px]">
          {(Object.keys(SCRATCH_TICKETS) as ScratchKind[]).map((k) => {
            const t = SCRATCH_TICKETS[k];
            return (
              <div key={k}>
                <div className="font-bold">{t.name} ({usd(t.price)}) · RTP {pct(scratchExactRTP(k))}</div>
                <table className="mt-1 w-full"><tbody>{t.table.map(([m, q]) => <tr key={m} className="border-t" style={{ borderColor: T.line }}><td className="py-0.5">{usd(m * t.price)}</td><td className="text-right">1 in {Math.round(1 / q).toLocaleString()}</td></tr>)}</tbody></table>
              </div>
            );
          })}
        </div>
      </Card>
      <Card t={T}>
        <h2 className="flex items-center gap-2 font-serif text-[20px]"><Landmark size={18} color={T.accent} /> Play money</h2>
        <p className="mt-1 text-[13px]" style={{ color: T.muted }}>Gilded Gull exists only inside Ladder OS. You cannot buy chips with real money, win anything real or cash out of the game. Winnings never count toward milestones, goals, promotions or company founding.</p>
      </Card>
    </div>
  );
}

function Terms() {
  const act = useGame((s) => s.act);
  const S = ({ n, title, children }: { n: string; title: string; children: ReactNode }) => <section className="mt-4"><h3 className="font-bold">{n} {title}</h3><div className="mt-1 text-[13px] leading-relaxed" style={{ color: T.muted }}>{children}</div></section>;
  return (
    <div className="mx-auto max-w-[760px]">
      <h1 className="font-serif text-[30px]" style={{ color: T.accent }}>Terms of play</h1>
      <p className="text-[12.5px]" style={{ color: T.muted }}>Last updated at the start of the season. By opening a wallet you agree to these terms.</p>
      <S n="1." title="Play money">All balances are in-game money that comes from your Ladder OS bank. Nothing can be bought with real money, exchanged for real prizes or taken out of the game.</S>
      <S n="2." title="Age">Players must be 18 or older.</S>
      <S n="3." title="Limits">Daily stake limits and a daily win stop apply in every Port Halden casino and depend on your career stage. They reset when you sleep.</S>
      <S n="4." title="Withdrawals">Withdrawals reach your bank in 1 to 3 days. Withdrawals are not possible while a bonus has wagering left (section 14).</S>
      <S n="7." title="Game faults">A round in progress when you leave is completed for you overnight: open hands stand, scratch tickets are revealed.</S>
      <S n="9." title="Fair play">Results come from a certified random generator. Every game's return to player is published on the odds page.</S>
      <S n="14." title="Welcome bonus">
        <p>14.1 We match your first deposit up to ${BONUS_MAX}. Bonus money is spent before your own money.</p>
        <p className="mt-1">14.2 Before any withdrawal, you must stake {BONUS_WAGER_MULT} times the bonus amount. Winnings made with bonus money stay locked as bonus until then.</p>
        <p className="mt-1">14.3 You may cancel a bonus at any time in the Cashier. The remaining bonus and any locked winnings are removed, and your own balance becomes withdrawable immediately.</p>
      </S>
      <S n="18." title="Taking a break">You can close your account to stakes and deposits for 1, 7 or 30 days on the Play safe page. A break cannot be shortened.</S>
      <ReadMarker onSeen={() => act((s) => { s.flags['readTerms_gildedgull.bet'] = true; }, { quiet: true })} />
    </div>
  );
}
