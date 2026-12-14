// The Gilded Gull games: Harbour Reels, Gull 21, Double-Zero Wheel, Gull Baccarat, Harbour Keno,
// Captain's Wheel and Scratch Gulls. Every result comes from the seeded engine; animations only reveal it.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PiAnchorFill, PiBellFill, PiBirdFill, PiCherriesFill, PiOrangeFill, PiLightbulbFill, PiShuffleBold, PiTrashBold, PiArrowCounterClockwiseBold, PiDiamondFill } from 'react-icons/pi';
import type { SiteProps } from '../types';
import { useGame } from '../../store/game';
import { A, usd } from '../kit';
import { BetAmount, Field, Note, PlayButton, ReadOnly, Seg, type Msg } from './common';
import { GamePage, type SiteCfg } from './shell';
import { PlayCard, Chip } from './cards';
import { playSlots, playRoulette, bjStart, bjMove, buyScratchTicket, revealScratch, playKeno, playWheel, playBaccarat } from '../../engine/casino/play';
import {
  slotsExactRTP, handValue, betWins, bjBasicStrategy, bjCanDouble, bjCanSplit, pocketColor, pocketLabel, rouletteExactRTP, scratchExactRTP,
  kenoExactRTP, kenoHitChance, wheelExactRTP, baccaratExactRTP,
  type BJState, type RouletteBet, type SlotSpin, type BaccaratHand,
} from '../../engine/casino/games';
import {
  SLOT_STRIP, SLOT_PAYS, SLOT_LINES, SLOT_CHERRY_PARTIAL, SCRATCH_TICKETS, KENO_NUMBERS, KENO_PAYS, WHEEL_SEGMENTS, BACCARAT_PAYS,
  type SlotSymbol, type ScratchKind, type WheelRisk, type BaccaratSide,
} from '../../config/casino';
import { sfx } from '../../os/sound';

type G = { p: SiteProps; cfg: SiteCfg };
const pct = (x: number) => (x * 100).toFixed(2) + '%';
const GOLD = '#e7b53c';

// ================================================================ Harbour Reels
export const SYM: Record<SlotSymbol, { label: string; draw: (size: number) => ReactNode }> = {
  gull: { label: 'Gull', draw: (z) => <PiBirdFill size={z} color="#d9a21b" /> },
  seven: { label: 'Seven', draw: (z) => <span className="font-serif font-black" style={{ fontSize: z * 1.1, color: '#e02f2f', lineHeight: 1 }}>7</span> },
  bell: { label: 'Bell', draw: (z) => <PiBellFill size={z} color="#f59e0b" /> },
  anchor: { label: 'Anchor', draw: (z) => <PiAnchorFill size={z} color="#2563eb" /> },
  lemon: { label: 'Lemon', draw: (z) => <PiOrangeFill size={z} color="#eab308" /> },
  cherry: { label: 'Cherry', draw: (z) => <PiCherriesFill size={z} color="#e11d48" /> },
};
export const SYMBOLS = Object.keys(SYM) as SlotSymbol[];
const LINE_NAMES = ['Middle row', 'Top row', 'Bottom row', 'Diagonal ↘', 'Diagonal ↗'];

export function Slots({ p, cfg }: G) {
  const { t } = cfg;
  const act = useGame((s) => s.act);
  const [stake, setStake] = useState('5');
  const [grid, setGrid] = useState<SlotSymbol[][]>(() => [0, 1, 2].map((r) => [0, 7, 13].map((st) => SLOT_STRIP[(st + r) % SLOT_STRIP.length])));
  const [stopped, setStopped] = useState([true, true, true]);
  const [result, setResult] = useState<SlotSpin | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const timers = useRef<number[]>([]);
  const stopRef = useRef([true, true, true]);
  useEffect(() => () => timers.current.forEach((x) => clearTimeout(x)), []);
  const spinning = stopped.some((x) => !x);

  const spin = () => {
    const amt = Number(stake);
    const r = act((s) => playSlots(s, p.domain, amt));
    if (!r.ok) { setMsg({ ok: false, text: r.message }); sfx('bad'); return; }
    const res = r.data!.spin as SlotSpin;
    setMsg(null);
    setResult(null);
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
  const amt = Number(stake) || 0;

  const controls = (
    <>
      <BetAmount value={stake} onChange={setStake} t={t} disabled={spinning} />
      <ReadOnly t={t} label="Lines" value={<span>5 fixed · {usd(amt / 5)} a line</span>} />
      <PlayButton t={t} onClick={spin} disabled={spinning}>{spinning ? 'Spinning…' : 'Spin'}</PlayButton>
      <Note msg={msg} t={t} />
      <Field t={t} label="Pays per line (stake included)">
        <div className="space-y-1 rounded-md p-2 text-[12.5px]" style={{ background: t.card }}>
          {SYMBOLS.map((k) => (
            <div key={k} className="flex items-center justify-between"><span className="flex items-center gap-1">{SYM[k].draw(16)}{SYM[k].draw(16)}{SYM[k].draw(16)}</span><b>{SLOT_PAYS[k]}×</b></div>
          ))}
          <div className="flex items-center justify-between"><span className="flex items-center gap-1">{SYM.cherry.draw(16)}{SYM.cherry.draw(16)} <span style={{ color: t.muted }}>from left</span></span><b>{SLOT_CHERRY_PARTIAL.two}×</b></div>
          <div className="flex items-center justify-between"><span className="flex items-center gap-1">{SYM.cherry.draw(16)} <span style={{ color: t.muted }}>first reel</span></span><b>{SLOT_CHERRY_PARTIAL.one}×</b></div>
        </div>
      </Field>
    </>
  );
  const stage = (
    <div className="flex h-full flex-col items-center justify-center p-6" style={{ background: 'radial-gradient(circle at 50% 30%, #3b1366, #12061f 75%)' }}>
      <div className="rounded-2xl border-[6px] p-4 shadow-2xl" style={{ borderColor: GOLD, background: 'linear-gradient(#2a0b3f,#16051f)' }}>
        <div className="mb-3 text-center font-serif text-[22px] font-black tracking-[0.25em]" style={{ color: GOLD }}>HARBOUR REELS</div>
        <div className="grid grid-cols-3 gap-2 rounded-xl bg-black/50 p-3">
          {[0, 1, 2].map((row) => [0, 1, 2].map((reel) => {
            const sym = grid[row][reel];
            const win = winCells.has(`${row}-${reel}`) && !spinning;
            return (
              <div key={`${row}-${reel}`} className={`flex h-[100px] w-[118px] items-center justify-center rounded-lg border-2 transition ${!stopped[reel] ? 'blur-[1.5px]' : ''}`}
                style={{ background: win ? '#fff4c2' : '#fffaf0', borderColor: win ? GOLD : 'transparent', boxShadow: win ? `0 0 22px ${GOLD}` : undefined }}>
                {SYM[sym].draw(50)}
              </div>
            );
          }))}
        </div>
      </div>
      <div className="mt-5 min-h-[48px] text-center text-[14px]">
        {result && !spinning && (result.payout > 0
          ? <div><div className="text-[26px] font-black" style={{ color: t.win }}>+{usd(result.payout)}</div><span style={{ color: t.muted }}>{result.wins.map((w) => `${LINE_NAMES[w.line]}: ${w.count} × ${SYM[w.symbol].label}`).join(' · ')}</span></div>
          : <span style={{ color: t.muted }}>No win this spin.</span>)}
      </div>
    </div>
  );
  return <GamePage cfg={cfg} p={p} id="slots" controls={controls} stage={stage} footer={<>Your stake is split across 5 lines. Each line pays a multiple of the line stake. Return to player: <b>{pct(slotsExactRTP())}</b>, worked out exactly from the reel strips on the <A to="/rules" go={p.go} className="underline">odds page</A>.</>} />;
}

// ================================================================ Gull 21
const OUTCOME: Record<string, string> = { blackjack: 'Blackjack! Pays 2 to 1', win: 'Win', push: 'Push', push22: 'Dealer 22: push', lose: 'Lose', bust: 'Bust' };

export function Blackjack({ p, cfg }: G) {
  const { t } = cfg;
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
      const staked = res.hands.reduce((x, h) => x + h.stake, 0);
      sfx(res.payout > staked ? 'win' : res.payout === staked ? 'coin' : 'lose');
    } else setMsg(null);
  };
  const advice = playing && st ? bjBasicStrategy(st) : null;
  const dv = st ? handValue(st.phase === 'done' ? st.dealer : [st.dealer[0]]).total : 0;
  const btn = (a: 'hit' | 'stand' | 'double' | 'split', label: string, enabled: boolean) => (
    <button key={a} disabled={!playing || !enabled} onClick={() => move(a)} className="h-11 rounded-md text-[13.5px] font-bold disabled:opacity-35"
      style={{ background: advice === a && hint ? t.accent : t.raised, color: advice === a && hint ? t.onAccent : t.text }}>{label}</button>
  );

  const controls = (
    <>
      <BetAmount value={stake} onChange={setStake} t={t} disabled={playing} />
      <div className="grid grid-cols-2 gap-2">
        {btn('hit', 'Hit', true)}{btn('stand', 'Stand', true)}
        {btn('double', 'Double', !!st && playing && bjCanDouble(st))}{btn('split', 'Split', !!st && playing && bjCanSplit(st))}
      </div>
      <PlayButton t={t} onClick={deal} disabled={playing}>{playing ? 'Hand in play' : 'Deal'}</PlayButton>
      <label className="flex items-center gap-2 text-[12.5px]" style={{ color: t.muted }}><input type="checkbox" checked={hint} onChange={(e) => setHint(e.target.checked)} /> Highlight the basic-strategy move</label>
      {hint && advice && <div className="flex items-center gap-1.5 rounded-md px-3 py-2 text-[12.5px]" style={{ background: t.card }}><PiLightbulbFill size={14} color={GOLD} /> The chart says: <b className="capitalize">{advice}</b></div>}
      <Note msg={msg} t={t} />
    </>
  );
  const stage = (
    <div className="flex h-full flex-col p-6" style={{ background: 'radial-gradient(ellipse at 50% 0%, #1b7a4b, #0a3a24 70%)' }}>
      <div className="text-center font-serif text-[13px] tracking-[0.28em] text-[#fde68a]/80">BLACKJACK PAYS 2 TO 1 · DEALER STANDS ON 17 · DEALER 22 PUSHES</div>
      <div className="mt-5 min-h-[150px] text-center">
        <div className="text-[12px] font-bold uppercase tracking-wider text-white/70">Dealer {st ? `· ${dv}` : ''}</div>
        <div className="mt-2 flex justify-center gap-2">{st ? st.dealer.map((c, i) => <PlayCard key={i} c={c} hidden={i === 1 && st.phase === 'player'} />) : <><PlayCard hidden /><PlayCard hidden /></>}</div>
      </div>
      <div className="mx-auto my-3 h-px w-2/3 bg-[#fde68a]/25" />
      <div className="flex min-h-[180px] flex-1 justify-center gap-10">
        {st ? st.hands.map((h, i) => {
          const v = handValue(h.cards);
          const active = playing && st.active === i;
          const res = st.phase === 'done' ? st.results[i] : null;
          return (
            <div key={i} className={`h-fit rounded-xl p-3 text-center ${active ? 'ring-2 ring-[#fde68a]' : ''}`}>
              <div className="flex justify-center">{h.cards.map((c, j) => <div key={j} style={{ marginLeft: j ? -26 : 0 }}><PlayCard c={c} /></div>)}</div>
              <div className="mt-2 text-[13px] font-bold text-white">{v.soft && v.total <= 21 ? 'Soft ' : ''}{v.total} · bet {usd(h.stake)}{h.doubled ? ' (doubled)' : ''}</div>
              {res && <div className="mt-1 text-[14px] font-black" style={{ color: res.payout > h.stake ? '#fde68a' : res.payout === h.stake ? '#e5e7eb' : '#fca5a5' }}>{OUTCOME[res.outcome]}{res.payout ? ` · ${usd(res.payout)}` : ''}</div>}
            </div>
          );
        }) : <div className="self-center text-[14px] text-white/70">Set your bet and deal.</div>}
      </div>
    </div>
  );
  return <GamePage cfg={cfg} p={p} id="blackjack" controls={controls} stage={stage} footer="Cards come from a fresh shoe every hand, so counting does not help. Double on any first two cards, split a pair once; split aces take one card each. With perfect basic strategy the game returns about 95.3%." />;
}

// ================================================================ Double-Zero Wheel
const WHEEL = [0, 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1, 37, 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2];
const POCKET_BG = { green: '#15803d', red: '#c2202b', black: '#16181d' };
function toBet(key: string, amount: number): RouletteBet {
  const [kind, n] = key.split(':');
  if (kind === 'number') return { kind: 'number', n: Number(n), amount };
  if (kind === 'dozen' || kind === 'column') return { kind, n: Number(n) as 1 | 2 | 3, amount };
  return { kind: kind as 'red', amount };
}

function RouletteWheel({ angle, spinning, size = 250 }: { angle: number; spinning: boolean; size?: number }) {
  const R = 130;
  const seg = 360 / WHEEL.length;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <div className="absolute left-1/2 top-0 z-10 h-0 w-0 -translate-x-1/2 border-x-[10px] border-t-[18px] border-x-transparent" style={{ borderTopColor: GOLD }} />
      <svg viewBox="-150 -150 300 300" className="h-full w-full" style={{ transform: `rotate(${angle}deg)`, transition: spinning ? 'transform 3.2s cubic-bezier(.15,.7,.2,1)' : 'none' }}>
        <circle r="148" fill="#4a2f12" />
        {WHEEL.map((n, i) => {
          const a0 = ((i * seg - seg / 2 - 90) * Math.PI) / 180;
          const a1 = ((i * seg + seg / 2 - 90) * Math.PI) / 180;
          const mid = ((i * seg - 90) * Math.PI) / 180;
          return (
            <g key={i}>
              <path d={`M0 0 L${R * Math.cos(a0)} ${R * Math.sin(a0)} A${R} ${R} 0 0 1 ${R * Math.cos(a1)} ${R * Math.sin(a1)} Z`} fill={POCKET_BG[pocketColor(n)]} stroke={GOLD} strokeWidth="0.6" />
              <text x={(R - 14) * Math.cos(mid)} y={(R - 14) * Math.sin(mid)} fill="#fff" fontSize="9" fontWeight="700" textAnchor="middle" dominantBaseline="middle" transform={`rotate(${i * seg} ${(R - 14) * Math.cos(mid)} ${(R - 14) * Math.sin(mid)})`}>{pocketLabel(n)}</text>
            </g>
          );
        })}
        <circle r="70" fill="#2a1a0a" stroke={GOLD} strokeWidth="2" />
        {[0, 45, 90, 135].map((a) => <rect key={a} x="-3" y="-60" width="6" height="120" rx="3" fill={GOLD} transform={`rotate(${a})`} />)}
        <circle r="12" fill={GOLD} />
      </svg>
    </div>
  );
}

export function Roulette({ p, cfg }: G) {
  const { t } = cfg;
  const act = useGame((s) => s.act);
  const [chip, setChip] = useState(1);
  const [bets, setBets] = useState<Record<string, number>>({});
  const [undo, setUndo] = useState<string[]>([]);
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<{ pocket: number; payout: number; total: number } | null>(null);
  const [recent, setRecent] = useState<number[]>([]);
  const [msg, setMsg] = useState<Msg>(null);
  const total = Object.values(bets).reduce((x, y) => x + y, 0);
  const place = (k: string) => { if (spinning) return; setBets((b) => ({ ...b, [k]: (b[k] ?? 0) + chip })); setUndo((u) => [...u, k]); sfx('coin'); };
  const back = () => {
    const k = undo.at(-1);
    if (!k) return;
    setUndo((u) => u.slice(0, -1));
    setBets((b) => { const n = { ...b }; n[k] = Math.max(0, (n[k] ?? 0) - chip); if (!n[k]) delete n[k]; return n; });
  };
  const won = (k: string) => !!result && !spinning && betWins(toBet(k, 1), result.pocket);

  const spin = () => {
    const list = Object.entries(bets).map(([k, v]) => toBet(k, v));
    const r = act((s) => playRoulette(s, p.domain, list));
    if (!r.ok) { setMsg({ ok: false, text: r.message }); sfx('bad'); return; }
    setMsg(null);
    const pocket = r.data!.pocket as number;
    const idx = WHEEL.indexOf(pocket);
    const target = 360 * 5 - idx * (360 / WHEEL.length);
    setResult(null);
    setSpinning(true);
    sfx('spin');
    setAngle((a) => a - (a % 360) + target + 360);
    window.setTimeout(() => {
      setSpinning(false);
      setResult({ pocket, payout: r.data!.payout as number, total });
      setRecent((x) => [pocket, ...x].slice(0, 12));
      sfx((r.data!.payout as number) > total ? 'win' : (r.data!.payout as number) > 0 ? 'coin' : 'lose');
    }, 3300);
  };

  const cell = (k: string, label: ReactNode, bg: string) => (
    <button key={k} onClick={() => place(k)} className={`relative flex items-center justify-center border text-[12.5px] font-bold text-white hover:brightness-125 ${won(k) ? 'ring-2 ring-inset ring-[#fde68a]' : ''}`} style={{ background: bg, borderColor: '#e7b53c55' }}>
      {label}
      {bets[k] ? <span className="absolute -right-1 -top-1 z-10 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-white px-1 text-[10px] font-black text-black" style={{ background: GOLD }}>{bets[k]}</span> : null}
    </button>
  );
  const rows = [3, 2, 1];
  const controls = (
    <>
      <Field t={t} label="Chip value"><div className="flex justify-between">{[1, 5, 10, 25, 100].map((v) => <Chip key={v} v={v} active={chip === v} onClick={() => setChip(v)} />)}</div></Field>
      <ReadOnly t={t} label="Total bet" value={usd(total)} />
      <div className="grid grid-cols-2 gap-2">
        <button disabled={spinning || !undo.length} onClick={back} className="flex h-10 items-center justify-center gap-1.5 rounded-md text-[13px] font-bold disabled:opacity-40" style={{ background: t.raised }}><PiArrowCounterClockwiseBold size={14} /> Undo</button>
        <button disabled={spinning || !total} onClick={() => { setBets({}); setUndo([]); }} className="flex h-10 items-center justify-center gap-1.5 rounded-md text-[13px] font-bold disabled:opacity-40" style={{ background: t.raised }}><PiTrashBold size={14} /> Clear</button>
      </div>
      <PlayButton t={t} onClick={spin} disabled={spinning || !total}>{spinning ? 'No more bets…' : 'Spin'}</PlayButton>
      <Note msg={msg} t={t} />
      <div className="text-[11.5px] leading-relaxed" style={{ color: t.muted }}>Single number 35 to 1 · dozen or column 2 to 1 · red/black, odd/even, halves 1 to 1. Bets stay on the table for the next spin.</div>
    </>
  );
  const stage = (
    <div className="flex h-full flex-col gap-4 p-5" style={{ background: 'radial-gradient(ellipse at 50% 0%, #126a40, #07301d 75%)' }}>
      <div className="flex items-center gap-6">
        <RouletteWheel angle={angle} spinning={spinning} />
        <div className="flex-1">
          <div className="text-[12px] font-bold uppercase tracking-wider text-white/60">Last result</div>
          <div className="mt-1 h-[76px]">
            {result && !spinning ? (
              <div className="flex items-center gap-3">
                <span className="flex h-14 w-14 items-center justify-center rounded-full text-[22px] font-black text-white" style={{ background: POCKET_BG[pocketColor(result.pocket)] }}>{pocketLabel(result.pocket)}</span>
                <div className="text-[15px]">{result.payout > 0 ? <b className="text-[22px]" style={{ color: '#fde68a' }}>+{usd(result.payout)}</b> : <span className="text-white/70">No winning bets</span>}</div>
              </div>
            ) : <span className="text-[13px] text-white/60">{spinning ? 'The ball is rolling…' : 'Place chips on the table.'}</span>}
          </div>
          <div className="mt-2 text-[12px] font-bold uppercase tracking-wider text-white/60">History</div>
          <div className="mt-1 flex flex-wrap gap-1">{recent.length ? recent.map((n, i) => <span key={i} className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: POCKET_BG[pocketColor(n)] }}>{pocketLabel(n)}</span>) : <span className="text-[12px] text-white/50">No spins yet</span>}</div>
        </div>
      </div>
      <div>
        <div className="grid grid-cols-[46px_repeat(12,1fr)_46px] grid-rows-[repeat(3,44px)] rounded-md border-2 p-1" style={{ borderColor: '#e7b53c66' }}>
          <div className="row-span-3 grid grid-rows-2">{cell('number:0', '0', POCKET_BG.green)}{cell('number:37', '00', POCKET_BG.green)}</div>
          {rows.map((r) => [...Array(12)].map((_, c) => { const n = c * 3 + r; return cell(`number:${n}`, n, POCKET_BG[pocketColor(n)]); }))}
          {rows.map((r, i) => <div key={r} style={{ gridColumn: 14, gridRow: i + 1 }} className="grid">{cell(`column:${r}`, '2:1', 'transparent')}</div>)}
        </div>
        <div className="mt-1 grid grid-cols-3 px-[50px]">{[1, 2, 3].map((d) => <div key={d} className="grid h-10">{cell(`dozen:${d}`, `${d === 1 ? '1st' : d === 2 ? '2nd' : '3rd'} 12`, 'transparent')}</div>)}</div>
        <div className="mt-1 grid grid-cols-6 px-[50px]">
          {([['low', '1–18', 'transparent'], ['even', 'Even', 'transparent'], ['red', 'Red', POCKET_BG.red], ['black', 'Black', POCKET_BG.black], ['odd', 'Odd', 'transparent'], ['high', '19–36', 'transparent']] as const).map(([k, l, bg]) => <div key={k} className="grid h-10">{cell(k, l, bg)}</div>)}
        </div>
      </div>
    </div>
  );
  return <GamePage cfg={cfg} p={p} id="roulette" controls={controls} stage={stage} footer={<>38 pockets: 0, 00 and 1 to 36. 0 and 00 lose every outside bet. Every bet returns {pct(rouletteExactRTP())}.</>} />;
}

// ================================================================ Gull Baccarat
const SIDE_LABEL: Record<BaccaratSide, string> = { player: 'Player', banker: 'Banker', tie: 'Tie' };
const SIDE_PAYS: Record<BaccaratSide, string> = { player: 'pays 0.95 to 1', banker: 'pays 0.9 to 1', tie: 'pays 9 to 1' };

export function Baccarat({ p, cfg }: G) {
  const { t } = cfg;
  const act = useGame((s) => s.act);
  const [chip, setChip] = useState(5);
  const [bets, setBets] = useState<Partial<Record<BaccaratSide, number>>>({});
  const [hand, setHand] = useState<BaccaratHand | null>(null);
  const [shown, setShown] = useState(0);
  const [paid, setPaid] = useState<{ payout: number; total: number } | null>(null);
  const [road, setRoad] = useState<BaccaratSide[]>([]);
  const [msg, setMsg] = useState<Msg>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((x) => clearTimeout(x)), []);
  const total = Object.values(bets).reduce((x, y) => x + (y ?? 0), 0);
  const dealing = !!hand && shown < hand.player.length + hand.banker.length;

  const deal = () => {
    const r = act((s) => playBaccarat(s, p.domain, bets));
    if (!r.ok) { setMsg({ ok: false, text: r.message }); sfx('bad'); return; }
    const h = r.data!.hand as BaccaratHand;
    setMsg(null);
    setPaid(null);
    setHand(h);
    setShown(0);
    const n = h.player.length + h.banker.length;
    for (let i = 1; i <= n; i++) timers.current.push(window.setTimeout(() => { setShown(i); sfx('tick'); }, i * 380));
    timers.current.push(window.setTimeout(() => {
      setPaid({ payout: r.data!.payout as number, total: r.data!.total as number });
      setRoad((x) => [...x, h.winner].slice(-36));
      setMsg({ ok: (r.data!.payout as number) > 0, text: r.message });
      sfx((r.data!.payout as number) > (r.data!.total as number) ? 'win' : (r.data!.payout as number) > 0 ? 'coin' : 'lose');
    }, n * 380 + 250));
  };
  // deal order: P1, B1, P2, B2, then third cards
  const order: ('p' | 'b')[] = ['p', 'b', 'p', 'b'];
  if (hand) { if (hand.player.length > 2) order.push('p'); if (hand.banker.length > 2) order.push('b'); }
  const visible = (side: 'p' | 'b', i: number) => {
    let seen = 0;
    for (let k = 0; k < shown; k++) if (order[k] === side) { if (seen === i) return true; seen++; }
    return false;
  };
  const totalOf = (cards: BaccaratHand['player'], side: 'p' | 'b') => cards.filter((_, i) => visible(side, i)).reduce((x, c) => x + (c.rank >= 10 ? 0 : c.rank), 0) % 10;
  const area = (side: BaccaratSide) => {
    const win = paid && hand?.winner === side;
    return (
      <button key={side} disabled={dealing} onClick={() => { setBets((b) => ({ ...b, [side]: (b[side] ?? 0) + chip })); sfx('coin'); }}
        className={`relative flex flex-1 flex-col items-center justify-center rounded-xl border-2 py-4 transition hover:brightness-110 ${win ? 'ring-4 ring-[#fde68a]' : ''}`}
        style={{ borderColor: side === 'player' ? '#3b82f6' : side === 'banker' ? '#ef4444' : '#22c55e', background: 'rgba(0,0,0,.18)' }}>
        <div className="font-serif text-[20px] font-black tracking-widest text-white">{SIDE_LABEL[side].toUpperCase()}</div>
        <div className="text-[11.5px] text-white/70">{SIDE_PAYS[side]}</div>
        {bets[side] ? <span className="mt-1.5 rounded-full px-3 py-0.5 text-[12px] font-black text-black" style={{ background: GOLD }}>{usd(bets[side]!)}</span> : <span className="mt-1.5 text-[11.5px] text-white/50">tap to bet</span>}
      </button>
    );
  };
  const handView = (side: 'p' | 'b') => {
    const cards = hand ? (side === 'p' ? hand.player : hand.banker) : [];
    return (
      <div className="flex-1 text-center">
        <div className="text-[12px] font-bold uppercase tracking-wider" style={{ color: side === 'p' ? '#93c5fd' : '#fca5a5' }}>{side === 'p' ? 'Player' : 'Banker'} {hand && <span className="ml-1 rounded bg-black/40 px-2 text-white">{totalOf(cards, side)}</span>}</div>
        <div className="mt-2 flex min-h-[104px] justify-center gap-1.5">{hand ? cards.map((c, i) => (visible(side, i) ? <PlayCard key={i} c={c} /> : <PlayCard key={i} hidden back="#4a0e2e" />)) : <><PlayCard hidden back="#4a0e2e" /><PlayCard hidden back="#4a0e2e" /></>}</div>
      </div>
    );
  };
  const controls = (
    <>
      <Field t={t} label="Chip value"><div className="flex justify-between">{[1, 5, 10, 25, 100].map((v) => <Chip key={v} v={v} active={chip === v} onClick={() => setChip(v)} />)}</div></Field>
      <div className="space-y-1.5 rounded-md p-2.5 text-[13px]" style={{ background: t.card }}>
        {(['player', 'banker', 'tie'] as BaccaratSide[]).map((k) => <div key={k} className="flex justify-between"><span style={{ color: t.muted }}>{SIDE_LABEL[k]}</span><b>{usd(bets[k] ?? 0)}</b></div>)}
        <div className="flex justify-between border-t pt-1.5" style={{ borderColor: t.line }}><span>Total</span><b>{usd(total)}</b></div>
      </div>
      <button disabled={dealing || !total} onClick={() => setBets({})} className="flex h-10 items-center justify-center gap-1.5 rounded-md text-[13px] font-bold disabled:opacity-40" style={{ background: t.raised }}><PiTrashBold size={14} /> Clear bets</button>
      <PlayButton t={t} onClick={deal} disabled={dealing || !total}>{dealing ? 'Dealing…' : 'Deal'}</PlayButton>
      <Note msg={msg} t={t} />
    </>
  );
  const stage = (
    <div className="flex h-full flex-col p-6" style={{ background: 'radial-gradient(ellipse at 50% 0%, #6b1240, #250514 75%)' }}>
      <div className="flex gap-6">{handView('p')}<div className="w-px self-stretch bg-white/15" />{handView('b')}</div>
      <div className="mt-3 h-8 text-center">{paid && hand && <span className="rounded-full px-4 py-1 text-[14px] font-black" style={{ background: '#fde68a', color: '#3b1a05' }}>{hand.winner === 'tie' ? `Tie at ${hand.playerTotal}` : `${SIDE_LABEL[hand.winner]} wins`}{paid.payout > 0 ? ` · paid ${usd(paid.payout)}` : ''}</span>}</div>
      <div className="mt-4 flex gap-3">{area('player')}{area('tie')}{area('banker')}</div>
      <div className="mt-4">
        <div className="text-[11px] font-bold uppercase tracking-wider text-white/60">Road (your hands)</div>
        <div className="mt-1 grid w-fit grid-flow-col grid-rows-6 gap-0.5 rounded bg-black/30 p-1.5">
          {[...Array(36)].map((_, i) => { const w = road[i]; return <span key={i} className="flex h-4 w-4 items-center justify-center rounded-full border text-[8px] font-black" style={{ borderColor: 'rgba(255,255,255,.14)', background: w === 'player' ? '#2563eb' : w === 'banker' ? '#dc2626' : w === 'tie' ? '#16a34a' : 'transparent', color: '#fff' }}>{w ? w[0].toUpperCase() : ''}</span>; })}
        </div>
      </div>
    </div>
  );
  return <GamePage cfg={cfg} p={p} id="baccarat" controls={controls} stage={stage}
    footer={<>Punto banco, fresh shoe every hand, standard third-card rules. A tie returns Player and Banker bets. Returns: Player {pct(baccaratExactRTP('player'))}, Banker {pct(baccaratExactRTP('banker'))}, Tie {pct(baccaratExactRTP('tie'))}.</>} />;
}

// ================================================================ Harbour Keno
export function Keno({ p, cfg }: G) {
  const { t } = cfg;
  const act = useGame((s) => s.act);
  const [stake, setStake] = useState('2');
  const [picks, setPicks] = useState<number[]>([]);
  const [drawn, setDrawn] = useState<number[]>([]);
  const [shown, setShown] = useState(0);
  const [res, setRes] = useState<{ hits: number; mult: number; payout: number } | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((x) => clearTimeout(x)), []);
  const busy = shown < drawn.length;
  const toggle = (n: number) => {
    if (busy) return;
    setRes(null); setDrawn([]); setShown(0);
    setPicks((x) => (x.includes(n) ? x.filter((y) => y !== n) : x.length >= 10 ? x : [...x, n]));
    sfx('click');
  };
  const autoPick = () => {
    if (busy) return;
    const k = picks.length || 5;
    const pool = [...Array(KENO_NUMBERS)].map((_, i) => i + 1);
    const out: number[] = [];
    while (out.length < k) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    setPicks(out); setRes(null); setDrawn([]); setShown(0);
  };
  const play = () => {
    const r = act((s) => playKeno(s, p.domain, Number(stake), picks));
    if (!r.ok) { setMsg({ ok: false, text: r.message }); sfx('bad'); return; }
    const d = r.data as unknown as { drawn: number[]; hits: number; mult: number; payout: number };
    setMsg(null); setRes(null); setDrawn(d.drawn); setShown(0);
    d.drawn.forEach((n, i) => timers.current.push(window.setTimeout(() => { setShown(i + 1); sfx(picks.includes(n) ? 'coin' : 'tick'); }, 140 + i * 160)));
    timers.current.push(window.setTimeout(() => { setRes(d); sfx(d.payout > Number(stake) ? 'win' : d.payout > 0 ? 'coin' : 'lose'); }, 140 + d.drawn.length * 160 + 120));
  };
  const seen = drawn.slice(0, shown);
  const table = KENO_PAYS[picks.length];
  const controls = (
    <>
      <BetAmount value={stake} onChange={setStake} t={t} disabled={busy} />
      <ReadOnly t={t} label="Your numbers" value={<span>{picks.length} of 10 picked</span>} />
      <div className="grid grid-cols-2 gap-2">
        <button disabled={busy} onClick={autoPick} className="flex h-10 items-center justify-center gap-1.5 rounded-md text-[13px] font-bold disabled:opacity-40" style={{ background: t.raised }}><PiShuffleBold size={14} /> Auto pick</button>
        <button disabled={busy || !picks.length} onClick={() => { setPicks([]); setRes(null); setDrawn([]); }} className="flex h-10 items-center justify-center gap-1.5 rounded-md text-[13px] font-bold disabled:opacity-40" style={{ background: t.raised }}><PiTrashBold size={14} /> Clear</button>
      </div>
      <PlayButton t={t} onClick={play} disabled={busy || !picks.length}>{busy ? 'Drawing…' : 'Play'}</PlayButton>
      <Note msg={msg} t={t} />
      {table && (
        <Field t={t} label={`Pays with ${picks.length} pick${picks.length > 1 ? 's' : ''} · RTP ${pct(kenoExactRTP(picks.length))}`}>
          <div className="rounded-md p-2 text-[12px]" style={{ background: t.card }}>
            <div className="grid grid-cols-3 pb-1 font-semibold" style={{ color: t.muted }}><span>Hits</span><span className="text-right">Pays</span><span className="text-right">Chance</span></div>
            {table.map((m, h) => m > 0 && <div key={h} className="grid grid-cols-3" style={{ color: res && res.hits === h ? t.win : undefined, fontWeight: res && res.hits === h ? 800 : undefined }}><span>{h}</span><span className="text-right">{m}×</span><span className="text-right">1 in {Math.max(1, Math.round(1 / kenoHitChance(picks.length, h))).toLocaleString()}</span></div>)}
          </div>
        </Field>
      )}
    </>
  );
  const stage = (
    <div className="flex h-full flex-col p-6" style={{ background: 'radial-gradient(ellipse at 50% 0%, #1d3f8f, #0a1636 75%)' }}>
      <div className="grid grid-cols-8 gap-2">
        {[...Array(KENO_NUMBERS)].map((_, i) => {
          const n = i + 1;
          const picked = picks.includes(n);
          const out = seen.includes(n);
          const hit = picked && out;
          return (
            <button key={n} onClick={() => toggle(n)} className="relative flex h-[52px] items-center justify-center rounded-lg text-[16px] font-black transition hover:brightness-125"
              style={hit ? { background: '#22c55e', color: '#03210f', boxShadow: '0 0 16px #22c55e' } : picked ? { background: GOLD, color: '#3b2600' } : out ? { background: '#0b1022', color: '#64748b' } : { background: 'rgba(255,255,255,.08)', color: '#e2e8f0' }}>
              {hit ? <PiDiamondFill size={20} /> : n}
              {hit && <span className="absolute right-1 top-0.5 text-[9px] font-bold">{n}</span>}
            </button>
          );
        })}
      </div>
      <div className="mt-5 flex items-center gap-2">
        <span className="text-[12px] font-bold uppercase tracking-wider text-white/60">Drawn</span>
        {drawn.length ? [...Array(10)].map((_, i) => <span key={i} className="flex h-8 w-8 items-center justify-center rounded-full text-[12px] font-black" style={i < shown ? { background: picks.includes(drawn[i]) ? '#22c55e' : '#e2e8f0', color: '#111' } : { background: 'rgba(255,255,255,.08)' }}>{i < shown ? drawn[i] : ''}</span>) : <span className="text-[12.5px] text-white/50">Pick 1 to 10 numbers, then play. Ten balls are drawn.</span>}
      </div>
      <div className="mt-4 h-10 text-center">{res && <span className="rounded-full px-5 py-2 text-[15px] font-black" style={res.payout > 0 ? { background: '#22c55e', color: '#03210f' } : { background: 'rgba(255,255,255,.1)', color: '#cbd5e1' }}>{res.hits} hit{res.hits === 1 ? '' : 's'} · {res.payout > 0 ? `${res.mult}× · +${usd(res.payout)}` : 'no win'}</span>}</div>
    </div>
  );
  return <GamePage cfg={cfg} p={p} id="keno" controls={controls} stage={stage} footer="Forty numbers, ten balls drawn each game. Pays depend on how many numbers you pick and how many are drawn. Every pay table returns between 92% and 97%; the exact figure is shown above the table." />;
}

// ================================================================ Captain's Wheel
const SEG_COLOR = (m: number) => (m === 0 ? '#2b3640' : m < 1.4 ? '#38bdf8' : m < 1.9 ? '#22c55e' : m < 2.5 ? '#eab308' : m < 5 ? '#a855f7' : '#ef4444');

export function CaptainsWheel({ p, cfg }: G) {
  const { t } = cfg;
  const act = useGame((s) => s.act);
  const [stake, setStake] = useState('2');
  const [risk, setRisk] = useState<WheelRisk>('medium');
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [res, setRes] = useState<{ index: number; mult: number; payout: number } | null>(null);
  const [recent, setRecent] = useState<number[]>([]);
  const [msg, setMsg] = useState<Msg>(null);
  const segs = WHEEL_SEGMENTS[risk];
  const n = segs.length;
  const seg = 360 / n;
  const spin = () => {
    const r = act((s) => playWheel(s, p.domain, Number(stake), risk));
    if (!r.ok) { setMsg({ ok: false, text: r.message }); sfx('bad'); return; }
    const d = r.data as unknown as { index: number; mult: number; payout: number };
    setMsg(null); setRes(null); setSpinning(true); sfx('spin');
    setAngle((a) => a - (a % 360) + 360 * 5 - d.index * seg);
    window.setTimeout(() => { setSpinning(false); setRes(d); setRecent((x) => [d.mult, ...x].slice(0, 14)); sfx(d.payout > Number(stake) ? 'win' : d.payout > 0 ? 'coin' : 'lose'); }, 3300);
  };
  const distinct = [...new Set(segs)].sort((a, b) => a - b);
  const R = 140;
  const controls = (
    <>
      <BetAmount value={stake} onChange={setStake} t={t} disabled={spinning} />
      <Field t={t} label="Risk"><Seg t={t} value={risk} onChange={(v) => { setRisk(v); setRes(null); }} disabled={spinning} options={(['low', 'medium', 'high'] as WheelRisk[]).map((v) => ({ v, label: v }))} /></Field>
      <ReadOnly t={t} label="Segments" value={`${n} · RTP ${pct(wheelExactRTP(risk))}`} />
      <PlayButton t={t} onClick={spin} disabled={spinning}>{spinning ? 'Spinning…' : 'Spin'}</PlayButton>
      <Note msg={msg} t={t} />
    </>
  );
  const stage = (
    <div className="flex h-full flex-col items-center justify-center p-6" style={{ background: 'radial-gradient(circle at 50% 40%, #0e5f66, #04252a 75%)' }}>
      <div className="relative h-[320px] w-[320px]">
        <div className="absolute left-1/2 top-[-6px] z-10 h-0 w-0 -translate-x-1/2 border-x-[12px] border-t-[22px] border-x-transparent" style={{ borderTopColor: '#fff' }} />
        <svg viewBox="-160 -160 320 320" className="h-full w-full" style={{ transform: `rotate(${angle}deg)`, transition: spinning ? 'transform 3.2s cubic-bezier(.12,.7,.18,1)' : 'none' }}>
          <circle r="158" fill="#3b1d0c" />
          {[...Array(12)].map((_, i) => <circle key={i} cx={152 * Math.cos((i * 30 * Math.PI) / 180)} cy={152 * Math.sin((i * 30 * Math.PI) / 180)} r="4" fill={GOLD} />)}
          {segs.map((m, i) => {
            const a0 = ((i * seg - seg / 2 - 90) * Math.PI) / 180;
            const a1 = ((i * seg + seg / 2 - 90) * Math.PI) / 180;
            const hit = res && !spinning && res.index === i;
            return <path key={i} d={`M0 0 L${R * Math.cos(a0)} ${R * Math.sin(a0)} A${R} ${R} 0 0 1 ${R * Math.cos(a1)} ${R * Math.sin(a1)} Z`} fill={SEG_COLOR(m)} stroke="#04252a" strokeWidth="1.5" opacity={res && !spinning && !hit ? 0.55 : 1} />;
          })}
          <circle r="62" fill="#04252a" stroke={GOLD} strokeWidth="4" />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="text-[30px] font-black" style={{ color: res && !spinning ? SEG_COLOR(res.mult) : '#fff' }}>{res && !spinning ? `${res.mult}×` : '·'}</div>
          {res && !spinning && <div className="text-[12px] font-bold text-white/80">{res.payout > 0 ? `+${usd(res.payout)}` : 'no win'}</div>}
        </div>
      </div>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {distinct.map((m) => <span key={m} className="rounded-md px-3 py-1.5 text-[12px] font-black" style={{ background: SEG_COLOR(m), color: m === 0 ? '#cbd5e1' : '#06141a' }}>{m}× <span className="font-semibold opacity-80">{segs.filter((x) => x === m).length}/{n}</span></span>)}
      </div>
      <div className="mt-3 flex gap-1">{recent.map((m, i) => <span key={i} className="h-2 w-5 rounded-full" style={{ background: SEG_COLOR(m) }} title={`${m}×`} />)}</div>
    </div>
  );
  return <GamePage cfg={cfg} p={p} id="wheel" controls={controls} stage={stage} footer="Thirty equal segments. Low risk pays small amounts often; high risk has one big segment and twenty-nine empty ones. Every risk level returns about 95%." />;
}

// ================================================================ Scratch Gulls
export function Scratch({ p, cfg }: G) {
  const { t } = cfg;
  const act = useGame((s) => s.act);
  const pend = useGame((s) => s.game!.casinoPending?.scratch);
  const [kind, setKind] = useState<ScratchKind>(pend?.ticket.kind ?? 'penny');
  const [open, setOpen] = useState<boolean[]>(Array(9).fill(false));
  const [done, setDone] = useState<{ prize: number; kind: ScratchKind; cells: number[] } | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const ticket = pend?.ticket;

  const buy = () => {
    const r = act((s) => buyScratchTicket(s, p.domain, kind));
    if (!r.ok) { setMsg({ ok: false, text: r.message }); sfx('bad'); return; }
    setOpen(Array(9).fill(false)); setDone(null); setMsg(null); sfx('coin');
  };
  const finish = () => {
    const tk = ticket!;
    const r = act((s) => revealScratch(s));
    setDone({ prize: (r.data?.prize as number) ?? 0, kind: tk.kind, cells: tk.cells });
    sfx(r.data?.prize ? 'win' : 'lose');
  };
  const scratch = (i: number) => {
    if (!ticket || open[i]) return;
    const next = open.map((v, j) => v || j === i);
    setOpen(next); sfx('tick');
    if (next.every(Boolean)) finish();
  };
  const show = ticket ?? (done ? { kind: done.kind, cells: done.cells, prize: done.prize } : null);
  const T = SCRATCH_TICKETS[show?.kind ?? kind];
  const controls = (
    <>
      <Field t={t} label="Ticket">
        <div className="space-y-2">
          {(Object.keys(SCRATCH_TICKETS) as ScratchKind[]).map((k) => {
            const x = SCRATCH_TICKETS[k];
            const any = x.table.reduce((s, [, q]) => s + q, 0);
            return (
              <button key={k} disabled={!!ticket} onClick={() => setKind(k)} className="flex w-full items-center gap-3 rounded-md border p-2 text-left disabled:opacity-60" style={{ borderColor: kind === k ? t.accent : t.line, background: t.card }}>
                <span className="h-10 w-8 rounded" style={{ background: `linear-gradient(160deg,${x.color},#8a6a17)` }} />
                <span className="flex-1 text-[12.5px]"><b className="block text-[13.5px]">{x.name} · {usd(x.price)}</b><span style={{ color: t.muted }}>Top {usd(x.table.at(-1)![0] * x.price)} · wins 1 in {(1 / any).toFixed(1)}</span></span>
              </button>
            );
          })}
        </div>
      </Field>
      <PlayButton t={t} onClick={ticket ? () => { setOpen(Array(9).fill(true)); finish(); } : buy}>{ticket ? 'Reveal all' : `Buy ticket · ${usd(SCRATCH_TICKETS[kind].price)}`}</PlayButton>
      <Note msg={msg} t={t} />
      <div className="text-[11.5px]" style={{ color: t.muted }}>Returns {pct(scratchExactRTP(kind))} for the {SCRATCH_TICKETS[kind].name}.</div>
    </>
  );
  const stage = (
    <div className="flex h-full flex-col items-center justify-center p-6" style={{ background: 'radial-gradient(circle at 50% 30%, #5c4510, #1a1204 75%)' }}>
      {show ? (
        <div className="w-[400px] rounded-2xl p-5 shadow-2xl" style={{ background: `linear-gradient(160deg,${T.color},#8a6a17)` }}>
          <div className="flex items-center justify-between text-black"><span className="font-serif text-[22px] font-black">{T.name}</span><span className="text-[13px] font-bold">{usd(T.price)}</span></div>
          <div className="text-[12px] font-semibold text-black/70">Match three amounts to win that amount.</div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {show.cells.map((c, i) => {
              const isOpen = !ticket || open[i];
              const winCell = done && done.prize > 0 && c === done.prize;
              return (
                <button key={i} onClick={() => scratch(i)} className="flex h-[88px] items-center justify-center rounded-lg text-[22px] font-black transition"
                  style={isOpen ? { background: winCell ? '#22c55e' : '#fffbea', color: winCell ? '#03210f' : '#3b2f0b' } : { background: 'repeating-linear-gradient(135deg,#b8b8b8,#b8b8b8 4px,#cfcfcf 4px,#cfcfcf 8px)', color: '#555' }}>
                  {isOpen ? `$${c}` : <PiBirdFill size={26} color="#8a8a8a" />}
                </button>
              );
            })}
          </div>
          <div className="mt-3 text-center text-[13px] font-black text-black/80">{ticket ? 'Click a panel to scratch it.' : done && done.prize > 0 ? `You won ${usd(done.prize)}!` : 'No match this time.'}</div>
        </div>
      ) : <div className="text-[14px] text-white/70">Choose a ticket and buy it to start scratching.</div>}
    </div>
  );
  return <GamePage cfg={cfg} p={p} id="scratch" controls={controls} stage={stage} footer="Each ticket's prizes and chances are fixed in advance and printed on the odds page. Most tickets win nothing." />;
}
