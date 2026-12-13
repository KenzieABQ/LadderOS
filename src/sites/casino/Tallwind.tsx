// tallwind.bet: fictional instant games (kite, dice, pegfall). Play money only.
import { useEffect, useRef, useState } from 'react';
import { Wind, Dices, Triangle, Sigma } from 'lucide-react';
import type { SiteProps } from '../types';
import { useGame } from '../../store/game';
import { A, NotFound, usd } from '../kit';
import { ReadMarker } from '../banks/Harborline';
import { Gate, WalletStrip, StakeInput, Cashier, SafePlay, Card, Note, type Theme, type Msg } from './common';
import { kiteLaunch, kiteCashOut, playDice, playPeg } from '../../engine/casino/play';
import { diceMultiple, diceExactRTP, pegExactRTP, pegBinChance } from '../../engine/casino/games';
import { KITE_EDGE, KITE_GROWTH, KITE_MAX, DICE_CHANCE, DICE_EDGE, PEG_ROWS, PEG_MULTS, type PegRisk } from '../../config/casino';
import { sfx } from '../../os/sound';

const T: Theme = { brand: 'Tallwind', accent: '#38bdf8', card: '#111a3a', line: '#24315e', text: '#e6ecff', muted: '#93a0c8' };
const BG = '#0a1028';
const CORAL = '#fb7185';
const pct = (x: number) => (x * 100).toFixed(2) + '%';
const NAV: [string, string][] = [['/kite', 'Kite'], ['/dice', 'Dice'], ['/pegfall', 'Pegfall'], ['/wallet', 'Wallet'], ['/fair', 'How the odds work'], ['/limits', 'Limits']];

export function TallwindSite(p: SiteProps) {
  const { path, go, session, setSession } = p;
  const g = useGame((s) => s.game!);
  let page;
  if (path === '/') page = <Home p={p} />;
  else if (path === '/kite') page = <Gate p={p} t={T}><Kite p={p} /></Gate>;
  else if (path === '/dice') page = <Gate p={p} t={T}><Dice p={p} /></Gate>;
  else if (path === '/pegfall') page = <Gate p={p} t={T}><Pegfall p={p} /></Gate>;
  else if (path === '/wallet') page = session && g.casino[p.domain] ? <Cashier p={p} t={T} allowBonus={false} /> : <Gate p={p} t={T}><div /></Gate>;
  else if (path === '/fair') page = <Fair />;
  else if (path === '/limits') page = <SafePlay t={T} />;
  else if (path === '/terms') page = <Terms />;
  else page = <NotFound go={go} home="/" brand="Tallwind" color={T.accent} />;
  return (
    <div className="min-h-full" style={{ background: BG, color: T.text }}>
      <header className="border-b" style={{ borderColor: T.line, background: 'linear-gradient(90deg,#0d1640,#0a1028)' }}>
        <div className="mx-auto flex max-w-[1080px] items-center gap-6 px-5 py-3">
          <A to="/" go={go} className="flex items-center gap-2 text-[22px] font-black lowercase tracking-tight"><Wind size={24} color={T.accent} /><span>tall<span style={{ color: T.accent }}>wind</span></span></A>
          <nav className="flex flex-1 gap-4 text-[13px]">
            {NAV.map(([to, label]) => <A key={to} to={to} go={go} className={path === to ? 'font-bold text-white' : 'hover:text-white'} style={{ color: path === to ? undefined : T.muted }}>{label}</A>)}
          </nav>
          {session ? <span className="text-[12.5px]" style={{ color: T.muted }}>{session} · <button onClick={() => setSession(null)} className="underline">sign out</button></span>
            : <A to="/wallet" go={go} className="rounded-md px-4 py-1.5 text-[13px] font-bold text-black" style={{ background: T.accent }}>Sign in</A>}
        </div>
      </header>
      <main className="mx-auto max-w-[1080px] px-5 py-6">{page}</main>
      <footer className="border-t py-5 text-center text-[11.5px]" style={{ borderColor: T.line, color: T.muted }}>
        Tallwind · instant games for Port Halden · play money only, no real prizes or cash-out · <A to="/fair" go={go} className="underline">odds</A> · <A to="/limits" go={go} className="underline">limits</A> · <A to="/terms" go={go} className="underline">terms</A>
      </footer>
    </div>
  );
}

function Home({ p }: { p: SiteProps }) {
  const g = useGame((s) => s.game!);
  const games = [
    { to: '/kite', icon: Wind, name: 'Kite', blurb: 'Watch the multiplier climb. Cash out before the string snaps.', rtp: KITE_EDGE },
    { to: '/dice', icon: Dices, name: 'Dice', blurb: 'Pick your own odds from 2% to 95%.', rtp: DICE_EDGE },
    { to: '/pegfall', icon: Triangle, name: 'Pegfall', blurb: 'Twelve rows of pegs, thirteen bins.', rtp: pegExactRTP('medium') },
  ];
  return (
    <div>
      <div className="rounded-2xl p-8" style={{ background: 'linear-gradient(135deg,#1e3a8a,#0a1028 70%)' }}>
        <h1 className="max-w-[560px] text-[38px] font-black leading-tight">Fast games. Honest maths.</h1>
        <p className="mt-2 max-w-[560px] text-[14px]" style={{ color: T.muted }}>Every Tallwind game publishes the formula behind it. Over time every game returns {pct(KITE_EDGE)} to {pct(DICE_EDGE)} of what you stake, so the longer you play the closer you get to losing that edge.</p>
        <div className="mt-4 flex gap-3">
          <A to="/kite" go={p.go} className="rounded-md px-5 py-2.5 text-[14px] font-bold text-black" style={{ background: T.accent }}>Fly a kite</A>
          <A to="/fair" go={p.go} className="rounded-md border px-5 py-2.5 text-[14px] font-semibold" style={{ borderColor: T.accent, color: T.accent }}>How the odds work</A>
        </div>
      </div>
      {p.session && g.casino[p.domain] && <div className="mt-4"><WalletStrip domain={p.domain} t={T} /></div>}
      <div className="mt-6 grid grid-cols-3 gap-4">
        {games.map((x) => (
          <A key={x.to} to={x.to} go={p.go} className="block rounded-xl border p-5 transition hover:-translate-y-0.5" style={{ background: T.card, borderColor: T.line }}>
            <x.icon size={28} color={T.accent} />
            <div className="mt-3 text-[19px] font-bold">{x.name}</div>
            <div className="mt-1 text-[12.5px]" style={{ color: T.muted }}>{x.blurb}</div>
            <div className="mt-3 text-[11.5px] font-bold uppercase tracking-wider" style={{ color: T.accent }}>Returns {pct(x.rtp)}</div>
          </A>
        ))}
      </div>
      <p className="mt-5 text-[12.5px]" style={{ color: T.muted }}>No welcome bonus, no wagering rules: what you deposit is yours to withdraw. Daily limits are shared with every casino in Port Halden. <A to="/limits" go={p.go} className="underline">Your limits</A></p>
    </div>
  );
}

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

function Kite({ p }: { p: SiteProps }) {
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
    setRecent((x) => [f.fall, ...x].slice(0, 14));
    if (paid > 0) { setCashed(used); setMult(used); sfx('win'); }
    else { setCashed(null); setMult(f.fall); sfx('lose'); }
    setPhase('ended');
    setMsg({ ok: paid > 0, text: r.message });
  };

  const launch = () => {
    const a = auto.trim() ? Number(auto) : null;
    const r = act((s) => kiteLaunch(s, p.domain, Number(stake), a));
    if (!r.ok) { setMsg({ ok: false, text: r.message }); sfx('bad'); return; }
    flight.current = { start: performance.now(), fall: r.data!.fall as number, auto: a, done: false };
    setPhase('flying');
    setMult(1);
    setFallAt(null);
    setCashed(null);
    setMsg(null);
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

  // chart: x = seconds, y = log multiplier
  const W = 640, H = 300;
  const secs = Math.log(Math.max(1, mult)) / KITE_GROWTH;
  const span = Math.max(8, secs * 1.15);
  const top = Math.max(2, mult * 1.25);
  const px = (sx: number) => 40 + (sx / span) * (W - 60);
  const py = (m: number) => H - 30 - (Math.log(m) / Math.log(top)) * (H - 60);
  const pts: string[] = [];
  for (let i = 0; i <= 60; i++) { const sx = (secs * i) / 60; pts.push(`${px(sx)},${py(Math.exp(KITE_GROWTH * sx))}`); }
  const fallen = phase === 'ended' && cashed === null;
  const amt = Number(stake) || 0;

  return (
    <div>
      <WalletStrip domain={p.domain} t={T} />
      <div className="mt-5 grid grid-cols-[1fr_280px] gap-5">
        <div className="rounded-xl border" style={{ borderColor: T.line, background: 'linear-gradient(#13225a,#0a1028)' }}>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
            {[1, 1.5, 2, 3, 5, 10, 20, 50, 100, 500].filter((m) => m <= top).map((m) => (
              <g key={m}><line x1="40" x2={W - 20} y1={py(m)} y2={py(m)} stroke="#ffffff14" /><text x="34" y={py(m) + 4} fill="#93a0c8" fontSize="11" textAnchor="end">{m}×</text></g>
            ))}
            {phase !== 'idle' && <polyline points={pts.join(' ')} fill="none" stroke={fallen ? '#64748b' : T.accent} strokeWidth="3" />}
            {phase !== 'idle' && <KiteSprite x={px(secs)} y={py(Math.max(1, mult)) - 10} fallen={fallen} />}
            <text x={W / 2 + 40} y={78} fill={fallen ? CORAL : cashed ? '#86efac' : '#fff'} fontSize="54" fontWeight="900" textAnchor="middle">{mult.toFixed(2)}×</text>
            <text x={W / 2 + 40} y={106} fill="#93a0c8" fontSize="14" textAnchor="middle">
              {phase === 'idle' ? 'Set a stake and launch' : phase === 'flying' ? `Cash out now for ${usd(amt * mult)}` : cashed ? `Cashed out at ${cashed.toFixed(2)}×, the kite fell at ${fallAt!.toFixed(2)}×` : 'The string snapped'}
            </text>
          </svg>
          <div className="flex flex-wrap gap-1.5 border-t px-4 py-2" style={{ borderColor: T.line }}>
            <span className="text-[11.5px]" style={{ color: T.muted }}>Your recent flights:</span>
            {recent.length ? recent.map((x, i) => <span key={i} className="rounded px-1.5 text-[11.5px] font-bold" style={{ background: x >= 2 ? '#14532d' : '#3f1d2b', color: x >= 2 ? '#86efac' : '#fda4af' }}>{x.toFixed(2)}×</span>) : <span className="text-[11.5px]" style={{ color: T.muted }}>none yet</span>}
          </div>
        </div>
        <Card t={T}>
          <StakeInput value={stake} onChange={setStake} t={T} presets={[1, 5, 10, 25]} disabled={phase === 'flying'} />
          <div className="mt-3 text-[11px] font-bold uppercase tracking-wider" style={{ color: T.muted }}>Auto cash-out (optional)</div>
          <div className="mt-1 flex w-[140px] items-center rounded-md border px-2" style={{ borderColor: T.line }}>
            <input disabled={phase === 'flying'} value={auto} onChange={(e) => setAuto(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="e.g. 2.00" className="w-full bg-transparent py-1.5 text-[14px] outline-none" aria-label="Auto cash-out" />×
          </div>
          {phase === 'flying'
            ? <button onClick={() => end(mult)} className="mt-4 w-full rounded-md py-3 text-[15px] font-black text-black" style={{ background: '#86efac' }}>Cash out {usd(amt * mult)}</button>
            : <button onClick={launch} className="mt-4 w-full rounded-md py-3 text-[15px] font-black text-black" style={{ background: T.accent }}>Launch kite</button>}
          <Note msg={msg} />
          <p className="mt-3 text-[11.5px]" style={{ color: T.muted }}>The chance the kite is still flying at any multiplier x is {KITE_EDGE} ÷ x. So whatever you aim for, you get back {pct(KITE_EDGE)} on average. About 1 in 20 kites never leave the ground. Maximum {KITE_MAX}×.</p>
        </Card>
      </div>
    </div>
  );
}

// ================================================================ Dice
function Dice({ p }: { p: SiteProps }) {
  const act = useGame((s) => s.act);
  const [stake, setStake] = useState('5');
  const [chance, setChance] = useState(50);
  const [dir, setDir] = useState<'under' | 'over'>('under');
  const [roll, setRoll] = useState<{ roll: number; win: boolean; payout: number } | null>(null);
  const [rolling, setRolling] = useState(false);
  const [shown, setShown] = useState(50);
  const [msg, setMsg] = useState<Msg>(null);
  const mult = diceMultiple(chance);
  const amt = Number(stake) || 0;
  const lo = dir === 'under' ? 0 : 100 - chance;
  const hi = dir === 'under' ? chance : 100;

  const go = () => {
    const r = act((s) => playDice(s, p.domain, amt, chance, dir));
    if (!r.ok) { setMsg({ ok: false, text: r.message }); sfx('bad'); return; }
    const res = r.data as unknown as { roll: number; win: boolean; payout: number };
    setRolling(true);
    setRoll(null);
    setMsg(null);
    sfx('tick');
    let n = 0;
    const id = window.setInterval(() => {
      setShown(Math.floor(Math.random() * 10000) / 100);
      if (++n >= 8) {
        clearInterval(id);
        setShown(res.roll);
        setRoll(res);
        setRolling(false);
        sfx(res.win ? 'win' : 'lose');
      }
    }, 60);
  };

  return (
    <div>
      <WalletStrip domain={p.domain} t={T} />
      <div className="mt-5 rounded-xl border p-6" style={{ borderColor: T.line, background: T.card }}>
        <div className="text-center text-[64px] font-black tabular-nums" style={{ color: roll ? (roll.win ? '#86efac' : CORAL) : '#fff' }}>{shown.toFixed(2)}</div>
        <div className="relative mx-auto mt-2 h-4 max-w-[760px] rounded-full" style={{ background: '#3f1d2b' }}>
          <div className="absolute top-0 h-4 rounded-full" style={{ left: `${lo}%`, width: `${hi - lo}%`, background: '#166534' }} />
          <div className="absolute -top-1.5 h-7 w-1.5 -translate-x-1/2 rounded bg-white transition-all duration-75" style={{ left: `${shown}%` }} />
        </div>
        <div className="mx-auto flex max-w-[760px] justify-between text-[11px]" style={{ color: T.muted }}><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div>
        <div className="mx-auto mt-6 grid max-w-[760px] grid-cols-[1fr_auto] items-end gap-6">
          <div>
            <div className="flex items-center justify-between text-[12px]" style={{ color: T.muted }}>
              <span>Win chance <b className="text-[15px] text-white">{chance.toFixed(1)}%</b></span>
              <span>Pays <b className="text-[15px] text-white">{mult.toFixed(4)}×</b> · win {usd(amt * mult)}</span>
            </div>
            <input type="range" min={DICE_CHANCE.min} max={DICE_CHANCE.max} step={0.5} value={chance} onChange={(e) => setChance(Number(e.target.value))} disabled={rolling} className="mt-2 w-full accent-sky-400" aria-label="Win chance" />
            <div className="mt-3 flex items-end gap-4">
              <StakeInput value={stake} onChange={setStake} t={T} presets={[1, 5, 10]} disabled={rolling} />
              <div className="flex overflow-hidden rounded-md border" style={{ borderColor: T.line }}>
                {(['under', 'over'] as const).map((d) => <button key={d} onClick={() => setDir(d)} className="px-3 py-1.5 text-[12.5px] font-semibold" style={dir === d ? { background: T.accent, color: '#000' } : undefined}>Roll {d} {d === 'under' ? chance.toFixed(1) : (100 - chance).toFixed(1)}</button>)}
              </div>
            </div>
          </div>
          <button onClick={go} disabled={rolling} className="rounded-md px-10 py-4 text-[16px] font-black text-black disabled:opacity-50" style={{ background: T.accent }}>Roll</button>
        </div>
        <div className="mx-auto max-w-[760px]"><Note msg={msg} />
          {roll && !rolling && <div className="mt-2 text-center text-[14px]">{roll.win ? <b style={{ color: '#86efac' }}>Won {usd(roll.payout)}</b> : <span style={{ color: T.muted }}>No win. You needed {dir} {dir === 'under' ? chance.toFixed(2) : (100 - chance).toFixed(2)}.</span>}</div>}
        </div>
        <p className="mx-auto mt-4 max-w-[760px] text-[11.5px]" style={{ color: T.muted }}>The roll is a number from 0.00 to 99.99. The payout is {DICE_EDGE} × 100 ÷ win chance, rounded down, so every setting returns {pct(diceExactRTP(chance))}.</p>
      </div>
    </div>
  );
}

// ================================================================ Pegfall
const GAP = 38, GAPY = 30, TOP = 30;
const PW = GAP * (PEG_ROWS + 3), PH = TOP + GAPY * PEG_ROWS + 70;
const binColor = (m: number) => (m >= 10 ? '#ef4444' : m >= 3 ? '#f97316' : m >= 1.4 ? '#f59e0b' : m >= 1 ? '#eab308' : '#64748b');

function Pegfall({ p }: { p: SiteProps }) {
  const act = useGame((s) => s.act);
  const wallet = useGame((s) => s.game!.casino[p.domain]?.wallet ?? 0);
  const [stake, setStake] = useState('2');
  const [risk, setRisk] = useState<PegRisk>('medium');
  const [ball, setBall] = useState<{ x: number; y: number } | null>(null);
  const [landed, setLanded] = useState<{ bin: number; mult: number; payout: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [hold, setHold] = useState<number | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((x) => clearTimeout(x)), []);
  const cx = PW / 2;
  const mults = PEG_MULTS[risk];

  const drop = () => {
    const amt = Number(stake);
    const before = wallet;
    const r = act((s) => playPeg(s, p.domain, amt, risk));
    if (!r.ok) { setMsg({ ok: false, text: r.message }); sfx('bad'); return; }
    const res = r.data as unknown as { path: number[]; bin: number; mult: number; payout: number };
    setMsg(null);
    setLanded(null);
    setBusy(true);
    setHold(Math.max(0, before - amt));
    let x = cx;
    const steps: { x: number; y: number }[] = [{ x, y: TOP - 22 }];
    res.path.forEach((d, i) => { x += d ? GAP / 2 : -GAP / 2; steps.push({ x, y: TOP + i * GAPY + GAPY / 2 }); });
    steps.push({ x, y: TOP + PEG_ROWS * GAPY + 18 });
    steps.forEach((st, i) => timers.current.push(window.setTimeout(() => { setBall(st); if (i && i <= PEG_ROWS) sfx('tick'); }, i * 95)));
    timers.current.push(window.setTimeout(() => {
      setLanded(res);
      setBusy(false);
      setHold(null);
      sfx(res.mult > 1 ? 'win' : res.mult === 1 ? 'coin' : 'lose');
    }, steps.length * 95 + 60));
  };

  return (
    <div>
      <WalletStrip domain={p.domain} t={T} hold={hold} />
      <div className="mt-5 grid grid-cols-[1fr_280px] gap-5">
        <div className="flex justify-center rounded-xl border p-3" style={{ borderColor: T.line, background: T.card }}>
          <svg viewBox={`0 0 ${PW} ${PH}`} style={{ width: PW, maxWidth: '100%' }}>
            {[...Array(PEG_ROWS)].map((_, row) => [...Array(row + 3)].map((__, j) => (
              <circle key={`${row}-${j}`} cx={cx + (j - (row + 2) / 2) * GAP} cy={TOP + row * GAPY} r="3.5" fill="#cbd5e1" />
            )))}
            {mults.map((m, k) => {
              const x = cx + (k - PEG_ROWS / 2) * GAP;
              const hit = landed?.bin === k;
              return (
                <g key={k}>
                  <rect x={x - GAP / 2 + 2} y={TOP + PEG_ROWS * GAPY + 6} width={GAP - 4} height="26" rx="5" fill={binColor(m)} opacity={hit ? 1 : 0.75} stroke={hit ? '#fff' : 'none'} strokeWidth="2" />
                  <text x={x} y={TOP + PEG_ROWS * GAPY + 23} fontSize="10.5" fontWeight="800" fill="#0a1028" textAnchor="middle">{m}×</text>
                </g>
              );
            })}
            {ball && <circle cx={ball.x} cy={ball.y} r="7" fill={CORAL} stroke="#fff" strokeWidth="1.5" style={{ transition: 'cx 90ms linear, cy 90ms ease-in' }} />}
          </svg>
        </div>
        <Card t={T}>
          <StakeInput value={stake} onChange={setStake} t={T} presets={[1, 2, 5, 10]} disabled={busy} />
          <div className="mt-3 text-[11px] font-bold uppercase tracking-wider" style={{ color: T.muted }}>Risk</div>
          <div className="mt-1 flex overflow-hidden rounded-md border" style={{ borderColor: T.line }}>
            {(Object.keys(PEG_MULTS) as PegRisk[]).map((k) => <button key={k} disabled={busy} onClick={() => setRisk(k)} className="flex-1 py-1.5 text-[12.5px] font-semibold capitalize" style={risk === k ? { background: T.accent, color: '#000' } : undefined}>{k}</button>)}
          </div>
          <button onClick={drop} disabled={busy} className="mt-4 w-full rounded-md py-3 text-[15px] font-black text-black disabled:opacity-50" style={{ background: T.accent }}>Drop ball</button>
          <Note msg={msg} />
          {landed && !busy && <div className="mt-3 text-center text-[14px]">{landed.mult}× · <b style={{ color: landed.mult >= 1 ? '#86efac' : CORAL }}>{usd(landed.payout)}</b></div>}
          <p className="mt-3 text-[11.5px]" style={{ color: T.muted }}>Each peg sends the ball left or right with equal chance. The middle bins are hit most often; the edges about 1 in {Math.round(1 / pegBinChance(0)).toLocaleString()}. Returns {pct(pegExactRTP(risk))} at {risk} risk.</p>
        </Card>
      </div>
    </div>
  );
}

// ================================================================ odds explained
function Fair() {
  const xs = [1.01, 1.5, 2, 3, 5, 10, 100];
  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-[30px] font-black"><Sigma size={26} color={T.accent} /> How the odds work</h1>
        <p className="text-[13.5px]" style={{ color: T.muted }}>Return to player (RTP) is what a game pays back, on average, per dollar staked. Each number below is exact and is also checked by simulating more than a million rounds.</p>
      </div>
      <Card t={T}>
        <h2 className="text-[18px] font-bold">Kite · RTP {pct(KITE_EDGE)}</h2>
        <p className="mt-1 text-[13px]" style={{ color: T.muted }}>When the kite launches, the multiplier where it falls is already decided: a random number u from 0 to 1 gives {KITE_EDGE} ÷ (1 − u), rounded down to the cent. The chance it is still flying at x is {KITE_EDGE} ÷ x.</p>
        <table className="mt-2 w-full text-[13px]">
          <thead><tr className="text-left" style={{ color: T.muted }}><th className="py-1">Cash out at</th><th className="text-right">Chance you get there</th><th className="text-right">Average return</th></tr></thead>
          <tbody>{xs.map((x) => <tr key={x} className="border-t" style={{ borderColor: T.line }}><td className="py-1">{x}×</td><td className="text-right">{pct(Math.min(1, KITE_EDGE / x))}</td><td className="text-right">{pct(Math.min(1, KITE_EDGE / x) * x)}</td></tr>)}</tbody>
        </table>
      </Card>
      <Card t={T}>
        <h2 className="text-[18px] font-bold">Dice · RTP {pct(DICE_EDGE)}</h2>
        <p className="mt-1 text-[13px]" style={{ color: T.muted }}>Payout multiple = {DICE_EDGE} × 100 ÷ win chance, rounded down to four decimals. A 50% roll pays {diceMultiple(50)}×, a 10% roll pays {diceMultiple(10)}×, a 90% roll pays {diceMultiple(90)}×.</p>
      </Card>
      <Card t={T}>
        <h2 className="text-[18px] font-bold">Pegfall</h2>
        <p className="mt-1 text-[13px]" style={{ color: T.muted }}>Twelve 50/50 bounces. Landing in bin k has the chance of k rights out of 12: C(12, k) ÷ 4,096.</p>
        <table className="mt-2 w-full text-[12.5px]">
          <thead><tr className="text-left" style={{ color: T.muted }}><th className="py-1">Bin</th><th className="text-right">Chance</th>{(Object.keys(PEG_MULTS) as PegRisk[]).map((k) => <th key={k} className="text-right capitalize">{k} · {pct(pegExactRTP(k))}</th>)}</tr></thead>
          <tbody>{[...Array(PEG_ROWS + 1)].map((_, k) => <tr key={k} className="border-t" style={{ borderColor: T.line }}><td className="py-0.5">{k}</td><td className="text-right">{(pegBinChance(k) * 100).toFixed(3)}%</td>{(Object.keys(PEG_MULTS) as PegRisk[]).map((r) => <td key={r} className="text-right">{PEG_MULTS[r][k]}×</td>)}</tr>)}</tbody>
        </table>
      </Card>
    </div>
  );
}

function Terms() {
  const act = useGame((s) => s.act);
  return (
    <div className="mx-auto max-w-[760px] text-[13px] leading-relaxed" style={{ color: T.muted }}>
      <h1 className="text-[28px] font-black text-white">Terms</h1>
      <p className="mt-3"><b className="text-white">1. Play money.</b> Tallwind balances come from your in-game bank. Nothing can be bought with real money, won as a real prize or cashed out of the game.</p>
      <p className="mt-2"><b className="text-white">2. No bonuses.</b> We do not offer deposit bonuses, so there are never wagering requirements on your money.</p>
      <p className="mt-2"><b className="text-white">3. Limits.</b> Daily stake limits and the daily win stop are shared with every Port Halden casino and depend on your career stage.</p>
      <p className="mt-2"><b className="text-white">4. Rounds left open.</b> If you leave while a kite is flying, it is settled the next time you open Kite or overnight. Auto cash-out applies if you set one; otherwise the kite is lost.</p>
      <p className="mt-2"><b className="text-white">5. Withdrawals</b> reach your bank in 1 to 3 days.</p>
      <p className="mt-2"><b className="text-white">6. Breaks.</b> A break set on the Limits page closes every casino to you and cannot be shortened.</p>
      <ReadMarker onSeen={() => act((s) => { s.flags['readTerms_tallwind.bet'] = true; }, { quiet: true })} />
    </div>
  );
}
