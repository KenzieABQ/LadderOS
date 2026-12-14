// The Tallwind originals: Kite, Dice, Pegfall, Mines, Limbo and Hi-Lo.
// Every result comes from the seeded engine; animations only reveal it.
import { useEffect, useRef, useState } from 'react';
import { PiDiamondFill, PiBombFill, PiArrowFatLinesUpFill, PiArrowFatLinesDownFill, PiSkipForwardBold, PiShuffleBold } from 'react-icons/pi';
import type { SiteProps } from '../types';
import { useGame } from '../../store/game';
import { usd } from '../kit';
import { BetAmount, Field, Note, PlayButton, ReadOnly, Seg, type Msg } from './common';
import { GamePage, type SiteCfg } from './shell';
import { PlayCard, RANKS } from './cards';
import { kiteLaunch, kiteCashOut, playDice, playPeg, minesStart, minesPick, minesCashOut, playLimbo, hiloBegin, hiloMove, hiloCashOut } from '../../engine/casino/play';
import { diceMultiple, diceExactRTP, pegExactRTP, pegBinChance, minesMultiplier, minesSurvive, hiloChance, type Card, type HiloGuess } from '../../engine/casino/games';
import { KITE_EDGE, KITE_GROWTH, KITE_MAX, DICE_CHANCE, DICE_EDGE, PEG_ROWS, PEG_MULTS, MINES_TILES, LIMBO_EDGE, LIMBO_MAX, HILO_MAX, type PegRisk } from '../../config/casino';
import { sfx } from '../../os/sound';

type G = { p: SiteProps; cfg: SiteCfg };
const pct = (x: number) => (x * 100).toFixed(2) + '%';
const CORAL = '#ff5c7a';
const field = 'h-10 w-full rounded-md border px-3 text-[14px] font-semibold outline-none';

// ================================================================ Kite
function KiteSprite({ x, y, fallen }: { x: number; y: number; fallen: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${fallen ? 160 : -18})`} style={{ transition: fallen ? 'transform .6s ease-in' : undefined }}>
      <polygon points="0,-16 11,0 0,20 -11,0" fill={fallen ? '#64748b' : CORAL} stroke="#fff" strokeWidth="1.5" />
      <line x1="0" y1="-16" x2="0" y2="20" stroke="#fff" strokeWidth="1" />
      <line x1="-11" y1="0" x2="11" y2="0" stroke="#fff" strokeWidth="1" />
      <path d="M0 20 q -6 10 0 18 q 6 8 0 16" fill="none" stroke="#fde68a" strokeWidth="1.5" />
    </g>
  );
}

export function Kite({ p, cfg }: G) {
  const { t } = cfg;
  const act = useGame((s) => s.act);
  const leftover = useGame((s) => s.game!.casinoPending?.kite);
  const [stake, setStake] = useState('5');
  const [auto, setAuto] = useState('');
  const [phase, setPhase] = useState<'idle' | 'flying' | 'ended'>('idle');
  const [mult, setMult] = useState(1);
  const [fallAt, setFallAt] = useState<number | null>(null);
  const [cashed, setCashed] = useState<number | null>(null);
  const [recent, setRecent] = useState<number[]>([]);
  const [msg, setMsg] = useState<Msg>(null);
  const raf = useRef(0);
  const flight = useRef<{ start: number; fall: number; auto: number | null; done: boolean } | null>(null);

  // a kite left in the air when the page closed is settled now (auto cash-out applies)
  useEffect(() => {
    if (leftover && !flight.current && useGame.getState().game?.casinoPending?.kite) {
      const r = act((s) => kiteCashOut(s, 0));
      setMsg({ ok: r.ok, text: `Your last kite: ${r.message}` });
    }
    return () => cancelAnimationFrame(raf.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const end = (at: number) => {
    const f = flight.current;
    if (!f || f.done) return;
    f.done = true;
    cancelAnimationFrame(raf.current);
    const r = act((s) => kiteCashOut(s, at));
    const paid = (r.data?.payout as number) ?? 0;
    const used = (r.data?.at as number) ?? at;
    setFallAt(f.fall);
    setRecent((x) => [f.fall, ...x].slice(0, 16));
    if (paid > 0) { setCashed(used); setMult(used); sfx('win'); } else { setCashed(null); setMult(f.fall); sfx('lose'); }
    setPhase('ended');
    setMsg({ ok: paid > 0, text: r.message });
  };

  const launch = () => {
    const a = auto.trim() ? Number(auto) : null;
    const r = act((s) => kiteLaunch(s, p.domain, Number(stake), a));
    if (!r.ok) { setMsg({ ok: false, text: r.message }); sfx('bad'); return; }
    flight.current = { start: performance.now(), fall: r.data!.fall as number, auto: a, done: false };
    setPhase('flying'); setMult(1); setFallAt(null); setCashed(null); setMsg(null);
    sfx('spin');
    const tick = () => {
      const f = flight.current!;
      const m = Math.floor(Math.exp(KITE_GROWTH * ((performance.now() - f.start) / 1000)) * 100) / 100;
      if (f.auto !== null && f.auto <= f.fall && m >= f.auto) return end(f.auto);
      if (m >= f.fall) return end(0);
      setMult(m);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };

  const W = 760, H = 420;
  const secs = Math.log(Math.max(1, mult)) / KITE_GROWTH;
  const span = Math.max(8, secs * 1.15);
  const top = Math.max(2, mult * 1.25);
  const px = (sx: number) => 50 + (sx / span) * (W - 80);
  const py = (m: number) => H - 40 - (Math.log(m) / Math.log(top)) * (H - 90);
  const pts: string[] = [];
  for (let i = 0; i <= 60; i++) { const sx = (secs * i) / 60; pts.push(`${px(sx)},${py(Math.exp(KITE_GROWTH * sx))}`); }
  const fallen = phase === 'ended' && cashed === null;
  const amt = Number(stake) || 0;
  const flying = phase === 'flying';

  const controls = (
    <>
      <BetAmount value={stake} onChange={setStake} t={t} disabled={flying} />
      <Field t={t} label="Auto cash-out" right={<span>optional</span>}>
        <div className="flex items-center rounded-md border pr-3" style={{ borderColor: t.line, background: t.raised }}>
          <input disabled={flying} value={auto} onChange={(e) => setAuto(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="e.g. 2.00" className="h-10 min-w-0 flex-1 bg-transparent px-3 text-[14px] font-semibold outline-none" aria-label="Auto cash-out" />×
        </div>
      </Field>
      <ReadOnly t={t} label="Profit at cash-out" value={<span style={{ color: flying ? t.win : undefined }}>{usd(Math.max(0, amt * (flying ? mult : Number(auto) || 2) - amt))}</span>} />
      {flying
        ? <PlayButton t={t} tone="win" onClick={() => end(mult)}>Cash out {usd(amt * mult)}</PlayButton>
        : <PlayButton t={t} onClick={launch}>Launch kite</PlayButton>}
      <Note msg={msg} t={t} />
    </>
  );
  const stage = (
    <div className="flex h-full flex-col">
      <div className="flex gap-1.5 overflow-hidden border-b px-4 py-2" style={{ borderColor: t.line }}>
        {recent.length ? recent.map((x, i) => <span key={i} className="shrink-0 rounded px-2 py-0.5 text-[11.5px] font-bold" style={{ background: x >= 2 ? '#0f3d2a' : '#3d1422', color: x >= 2 ? t.win : CORAL }}>{x.toFixed(2)}×</span>) : <span className="text-[11.5px]" style={{ color: t.muted }}>Your recent flights appear here.</span>}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full flex-1" style={{ background: 'linear-gradient(#17305e,#0f1923)' }}>
        {[1, 1.5, 2, 3, 5, 10, 20, 50, 100, 500].filter((m) => m <= top).map((m) => (
          <g key={m}><line x1="50" x2={W - 20} y1={py(m)} y2={py(m)} stroke="#ffffff12" /><text x="42" y={py(m) + 4} fill="#8aa0b8" fontSize="11" textAnchor="end">{m}×</text></g>
        ))}
        {phase !== 'idle' && <path d={`M${pts.join(' L')} L${px(secs)},${H - 40} L50,${H - 40} Z`} fill={fallen ? '#64748b22' : '#1fb4ff22'} />}
        {phase !== 'idle' && <polyline points={pts.join(' ')} fill="none" stroke={fallen ? '#64748b' : t.accent} strokeWidth="4" />}
        {phase !== 'idle' && <KiteSprite x={px(secs)} y={py(Math.max(1, mult)) - 10} fallen={fallen} />}
        <text x={W / 2 + 30} y={120} fill={fallen ? CORAL : cashed ? t.win : '#fff'} fontSize="72" fontWeight="900" textAnchor="middle">{mult.toFixed(2)}×</text>
        <text x={W / 2 + 30} y={152} fill="#8aa0b8" fontSize="15" textAnchor="middle">
          {phase === 'idle' ? 'Set a bet and launch' : flying ? `Cash out now for ${usd(amt * mult)}` : cashed ? `Cashed out at ${cashed.toFixed(2)}×, the kite fell at ${fallAt!.toFixed(2)}×` : 'The string snapped'}
        </text>
      </svg>
    </div>
  );
  return <GamePage cfg={cfg} p={p} id="kite" controls={controls} stage={stage} footer={<>The chance the kite is still flying at any multiplier x is {KITE_EDGE} ÷ x. So whatever you aim for, you get back {pct(KITE_EDGE)} on average. About 1 in 20 kites never leave the ground. Maximum {KITE_MAX}×.</>} />;
}

// ================================================================ Dice
export function Dice({ p, cfg }: G) {
  const { t } = cfg;
  const act = useGame((s) => s.act);
  const [stake, setStake] = useState('5');
  const [chance, setChance] = useState(50);
  const [dir, setDir] = useState<'under' | 'over'>('under');
  const [roll, setRoll] = useState<{ roll: number; win: boolean; payout: number } | null>(null);
  const [rolling, setRolling] = useState(false);
  const [shown, setShown] = useState(50);
  const [recent, setRecent] = useState<{ roll: number; win: boolean }[]>([]);
  const [msg, setMsg] = useState<Msg>(null);
  const mult = diceMultiple(chance);
  const amt = Number(stake) || 0;
  const lo = dir === 'under' ? 0 : 100 - chance;
  const hi = dir === 'under' ? chance : 100;

  const go = () => {
    const r = act((s) => playDice(s, p.domain, amt, chance, dir));
    if (!r.ok) { setMsg({ ok: false, text: r.message }); sfx('bad'); return; }
    const res = r.data as unknown as { roll: number; win: boolean; payout: number };
    setRolling(true); setRoll(null); setMsg(null); sfx('tick');
    let n = 0;
    const id = window.setInterval(() => {
      setShown(Math.floor(Math.random() * 10000) / 100);
      if (++n >= 8) {
        clearInterval(id);
        setShown(res.roll); setRoll(res); setRolling(false);
        setRecent((x) => [{ roll: res.roll, win: res.win }, ...x].slice(0, 12));
        sfx(res.win ? 'win' : 'lose');
      }
    }, 60);
  };

  const controls = (
    <>
      <BetAmount value={stake} onChange={setStake} t={t} disabled={rolling} />
      <ReadOnly t={t} label="Profit on win" value={<span style={{ color: t.win }}>{usd(amt * mult - amt)}</span>} />
      <Field t={t} label="Direction"><Seg t={t} value={dir} onChange={setDir} disabled={rolling} options={[{ v: 'under', label: 'Roll under' }, { v: 'over', label: 'Roll over' }]} /></Field>
      <PlayButton t={t} onClick={go} disabled={rolling}>Roll</PlayButton>
      <Note msg={msg} t={t} />
    </>
  );
  const stage = (
    <div className="flex h-full flex-col justify-center px-10 py-8" style={{ background: 'radial-gradient(ellipse at 50% 20%, #24154f, #0f1923 75%)' }}>
      <div className="flex justify-end gap-1.5">{recent.map((x, i) => <span key={i} className="rounded px-2 py-0.5 text-[11.5px] font-bold" style={{ background: x.win ? '#0f3d2a' : '#3d1422', color: x.win ? t.win : CORAL }}>{x.roll.toFixed(2)}</span>)}</div>
      <div className="mt-6 text-center text-[80px] font-black tabular-nums leading-none" style={{ color: roll ? (roll.win ? t.win : CORAL) : '#fff' }}>{shown.toFixed(2)}</div>
      <div className="relative mt-8 h-4 rounded-full" style={{ background: '#3d1422' }}>
        <div className="absolute top-0 h-4 rounded-full" style={{ left: `${lo}%`, width: `${hi - lo}%`, background: '#16a34a' }} />
        <div className="absolute -top-2 h-8 w-2 -translate-x-1/2 rounded bg-white shadow transition-all duration-75" style={{ left: `${shown}%` }} />
      </div>
      <div className="mt-1 flex justify-between text-[11px]" style={{ color: t.muted }}><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div>
      <input type="range" min={DICE_CHANCE.min} max={DICE_CHANCE.max} step={0.5} value={chance} onChange={(e) => setChance(Number(e.target.value))} disabled={rolling} className="mt-5 w-full accent-sky-400" aria-label="Win chance" />
      <div className="mt-5 grid grid-cols-3 gap-3 rounded-lg p-3" style={{ background: t.card }}>
        <ReadOnly t={t} label="Multiplier" value={`${mult.toFixed(4)}×`} />
        <ReadOnly t={t} label={dir === 'under' ? 'Roll under' : 'Roll over'} value={(dir === 'under' ? chance : 100 - chance).toFixed(2)} />
        <ReadOnly t={t} label="Win chance" value={`${chance.toFixed(2)}%`} />
      </div>
    </div>
  );
  return <GamePage cfg={cfg} p={p} id="dice" controls={controls} stage={stage} footer={<>The roll is a number from 0.00 to 99.99. The payout is {DICE_EDGE} × 100 ÷ win chance, rounded down, so every setting returns {pct(diceExactRTP(chance))}.</>} />;
}

// ================================================================ Pegfall
const GAP = 40, GAPY = 30, TOP = 34;
const PW = GAP * (PEG_ROWS + 3), PH = TOP + GAPY * PEG_ROWS + 60;
const binColor = (m: number) => (m >= 10 ? '#ff3b5c' : m >= 3 ? '#ff7a2f' : m >= 1.4 ? '#ffb02e' : m >= 1 ? '#ffd23b' : '#5b6b7d');

export function Pegfall({ p, cfg }: G) {
  const { t } = cfg;
  const act = useGame((s) => s.act);
  const [stake, setStake] = useState('2');
  const [risk, setRisk] = useState<PegRisk>('medium');
  const [ball, setBall] = useState<{ x: number; y: number } | null>(null);
  const [landed, setLanded] = useState<{ bin: number; mult: number; payout: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [recent, setRecent] = useState<number[]>([]);
  const [msg, setMsg] = useState<Msg>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((x) => clearTimeout(x)), []);
  const cx = PW / 2;
  const mults = PEG_MULTS[risk];

  const drop = () => {
    const amt = Number(stake);
    const r = act((s) => playPeg(s, p.domain, amt, risk));
    if (!r.ok) { setMsg({ ok: false, text: r.message }); sfx('bad'); return; }
    const res = r.data as unknown as { path: number[]; bin: number; mult: number; payout: number };
    setMsg(null); setLanded(null); setBusy(true);
    let x = cx;
    const steps: { x: number; y: number }[] = [{ x, y: TOP - 22 }];
    res.path.forEach((d, i) => { x += d ? GAP / 2 : -GAP / 2; steps.push({ x, y: TOP + i * GAPY + GAPY / 2 }); });
    steps.push({ x, y: TOP + PEG_ROWS * GAPY + 18 });
    steps.forEach((st, i) => timers.current.push(window.setTimeout(() => { setBall(st); if (i && i <= PEG_ROWS) sfx('tick'); }, i * 95)));
    timers.current.push(window.setTimeout(() => {
      setLanded(res); setBusy(false); setRecent((v) => [res.mult, ...v].slice(0, 10));
      sfx(res.mult > 1 ? 'win' : res.mult === 1 ? 'coin' : 'lose');
    }, steps.length * 95 + 60));
  };

  const controls = (
    <>
      <BetAmount value={stake} onChange={setStake} t={t} disabled={busy} />
      <Field t={t} label="Risk"><Seg t={t} value={risk} onChange={setRisk} disabled={busy} options={(Object.keys(PEG_MULTS) as PegRisk[]).map((k) => ({ v: k, label: k }))} /></Field>
      <ReadOnly t={t} label="Rows" value={`${PEG_ROWS} · RTP ${pct(pegExactRTP(risk))}`} />
      <PlayButton t={t} onClick={drop} disabled={busy}>Drop ball</PlayButton>
      <Note msg={msg} t={t} />
    </>
  );
  const stage = (
    <div className="relative flex h-full items-center justify-center p-4" style={{ background: 'radial-gradient(ellipse at 50% 10%, #3b1670, #0f1923 75%)' }}>
      <div className="absolute right-3 top-3 flex flex-col gap-1">{recent.map((m, i) => <span key={i} className="rounded px-2 py-0.5 text-center text-[11px] font-black text-black" style={{ background: binColor(m), opacity: 1 - i * 0.07 }}>{m}×</span>)}</div>
      <svg viewBox={`0 0 ${PW} ${PH}`} style={{ width: PW, maxWidth: '100%' }}>
        {[...Array(PEG_ROWS)].map((_, row) => [...Array(row + 3)].map((__, j) => <circle key={`${row}-${j}`} cx={cx + (j - (row + 2) / 2) * GAP} cy={TOP + row * GAPY} r="4" fill="#e2e8f0" />))}
        {mults.map((m, k) => {
          const x = cx + (k - PEG_ROWS / 2) * GAP;
          const hit = landed?.bin === k;
          return (
            <g key={k} transform={hit ? `translate(0 4)` : undefined}>
              <rect x={x - GAP / 2 + 2} y={TOP + PEG_ROWS * GAPY + 6} width={GAP - 4} height="26" rx="5" fill={binColor(m)} stroke={hit ? '#fff' : 'none'} strokeWidth="2" />
              <text x={x} y={TOP + PEG_ROWS * GAPY + 23} fontSize="10.5" fontWeight="800" fill="#0f1923" textAnchor="middle">{m}×</text>
            </g>
          );
        })}
        {ball && <circle cx={ball.x} cy={ball.y} r="8" fill={CORAL} stroke="#fff" strokeWidth="2" style={{ transition: 'cx 90ms linear, cy 90ms ease-in' }} />}
      </svg>
      {landed && !busy && <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full px-4 py-1.5 text-[14px] font-black" style={{ background: landed.mult >= 1 ? t.win : '#2a3a4a', color: landed.mult >= 1 ? '#04210f' : '#cbd5e1' }}>{landed.mult}× · {usd(landed.payout)}</div>}
    </div>
  );
  return <GamePage cfg={cfg} p={p} id="pegfall" controls={controls} stage={stage} footer={<>Each peg sends the ball left or right with equal chance. The middle bins are hit most often; the edges about 1 in {Math.round(1 / pegBinChance(0)).toLocaleString()}.</>} />;
}

// ================================================================ Mines
interface MinesView { field: number[]; opened: number[]; payout: number; boom: number | null }

export function Mines({ p, cfg }: G) {
  const { t } = cfg;
  const act = useGame((s) => s.act);
  const live = useGame((s) => s.game!.casinoPending?.mines);
  const [stake, setStake] = useState('2');
  const [count, setCount] = useState(3);
  const [ended, setEnded] = useState<MinesView | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const playing = !!live;
  const opened = live?.opened ?? ended?.opened ?? [];
  const mines = live?.count ?? count;
  const next = minesMultiplier(mines, opened.length + 1);
  const now = opened.length ? minesMultiplier(mines, opened.length) : 0;
  const amt = live?.stake ?? (Number(stake) || 0);

  const start = () => {
    const r = act((s) => minesStart(s, p.domain, Number(stake), count));
    if (!r.ok) { setMsg({ ok: false, text: r.message }); sfx('bad'); return; }
    setEnded(null); setMsg(null); sfx('open');
  };
  const pick = (tile: number) => {
    if (!playing || opened.includes(tile)) return;
    const r = act((s) => minesPick(s, tile));
    if (!r.ok) { setMsg({ ok: false, text: r.message }); return; }
    if (r.data?.done) {
      const d = r.data as unknown as { field: number[]; opened: number[]; payout: number };
      setEnded({ field: d.field, opened: d.opened, payout: d.payout, boom: d.field.includes(tile) ? tile : null });
      setMsg({ ok: d.payout > 0, text: r.message });
      sfx(d.payout > 0 ? 'win' : 'lose');
    } else sfx('coin');
  };
  const cash = () => {
    const r = act((s) => minesCashOut(s));
    if (!r.ok) { setMsg({ ok: false, text: r.message }); sfx('bad'); return; }
    const d = r.data as unknown as { field: number[]; opened: number[]; payout: number };
    setEnded({ field: d.field, opened: d.opened, payout: d.payout, boom: null });
    setMsg({ ok: true, text: r.message });
    sfx('win');
  };
  const randomTile = () => {
    const free = [...Array(MINES_TILES).keys()].filter((x) => !opened.includes(x));
    pick(free[Math.floor(Math.random() * free.length)]);
  };

  const controls = (
    <>
      <BetAmount value={stake} onChange={setStake} t={t} disabled={playing} />
      <Field t={t} label="Mines" right={<span>{MINES_TILES - mines} gems</span>}>
        <select disabled={playing} value={mines} onChange={(e) => setCount(Number(e.target.value))} className={field} style={{ borderColor: t.line, background: t.raised, color: t.text }} aria-label="Mines">
          {[...Array(24)].map((_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
        </select>
      </Field>
      {playing ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            <ReadOnly t={t} label="Current" value={`${now.toFixed(2)}×`} />
            <ReadOnly t={t} label="Next tile" value={`${next.toFixed(2)}×`} />
          </div>
          <ReadOnly t={t} label={`Chance next tile is safe`} value={pct(minesSurvive(mines, opened.length + 1) / minesSurvive(mines, opened.length))} />
          <button onClick={randomTile} className="flex h-10 items-center justify-center gap-1.5 rounded-md text-[13px] font-bold" style={{ background: t.raised }}><PiShuffleBold size={14} /> Pick a random tile</button>
          <PlayButton t={t} tone="win" onClick={cash} disabled={!opened.length}>{opened.length ? `Cash out ${usd(amt * now)}` : 'Open a tile first'}</PlayButton>
        </>
      ) : <PlayButton t={t} onClick={start}>Bet</PlayButton>}
      <Note msg={msg} t={t} />
    </>
  );
  const stage = (
    <div className="flex h-full items-center justify-center p-6" style={{ background: 'radial-gradient(ellipse at 50% 20%, #0f4a33, #0f1923 75%)' }}>
      <div className="grid grid-cols-5 gap-2.5">
        {[...Array(MINES_TILES)].map((_, i) => {
          const isOpen = opened.includes(i);
          const showAll = !!ended && !playing;
          const isMine = showAll && ended!.field.includes(i);
          const boom = showAll && ended!.boom === i;
          const revealed = isOpen || showAll;
          return (
            <button key={i} onClick={() => pick(i)} disabled={!playing || isOpen}
              className={`flex h-[78px] w-[78px] items-center justify-center rounded-lg transition ${playing && !isOpen ? 'hover:-translate-y-0.5 hover:brightness-125' : ''}`}
              style={{
                background: boom ? '#7f1d2d' : revealed ? '#0b1620' : '#2a4157',
                boxShadow: revealed ? 'inset 0 2px 6px rgba(0,0,0,.5)' : '0 4px 0 #1b2b3a',
                opacity: showAll && !isOpen && !isMine ? 0.55 : 1,
              }}>
              {revealed && (isMine ? <PiBombFill size={34} color={boom ? '#ffb4b4' : '#ff6b7f'} /> : <PiDiamondFill size={34} color={isOpen ? '#34f5a6' : '#3bb98a'} />)}
            </button>
          );
        })}
      </div>
    </div>
  );
  return <GamePage cfg={cfg} p={p} id="mines" controls={controls} stage={stage}
    footer="Choose how many mines hide in the 25 tiles, then open tiles one at a time. Each gem raises your multiplier by (tiles left ÷ safe tiles left); the 4% edge is taken once, so every strategy returns 96%. Hit a mine and the bet is lost. Cash out whenever you like after the first gem." />;
}

// ================================================================ Limbo
export function Limbo({ p, cfg }: G) {
  const { t } = cfg;
  const act = useGame((s) => s.act);
  const [stake, setStake] = useState('2');
  const [target, setTarget] = useState('2.00');
  const [shown, setShown] = useState(1);
  const [res, setRes] = useState<{ result: number; win: boolean; payout: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [recent, setRecent] = useState<{ r: number; w: boolean }[]>([]);
  const [msg, setMsg] = useState<Msg>(null);
  const tg = Number(target) || 0;
  const amt = Number(stake) || 0;
  const chance = tg >= 1.01 ? Math.min(1, LIMBO_EDGE / tg) : 0;
  const go = () => {
    const r = act((s) => playLimbo(s, p.domain, amt, tg));
    if (!r.ok) { setMsg({ ok: false, text: r.message }); sfx('bad'); return; }
    const d = r.data as unknown as { result: number; win: boolean; payout: number };
    setMsg(null); setRes(null); setBusy(true); sfx('tick');
    const t0 = performance.now();
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / 650);
      setShown(1 + (d.result - 1) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
      else { setShown(d.result); setRes(d); setBusy(false); setRecent((x) => [{ r: d.result, w: d.win }, ...x].slice(0, 12)); sfx(d.win ? 'win' : 'lose'); }
    };
    requestAnimationFrame(step);
  };
  const controls = (
    <>
      <BetAmount value={stake} onChange={setStake} t={t} disabled={busy} />
      <Field t={t} label="Target multiplier">
        <div className="flex items-center rounded-md border pr-3" style={{ borderColor: t.line, background: t.raised }}>
          <input disabled={busy} value={target} onChange={(e) => setTarget(e.target.value.replace(/[^0-9.]/g, ''))} className="h-10 min-w-0 flex-1 bg-transparent px-3 text-[14px] font-semibold outline-none" aria-label="Target multiplier" />×
        </div>
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <ReadOnly t={t} label="Win chance" value={pct(chance)} />
        <ReadOnly t={t} label="Profit on win" value={<span style={{ color: t.win }}>{usd(Math.max(0, amt * tg - amt))}</span>} />
      </div>
      <PlayButton t={t} onClick={go} disabled={busy}>Bet</PlayButton>
      <Note msg={msg} t={t} />
    </>
  );
  const stage = (
    <div className="flex h-full flex-col items-center justify-center p-6" style={{ background: 'radial-gradient(ellipse at 50% 30%, #1b2a6b, #0f1923 75%)' }}>
      <div className="absolute right-4 top-4 flex gap-1.5">{recent.map((x, i) => <span key={i} className="rounded px-2 py-0.5 text-[11.5px] font-bold" style={{ background: x.w ? '#0f3d2a' : '#3d1422', color: x.w ? t.win : CORAL }}>{x.r.toFixed(2)}×</span>)}</div>
      <div className="text-[96px] font-black tabular-nums leading-none" style={{ color: res ? (res.win ? t.win : CORAL) : '#fff' }}>{shown.toFixed(2)}×</div>
      <div className="mt-3 text-[14px]" style={{ color: t.muted }}>{res ? (res.win ? `Above your ${tg.toFixed(2)}× target: +${usd(res.payout)}` : `Below your ${tg.toFixed(2)}× target`) : `Win if the result reaches ${tg ? tg.toFixed(2) : '…'}×`}</div>
    </div>
  );
  return <GamePage cfg={cfg} p={p} id="limbo" controls={controls} stage={stage} footer={<>Pick a target from 1.01× to {LIMBO_MAX}×. The result is {LIMBO_EDGE} ÷ (1 − u) for a random u, so the chance of reaching x is {LIMBO_EDGE} ÷ x and every target returns {pct(LIMBO_EDGE)}.</>} />;
}

// ================================================================ Hi-Lo
interface HiloEnd { trail: { card: Card; guess: string }[]; last: Card | null; payout: number; stake: number }

export function HiLo({ p, cfg }: G) {
  const { t } = cfg;
  const act = useGame((s) => s.act);
  const live = useGame((s) => s.game!.casinoPending?.hilo);
  const [stake, setStake] = useState('2');
  const [ended, setEnded] = useState<HiloEnd | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const playing = !!live;
  const card = live?.card ?? ended?.last ?? null;
  const rank = card?.rank ?? 7;
  const mult = live?.mult ?? 0;
  const shownMult = Math.floor(Math.min(HILO_MAX, mult) * 100) / 100;
  const amt = live?.stake ?? (Number(stake) || 0);
  const trail = live?.trail ?? ended?.trail ?? [];

  const start = () => {
    const r = act((s) => hiloBegin(s, p.domain, Number(stake)));
    if (!r.ok) { setMsg({ ok: false, text: r.message }); sfx('bad'); return; }
    setEnded(null); setMsg(null); sfx('open');
  };
  const move = (m: HiloGuess | 'skip') => {
    const r = act((s) => hiloMove(s, m));
    if (!r.ok) { setMsg({ ok: false, text: r.message }); sfx('bad'); return; }
    if (r.data?.done) {
      setEnded(r.data as unknown as HiloEnd);
      setMsg({ ok: (r.data.payout as number) > 0, text: r.message });
      sfx((r.data.payout as number) > 0 ? 'win' : 'lose');
    } else { setMsg(null); sfx(m === 'skip' ? 'tick' : 'coin'); }
  };
  const cash = () => {
    const r = act((s) => hiloCashOut(s));
    if (!r.ok) { setMsg({ ok: false, text: r.message }); sfx('bad'); return; }
    setEnded(r.data as unknown as HiloEnd);
    setMsg({ ok: true, text: r.message });
    sfx('win');
  };
  const opt = (g: HiloGuess) => {
    const c = hiloChance(rank, g);
    const m = (mult || 0.96) / c;
    return { chance: c, mult: m };
  };
  const hi = opt('higher');
  const lo = opt('lower');
  const guessBtn = (g: HiloGuess) => {
    const o = g === 'higher' ? hi : lo;
    const label = g === 'higher' ? (rank === 1 ? 'Higher' : rank === 13 ? 'Same' : 'Higher or same') : rank === 13 ? 'Lower' : rank === 1 ? 'Same' : 'Lower or same';
    return (
      <button disabled={!playing} onClick={() => move(g)} className="flex h-14 items-center gap-3 rounded-md px-3 text-left disabled:opacity-40" style={{ background: t.raised }}>
        {g === 'higher' ? <PiArrowFatLinesUpFill size={22} color={t.win} /> : <PiArrowFatLinesDownFill size={22} color={CORAL} />}
        <span className="flex-1"><b className="block text-[13.5px]">{label}</b><span className="text-[11.5px]" style={{ color: t.muted }}>{pct(o.chance)} · {o.chance < 1 ? `${(Math.floor(Math.min(HILO_MAX, o.mult) * 100) / 100).toFixed(2)}×` : 'no change'}</span></span>
      </button>
    );
  };
  const controls = (
    <>
      <BetAmount value={stake} onChange={setStake} t={t} disabled={playing} />
      {playing ? (
        <>
          {guessBtn('higher')}
          {guessBtn('lower')}
          <button onClick={() => move('skip')} className="flex h-10 items-center justify-center gap-1.5 rounded-md text-[13px] font-bold" style={{ background: t.raised }}><PiSkipForwardBold size={14} /> Skip this card</button>
          <PlayButton t={t} tone="win" onClick={cash} disabled={!live!.guesses}>{live!.guesses ? `Cash out ${usd(amt * shownMult)}` : 'Make a guess first'}</PlayButton>
        </>
      ) : <PlayButton t={t} onClick={start}>Bet</PlayButton>}
      <Note msg={msg} t={t} />
    </>
  );
  const stage = (
    <div className="flex h-full flex-col p-6" style={{ background: 'radial-gradient(ellipse at 50% 20%, #6b2410, #0f1923 75%)' }}>
      <div className="flex flex-1 items-center justify-center gap-10">
        <div className="text-center text-[12px] font-bold uppercase tracking-wider" style={{ color: t.muted }}>King<br />highest</div>
        <div className="text-center">
          <PlayCard c={card} size={1.7} back="#7a1405" />
          <div className="mt-4 text-[30px] font-black" style={{ color: playing ? '#fff' : ended ? (ended.payout > 0 ? t.win : CORAL) : t.muted }}>
            {playing ? `${shownMult.toFixed(2)}×` : ended ? (ended.payout > 0 ? `+${usd(ended.payout)}` : 'Round lost') : 'Place a bet'}
          </div>
          {playing && <div className="text-[12.5px]" style={{ color: t.muted }}>Cash out now: {usd(amt * shownMult)}</div>}
        </div>
        <div className="text-center text-[12px] font-bold uppercase tracking-wider" style={{ color: t.muted }}>Ace<br />lowest</div>
      </div>
      <div className="mt-4">
        <div className="mb-1 text-[11px] font-bold uppercase tracking-wider" style={{ color: t.muted }}>This round</div>
        <div className="flex min-h-[64px] gap-2 overflow-x-auto">
          {trail.length ? trail.map((x, i) => (
            <div key={i} className="flex shrink-0 flex-col items-center">
              <PlayCard c={x.card} size={0.5} />
              <span className="mt-0.5 text-[10px] font-bold" style={{ color: x.guess === 'skip' ? t.muted : x.guess === 'higher' ? t.win : CORAL }}>{x.guess === 'skip' ? 'skip' : x.guess === 'higher' ? '▲' : '▼'} {RANKS[x.card.rank]}</span>
            </div>
          )) : <span className="text-[12px]" style={{ color: t.muted }}>Cards you pass appear here.</span>}
        </div>
      </div>
    </div>
  );
  return <GamePage cfg={cfg} p={p} id="hilo" controls={controls} stage={stage}
    footer="Guess whether the next card is higher or lower (a tie counts for you). Every card comes from a fresh deck. Each right guess multiplies your win by 1 ÷ its chance; the 4% edge is taken once per round, so every strategy returns 96%. Skips are free." />;
}
