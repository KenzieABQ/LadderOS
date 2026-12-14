// Shared casino pieces: join gate, wallet strip, bet controls, cashier, limits, reality check.
// Play money only: every dollar here comes from and returns to the in-game bank.
import { useState, type ReactNode } from 'react';
import { PiCoffeeFill, PiShieldCheckFill, PiTimerFill, PiWarningFill, PiArrowCircleDownFill, PiArrowCircleUpFill, PiReceiptFill, PiCoinsFill } from 'react-icons/pi';
import { useGame } from '../../store/game';
import type { SiteProps } from '../types';
import { AuthBox, A, usd } from '../kit';
import { register, depositTo, withdrawFrom, cancelBonus, takeBreak, limits, onBreak, siteNet, acknowledgeRealityCheck } from '../../engine/casino/wallet';
import { primary } from '../../engine/bank';
import { fmtDate } from '../../engine/calendar';
import { BREAK_DAYS, BONUS_MAX, BONUS_WAGER_MULT, REALITY_CHECK_ROUNDS, GAMBLING_LIMITS } from '../../config/casino';
import { STAGES } from '../../config/careers';
import { sfx } from '../../os/sound';
import { GameArt, type ArtId } from './art';

export interface Theme {
  brand: string;
  /** Main buttons and highlights, and the text colour that sits on them. */
  accent: string;
  onAccent: string;
  /** Page, sidebar / top bar, panels, raised controls. */
  bg: string;
  side: string;
  card: string;
  raised: string;
  line: string;
  text: string;
  muted: string;
  win: string;
  lose: string;
  /** Where the cashier lives on this site. */
  cashier: string;
}

export type Msg = { ok: boolean; text: string } | null;

export function Note({ msg, t }: { msg: Msg; t?: Theme }) {
  if (!msg) return null;
  return (
    <div className="mt-3 rounded-md border-l-4 px-3 py-2 text-[13px] font-semibold" style={{ background: msg.ok ? '#0f2e22' : '#3a1418', borderColor: msg.ok ? (t?.win ?? '#22c55e') : (t?.lose ?? '#ef4444'), color: msg.ok ? '#c6f6d5' : '#fecaca' }}>
      {msg.text}
    </div>
  );
}

export function Card({ t, children, className = '' }: { t: Theme; children: ReactNode; className?: string }) {
  return <div className={`rounded-lg border p-5 ${className}`} style={{ background: t.card, borderColor: t.line }}>{children}</div>;
}

export function PanelTitle({ icon, children, t }: { icon?: ReactNode; children: ReactNode; t: Theme }) {
  return <div className="flex items-center gap-2 text-[15px] font-bold" style={{ color: t.text }}>{icon && <span style={{ color: t.accent }}>{icon}</span>}{children}</div>;
}

const COLLAGE: ArtId[] = ['slots', 'blackjack', 'kite', 'mines'];

/** Shows the join / sign-in box, the break notice, or the game. */
export function Gate({ p, t, children }: { p: SiteProps; t: Theme; children: ReactNode }) {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  const [adult, setAdult] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const acc = g.casino[p.domain];
  if (!p.session) {
    return (
      <div className="mx-auto mt-4 grid max-w-[760px] grid-cols-[1fr_1.1fr] overflow-hidden rounded-xl border" style={{ borderColor: t.line, background: t.side }}>
        <div className="relative min-h-[420px] overflow-hidden">
          <div className="absolute inset-0 grid grid-cols-2 gap-1 p-1 opacity-70">{COLLAGE.map((a) => <div key={a} className="relative overflow-hidden rounded"><GameArt id={a} /></div>)}</div>
          <div className="absolute inset-0" style={{ background: `linear-gradient(transparent 20%, ${t.side} 92%)` }} />
          <div className="absolute inset-x-0 bottom-0 p-6">
            <div className="font-serif text-[26px] font-bold leading-tight">{t.brand}</div>
            <div className="mt-1 text-[13px]" style={{ color: t.muted }}>Sign in or create an account to play. Play money only: nothing here can be bought with, or turned into, real money.</div>
          </div>
        </div>
        <div className="bg-white p-6 text-[#111]"><AuthBox p={p} brand={t.brand} color={t.accent === '#e7b53c' ? '#8a6414' : '#0b6fb8'} initial={g.siteAccounts[p.domain] ? 'signin' : 'signup'} /></div>
      </div>
    );
  }
  if (!acc) {
    return (
      <div className="mx-auto mt-4 max-w-[480px]">
        <Card t={t}>
          <PanelTitle t={t} icon={<PiCoinsFill size={20} />}>Open your {t.brand} wallet</PanelTitle>
          <p className="mt-2 text-[13px]" style={{ color: t.muted }}>Your wallet holds money you deposit from your in-game bank. It is play money: nothing here can be bought with real money, exchanged for anything real or cashed out of the game.</p>
          <label className="mt-3 flex items-start gap-2 text-[13px]"><input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} className="mt-0.5" /> {g.character.name} is 18 or older and I have read the <A to="/terms" go={p.go} className="underline">terms</A>.</label>
          <button disabled={!adult} onClick={() => { const r = act((s) => register(s, p.domain, p.session!)); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'good' : 'bad'); }} className="mt-4 w-full rounded-md py-2.5 text-[14px] font-bold disabled:opacity-40" style={{ background: t.accent, color: t.onAccent }}>Open wallet</button>
          <Note msg={msg} t={t} />
        </Card>
      </div>
    );
  }
  const brk = onBreak(g);
  if (brk) {
    return (
      <div className="mx-auto max-w-[460px] py-10 text-center">
        <PiCoffeeFill size={40} className="mx-auto" style={{ color: t.accent }} />
        <div className="mt-3 text-[20px] font-bold">You are taking a break</div>
        <p className="mt-2 text-[13.5px]" style={{ color: t.muted }}>Games and deposits are closed until {fmtDate(brk)}. You can still withdraw your balance in the <A to={t.cashier} go={p.go} className="underline">cashier</A>.</p>
      </div>
    );
  }
  return <>{children}<RealityCheck t={t} go={p.go} /></>;
}

/** Wallet, bonus, today's limit and lifetime result. `hold` shows an older balance while an animation plays. */
export function WalletStrip({ domain, t, hold }: { domain: string; t: Theme; hold?: number | null }) {
  const g = useGame((s) => s.game!);
  const a = g.casino[domain];
  if (!a) return null;
  const l = limits(g);
  const life = g.stats.gamblingNet;
  const used = Math.min(1, g.stats.stakedToday / l.stake);
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border px-4 py-2.5 text-[12.5px]" style={{ background: t.card, borderColor: t.line }}>
      <span style={{ color: t.muted }}>Balance <b className="ml-1 text-[14px]" style={{ color: t.text }}>{usd(hold ?? a.wallet)}</b></span>
      {(a.bonus > 0 || a.wagerLeft > 0) && <span style={{ color: t.muted }}>Bonus <b style={{ color: t.text }}>{usd(a.bonus)}</b> · wager {usd(a.wagerLeft)} more</span>}
      <span className="flex items-center gap-2" style={{ color: t.muted }}>
        Staked today
        <span className="relative h-1.5 w-24 overflow-hidden rounded-full" style={{ background: t.raised }}><span className="absolute inset-y-0 left-0" style={{ width: `${used * 100}%`, background: used > 0.85 ? t.lose : t.accent }} /></span>
        {usd(g.stats.stakedToday)} of {usd(l.stake)}
      </span>
      <span className="ml-auto" style={{ color: t.muted }}>All casinos, lifetime <b style={{ color: life < 0 ? t.lose : t.win }}>{usd(life, true)}</b></span>
    </div>
  );
}

// ---------------------------------------------------------------- controls used by every game panel
export function Field({ label, right, children, t }: { label: string; right?: ReactNode; children: ReactNode; t: Theme }) {
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-[12px] font-semibold" style={{ color: t.muted }}><span>{label}</span>{right}</div>
      {children}
    </div>
  );
}

/** Bet amount with ½ and 2× like most game panels. */
export function BetAmount({ value, onChange, t, disabled = false, label = 'Bet amount' }: { value: string; onChange: (v: string) => void; t: Theme; disabled?: boolean; label?: string }) {
  const n = Number(value) || 0;
  const set = (x: number) => onChange(String(Math.max(0, Math.round(x * 100) / 100)));
  return (
    <Field t={t} label={label} right={<span>{usd(n)}</span>}>
      <div className="flex h-10 items-stretch overflow-hidden rounded-md border" style={{ borderColor: t.line, background: t.raised }}>
        <span className="flex items-center pl-3 text-[13px]" style={{ color: t.muted }}>$</span>
        <input disabled={disabled} value={value} onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, ''))} className="min-w-0 flex-1 bg-transparent px-2 text-[14px] font-semibold outline-none disabled:opacity-60" aria-label={label} />
        <button disabled={disabled} onClick={() => set(n / 2)} className="w-11 border-l text-[12.5px] font-bold hover:brightness-125 disabled:opacity-40" style={{ borderColor: t.line, background: t.card }}>½</button>
        <button disabled={disabled} onClick={() => set(n * 2)} className="w-11 border-l text-[12.5px] font-bold hover:brightness-125 disabled:opacity-40" style={{ borderColor: t.line, background: t.card }}>2×</button>
      </div>
    </Field>
  );
}

/** Kept for older pages: a stake field with quick amounts. */
export function StakeInput({ value, onChange, t, presets = [1, 5, 10, 25], disabled = false }: { value: string; onChange: (v: string) => void; t: Theme; presets?: number[]; disabled?: boolean }) {
  return (
    <div>
      <BetAmount value={value} onChange={onChange} t={t} disabled={disabled} />
      <div className="mt-1.5 flex gap-1">{presets.map((v) => <button key={v} disabled={disabled} onClick={() => onChange(String(v))} className="flex-1 rounded py-1 text-[12px] font-semibold disabled:opacity-40" style={{ background: t.raised, color: t.muted }}>${v}</button>)}</div>
    </div>
  );
}

export function Seg<T extends string | number>({ options, value, onChange, t, disabled = false }: { options: { v: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; t: Theme; disabled?: boolean }) {
  return (
    <div className="flex rounded-md p-1" style={{ background: t.raised }}>
      {options.map((o) => (
        <button key={String(o.v)} disabled={disabled} onClick={() => onChange(o.v)} className="flex-1 rounded px-2 py-1.5 text-[12.5px] font-bold capitalize transition disabled:opacity-50"
          style={value === o.v ? { background: t.card, color: t.text, boxShadow: `inset 0 -2px 0 ${t.accent}` } : { color: t.muted }}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function PlayButton({ children, onClick, disabled = false, t, tone }: { children: ReactNode; onClick: () => void; disabled?: boolean; t: Theme; tone?: 'win' }) {
  return (
    <button onClick={onClick} disabled={disabled} className="h-12 w-full rounded-md text-[15px] font-black tracking-wide transition hover:brightness-110 active:translate-y-px disabled:opacity-50"
      style={{ background: tone === 'win' ? t.win : t.accent, color: tone === 'win' ? '#04210f' : t.onAccent }}>
      {children}
    </button>
  );
}

export function ReadOnly({ label, value, t }: { label: string; value: ReactNode; t: Theme }) {
  return (
    <Field t={t} label={label}>
      <div className="flex h-10 items-center rounded-md border px-3 text-[14px] font-semibold" style={{ borderColor: t.line, background: t.card }}>{value}</div>
    </Field>
  );
}

export function RealityCheck({ t, go }: { t: Theme; go: (u: string) => void }) {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  if ((g.stats.roundsSinceCheck ?? 0) < REALITY_CHECK_ROUNDS) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-[420px] overflow-hidden rounded-xl border" style={{ background: t.side, borderColor: t.line, color: t.text }}>
        <div className="flex items-center gap-2 px-5 py-3 text-[16px] font-bold" style={{ background: t.card }}><PiTimerFill size={20} style={{ color: t.accent }} /> Reality check</div>
        <div className="p-5">
          <p className="text-[13.5px]">You have played {REALITY_CHECK_ROUNDS} rounds since the last check.</p>
          <ul className="mt-2 space-y-1 text-[13.5px]">
            <li>Result today: <b>{usd(g.stats.gamblingNetToday, true)}</b></li>
            <li>Result across all casinos, lifetime: <b style={{ color: g.stats.gamblingNet < 0 ? t.lose : t.win }}>{usd(g.stats.gamblingNet, true)}</b></li>
            <li>Total ever staked: <b>{usd(g.stats.wagered)}</b></li>
          </ul>
          <p className="mt-2 text-[12.5px]" style={{ color: t.muted }}>Every game here returns less than you stake over time. Winnings never count toward milestones or your career.</p>
          <div className="mt-4 flex gap-2">
            <button onClick={() => act((s) => acknowledgeRealityCheck(s), { quiet: true })} className="flex-1 rounded-md py-2 text-[13.5px] font-bold" style={{ background: t.accent, color: t.onAccent }}>Keep playing</button>
            <button onClick={() => { act((s) => acknowledgeRealityCheck(s), { quiet: true }); go('/limits'); }} className="flex-1 rounded-md border py-2 text-[13.5px] font-semibold" style={{ borderColor: t.line }}>Take a break</button>
          </div>
        </div>
      </div>
    </div>
  );
}

type CashTab = 'deposit' | 'withdraw' | 'history';

export function Cashier({ p, t, allowBonus }: { p: SiteProps; t: Theme; allowBonus: boolean }) {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  const [tab, setTab] = useState<CashTab>((p.query.tab as CashTab) || 'deposit');
  const [dep, setDep] = useState('20');
  const [wd, setWd] = useState('');
  const [bonus, setBonus] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const a = g.casino[p.domain];
  if (!a) return null;
  const bonusUsed = !!g.flags['bonus_' + p.domain];
  const bank = primary(g).balance;
  const run = (fn: () => { ok: boolean; message: string }) => { const r = fn(); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'coin' : 'bad'); };
  const input = 'h-11 min-w-0 flex-1 bg-transparent px-2 text-[15px] font-semibold outline-none';
  return (
    <div className="mx-auto max-w-[760px]">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="font-serif text-[26px] font-bold">Wallet</h1>
          <div className="text-[13px]" style={{ color: t.muted }}>Balance <b style={{ color: t.text }}>{usd(a.wallet)}</b>{a.bonus > 0 ? <> · bonus <b style={{ color: t.text }}>{usd(a.bonus)}</b></> : null} · your result here <b style={{ color: siteNet(a) < 0 ? t.lose : t.win }}>{usd(siteNet(a), true)}</b></div>
        </div>
        <A to="/limits" go={p.go} className="text-[12.5px] underline" style={{ color: t.muted }}>Limits & breaks</A>
      </div>
      <div className="mt-4 overflow-hidden rounded-xl border" style={{ borderColor: t.line, background: t.side }}>
        <div className="flex border-b" style={{ borderColor: t.line }}>
          {([['deposit', 'Deposit', PiArrowCircleDownFill], ['withdraw', 'Withdraw', PiArrowCircleUpFill], ['history', 'History', PiReceiptFill]] as const).map(([k, label, Icon]) => (
            <button key={k} onClick={() => { setTab(k); setMsg(null); }} className="flex flex-1 items-center justify-center gap-2 py-3 text-[13.5px] font-bold"
              style={tab === k ? { color: t.text, boxShadow: `inset 0 -3px 0 ${t.accent}`, background: t.card } : { color: t.muted }}>
              <Icon size={17} /> {label}
            </button>
          ))}
        </div>
        <div className="p-5">
          {tab === 'deposit' && (
            <>
              <div className="text-[12.5px]" style={{ color: t.muted }}>From your main bank account ({usd(bank)}). Minimum $5. Play money only.</div>
              <div className="mt-3 flex items-center rounded-md border pl-3" style={{ borderColor: t.line, background: t.raised }}>$<input value={dep} onChange={(e) => setDep(e.target.value.replace(/[^0-9.]/g, ''))} className={input} aria-label="Deposit amount" /></div>
              <div className="mt-2 grid grid-cols-4 gap-2">{[10, 20, 50, 100].map((v) => <button key={v} onClick={() => setDep(String(v))} className="rounded-md py-2 text-[13px] font-bold" style={{ background: Number(dep) === v ? t.accent : t.raised, color: Number(dep) === v ? t.onAccent : t.text }}>${v}</button>)}</div>
              {allowBonus && !bonusUsed && (
                <label className="mt-4 flex items-start gap-2 rounded-md border p-3 text-[12.5px]" style={{ borderColor: t.line }}>
                  <input type="checkbox" checked={bonus} onChange={(e) => setBonus(e.target.checked)} className="mt-0.5" />
                  <span>Add the welcome bonus: we match this deposit up to ${BONUS_MAX}. You must then wager {BONUS_WAGER_MULT}× the bonus before you can withdraw <i>anything</i>, including your own money. <A to="/terms" go={p.go} className="underline">Terms</A></span>
                </label>
              )}
              <button onClick={() => run(() => act((s) => depositTo(s, p.domain, Number(dep), allowBonus && bonus)))} className="mt-4 h-11 w-full rounded-md text-[14.5px] font-black" style={{ background: t.accent, color: t.onAccent }}>Deposit {usd(Number(dep) || 0)}</button>
            </>
          )}
          {tab === 'withdraw' && (
            <>
              <div className="text-[12.5px]" style={{ color: t.muted }}>Back to your bank in 1 to 3 days. Available: {usd(a.wallet)}.</div>
              <div className="mt-3 flex items-center rounded-md border pl-3" style={{ borderColor: t.line, background: t.raised }}>
                $<input value={wd} onChange={(e) => setWd(e.target.value.replace(/[^0-9.]/g, ''))} placeholder={a.wallet.toFixed(2)} className={input} aria-label="Withdraw amount" />
                <button onClick={() => setWd(a.wallet.toFixed(2))} className="mr-1 rounded px-3 py-1.5 text-[12px] font-bold" style={{ background: t.card }}>Max</button>
              </div>
              {a.wagerLeft > 0 && (
                <div className="mt-3 rounded-md border px-3 py-2 text-[12.5px]" style={{ borderColor: t.line }}>
                  Bonus active: {usd(a.wagerLeft)} still to wager.{' '}
                  {g.flags['readTerms_' + p.domain] ? <button onClick={() => run(() => act((s) => cancelBonus(s, p.domain)))} className="font-bold underline" style={{ color: t.accent }}>Cancel the bonus (terms §14.3)</button> : <span style={{ color: t.muted }}>The terms explain your options.</span>}
                </div>
              )}
              <button onClick={() => run(() => act((s) => withdrawFrom(s, p.domain, Number(wd || a.wallet))))} className="mt-4 h-11 w-full rounded-md border-2 text-[14.5px] font-black" style={{ borderColor: t.accent, color: t.accent }}>Withdraw {usd(Number(wd || a.wallet) || 0)}</button>
              {a.pending.length > 0 && <div className="mt-3 text-[12.5px]" style={{ color: t.muted }}>{a.pending.map((x, i) => <div key={i}>{usd(x.amount)} arriving {fmtDate(x.day)}</div>)}</div>}
            </>
          )}
          {tab === 'history' && (
            <>
              <div className="text-[12.5px]" style={{ color: t.muted }}>Deposited {usd(a.deposited)} · withdrawn {usd(a.withdrawn)} · your result here: <b style={{ color: siteNet(a) < 0 ? t.lose : t.win }}>{usd(siteNet(a), true)}</b></div>
              {a.history.length === 0 ? <div className="mt-3 text-[13px]" style={{ color: t.muted }}>No rounds played yet.</div> : (
                <table className="mt-2 w-full text-[12.5px]">
                  <thead><tr className="text-left" style={{ color: t.muted }}><th className="py-1.5 font-semibold">Day</th><th className="font-semibold">Game</th><th className="text-right font-semibold">Bet</th><th className="text-right font-semibold">Paid</th><th className="text-right font-semibold">Result</th></tr></thead>
                  <tbody>
                    {a.history.slice(-30).reverse().map((h, i) => (
                      <tr key={i} className="border-t" style={{ borderColor: t.line }}>
                        <td className="py-1.5">{fmtDate(h.day)}</td><td>{h.game}</td><td className="text-right">{usd(h.stake)}</td><td className="text-right">{usd(h.payout)}</td>
                        <td className="text-right font-semibold" style={{ color: h.payout - h.stake < 0 ? t.lose : t.win }}>{usd(h.payout - h.stake, true)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}
          <Note msg={msg} t={t} />
        </div>
      </div>
    </div>
  );
}

export function SafePlay({ t }: { t: Theme }) {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  const [msg, setMsg] = useState<Msg>(null);
  const l = limits(g);
  const brk = onBreak(g);
  return (
    <div className="mx-auto max-w-[860px] space-y-4">
      <h1 className="font-serif text-[26px] font-bold">Play safe</h1>
      <Card t={t}>
        <PanelTitle t={t} icon={<PiShieldCheckFill size={18} />}>Your limits today</PanelTitle>
        <p className="mt-1 text-[13px]" style={{ color: t.muted }}>Every licensed casino in Port Halden shares these limits. They grow with your career stage and reset when you sleep.</p>
        <div className="mt-3 grid grid-cols-3 gap-3 text-[13px]">
          <div className="rounded-md p-3" style={{ background: t.raised }}><div style={{ color: t.muted }}>Staked today</div><div className="text-[18px] font-bold">{usd(g.stats.stakedToday)} <span className="text-[13px] font-normal" style={{ color: t.muted }}>of {usd(l.stake)}</span></div></div>
          <div className="rounded-md p-3" style={{ background: t.raised }}><div style={{ color: t.muted }}>Result today</div><div className="text-[18px] font-bold">{usd(g.stats.gamblingNetToday, true)} <span className="text-[13px] font-normal" style={{ color: t.muted }}>stop at +{usd(l.win)}</span></div></div>
          <div className="rounded-md p-3" style={{ background: t.raised }}><div style={{ color: t.muted }}>Lifetime, all casinos</div><div className="text-[18px] font-bold" style={{ color: g.stats.gamblingNet < 0 ? t.lose : t.win }}>{usd(g.stats.gamblingNet, true)}</div></div>
        </div>
        <table className="mt-4 w-full text-[12.5px]">
          <thead><tr className="text-left" style={{ color: t.muted }}><th className="py-1">Career stage</th><th className="text-right">Daily stake limit</th><th className="text-right">Daily win stop</th></tr></thead>
          <tbody>{Object.entries(GAMBLING_LIMITS).map(([st, v]) => <tr key={st} className="border-t" style={{ borderColor: t.line }}><td className="py-1">{st} · {STAGES[Number(st) - 1]?.name ?? ''}</td><td className="text-right">{usd(v.stake)}</td><td className="text-right">{usd(v.win)}</td></tr>)}</tbody>
        </table>
      </Card>
      <Card t={t}>
        <PanelTitle t={t} icon={<PiCoffeeFill size={18} />}>Take a break</PanelTitle>
        <p className="mt-1 text-[13px]" style={{ color: t.muted }}>Closes every casino to you for a while: no stakes, no deposits. Withdrawals still work. A break cannot be shortened.</p>
        {brk ? <div className="mt-3 text-[13.5px] font-semibold">On a break until {fmtDate(brk)}.</div> : (
          <div className="mt-3 flex gap-2">{BREAK_DAYS.map((d) => <button key={d} onClick={() => { const r = act((s) => takeBreak(s, d)); setMsg({ ok: r.ok, text: r.message }); }} className="rounded-md border px-4 py-2 text-[13px] font-semibold hover:brightness-125" style={{ borderColor: t.line, background: t.raised }}>{d} day{d > 1 ? 's' : ''}</button>)}</div>
        )}
        <Note msg={msg} t={t} />
      </Card>
      <Card t={t}>
        <PanelTitle t={t} icon={<PiWarningFill size={18} />}>Good to know</PanelTitle>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px]">
          <li>Play money only. Nothing here can be bought with real money, won as a real prize or cashed out of the game.</li>
          <li>Every game returns between 92% and 97% of what is staked over time. In the long run the house wins.</li>
          <li>Gambling winnings never count toward money milestones, season goals, promotions, founding a company or online match scores.</li>
          <li>You can hide every casino, ad and promo mail with one switch in Control Panel → Privacy & Gambling.</li>
        </ul>
      </Card>
    </div>
  );
}
