// Shared casino pieces: join gate, wallet strip, cashier, limits, reality check.
// Play money only: every dollar here comes from and returns to the in-game bank.
import { useState, type ReactNode } from 'react';
import { AlertTriangle, Coffee, ShieldCheck, Timer } from 'lucide-react';
import { useGame } from '../../store/game';
import type { SiteProps } from '../types';
import { AuthBox, A, usd } from '../kit';
import { register, depositTo, withdrawFrom, cancelBonus, takeBreak, limits, onBreak, siteNet, acknowledgeRealityCheck } from '../../engine/casino/wallet';
import { primary } from '../../engine/bank';
import { fmtDate } from '../../engine/calendar';
import { BREAK_DAYS, BONUS_MAX, BONUS_WAGER_MULT, REALITY_CHECK_ROUNDS, GAMBLING_LIMITS } from '../../config/casino';
import { STAGES } from '../../config/careers';
import { sfx } from '../../os/sound';

export interface Theme {
  brand: string;
  accent: string;
  /** Card background and border (the sites are dark). */
  card: string;
  line: string;
  text: string;
  muted: string;
}

export type Msg = { ok: boolean; text: string } | null;

export function Note({ msg }: { msg: Msg }) {
  if (!msg) return null;
  return <div className={`mt-3 rounded-md px-3 py-2 text-[13px] font-semibold ${msg.ok ? 'bg-[#14532d]/60 text-[#bbf7d0]' : 'bg-[#7f1d1d]/60 text-[#fecaca]'}`}>{msg.text}</div>;
}

export function Card({ t, children, className = '' }: { t: Theme; children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border p-5 ${className}`} style={{ background: t.card, borderColor: t.line }}>{children}</div>;
}

/** Shows the join / sign-in box, the break notice, or the game. */
export function Gate({ p, t, children }: { p: SiteProps; t: Theme; children: ReactNode }) {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  const [adult, setAdult] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const acc = g.casino[p.domain];
  if (!p.session) {
    return (
      <div className="mx-auto max-w-[420px] py-6">
        <div className="mb-3 text-center text-[13px]" style={{ color: t.muted }}>Sign in or create an account to play. Play money only.</div>
        <div className="rounded-xl bg-white p-6 shadow-xl"><AuthBox p={p} brand={t.brand} color={t.accent} initial={g.siteAccounts[p.domain] ? 'signin' : 'signup'} /></div>
      </div>
    );
  }
  if (!acc) {
    return (
      <div className="mx-auto max-w-[460px] py-6">
        <Card t={t}>
          <div className="text-[18px] font-bold">Open your {t.brand} wallet</div>
          <p className="mt-2 text-[13px]" style={{ color: t.muted }}>Your wallet holds money you deposit from your in-game bank. It is play money: nothing here can be bought with real money, exchanged for anything real or cashed out of the game.</p>
          <label className="mt-3 flex items-start gap-2 text-[13px]"><input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} className="mt-0.5" /> {g.character.name} is 18 or older and I have read the <A to="/terms" go={p.go} className="underline">terms</A>.</label>
          <button disabled={!adult} onClick={() => { const r = act((s) => register(s, p.domain, p.session!)); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'good' : 'bad'); }} className="mt-4 w-full rounded-md py-2.5 text-[14px] font-bold text-black disabled:opacity-40" style={{ background: t.accent }}>Open wallet</button>
          <Note msg={msg} />
        </Card>
      </div>
    );
  }
  const brk = onBreak(g);
  if (brk) {
    return (
      <div className="mx-auto max-w-[460px] py-8 text-center">
        <Coffee size={36} className="mx-auto" style={{ color: t.accent }} />
        <div className="mt-3 text-[20px] font-bold">You are taking a break</div>
        <p className="mt-2 text-[13.5px]" style={{ color: t.muted }}>Games and deposits are closed until {fmtDate(brk)}. You can still withdraw your balance in the <A to={p.domain === 'tallwind.bet' ? '/wallet' : '/cashier'} go={p.go} className="underline">cashier</A>.</p>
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
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-lg border px-4 py-2.5 text-[13px]" style={{ background: t.card, borderColor: t.line }}>
      <span>Wallet <b className="text-[15px]">{usd(hold ?? a.wallet)}</b></span>
      {(a.bonus > 0 || a.wagerLeft > 0) && <span>Bonus <b>{usd(a.bonus)}</b> <span style={{ color: t.muted }}>· wager {usd(a.wagerLeft)} more</span></span>}
      <span style={{ color: t.muted }}>Staked today {usd(g.stats.stakedToday)} of {usd(l.stake)}</span>
      <span className="ml-auto" style={{ color: life < 0 ? '#fca5a5' : '#86efac' }}>All casinos, lifetime: <b>{usd(life, true)}</b></span>
    </div>
  );
}

export function StakeInput({ value, onChange, t, presets = [1, 5, 10, 25], disabled = false }: { value: string; onChange: (v: string) => void; t: Theme; presets?: number[]; disabled?: boolean }) {
  return (
    <div>
      <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: t.muted }}>Stake</div>
      <div className="mt-1 flex items-center gap-1.5">
        <div className="flex w-[110px] items-center rounded-md border px-2" style={{ borderColor: t.line }}>
          $<input disabled={disabled} value={value} onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, ''))} className="w-full bg-transparent px-1 py-1.5 text-[14px] outline-none" aria-label="Stake" />
        </div>
        {presets.map((v) => <button key={v} disabled={disabled} onClick={() => onChange(String(v))} className="rounded-md border px-2.5 py-1.5 text-[12.5px] font-semibold disabled:opacity-40" style={{ borderColor: t.line }}>${v}</button>)}
      </div>
    </div>
  );
}

export function RealityCheck({ t, go }: { t: Theme; go: (u: string) => void }) {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  if ((g.stats.roundsSinceCheck ?? 0) < REALITY_CHECK_ROUNDS) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-[420px] rounded-xl border p-6 shadow-2xl" style={{ background: t.card, borderColor: t.line, color: t.text }}>
        <div className="flex items-center gap-2 text-[18px] font-bold"><Timer size={20} style={{ color: t.accent }} /> Reality check</div>
        <p className="mt-2 text-[13.5px]">You have played {REALITY_CHECK_ROUNDS} rounds since the last check.</p>
        <ul className="mt-2 space-y-1 text-[13.5px]">
          <li>Result today: <b>{usd(g.stats.gamblingNetToday, true)}</b></li>
          <li>Result across all casinos, lifetime: <b>{usd(g.stats.gamblingNet, true)}</b></li>
          <li>Total ever staked: <b>{usd(g.stats.wagered)}</b></li>
        </ul>
        <p className="mt-2 text-[12.5px]" style={{ color: t.muted }}>Every game here returns less than you stake over time. Winnings never count toward milestones or your career.</p>
        <div className="mt-4 flex gap-2">
          <button onClick={() => act((s) => acknowledgeRealityCheck(s), { quiet: true })} className="flex-1 rounded-md py-2 text-[13.5px] font-bold text-black" style={{ background: t.accent }}>Keep playing</button>
          <button onClick={() => { act((s) => acknowledgeRealityCheck(s), { quiet: true }); go('/limits'); }} className="flex-1 rounded-md border py-2 text-[13.5px] font-semibold" style={{ borderColor: t.line }}>Take a break</button>
        </div>
      </div>
    </div>
  );
}

export function Cashier({ p, t, allowBonus }: { p: SiteProps; t: Theme; allowBonus: boolean }) {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  const [dep, setDep] = useState('20');
  const [wd, setWd] = useState('');
  const [bonus, setBonus] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const a = g.casino[p.domain];
  if (!a) return null;
  const bonusUsed = !!g.flags['bonus_' + p.domain];
  const run = (fn: () => { ok: boolean; message: string }) => { const r = fn(); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'coin' : 'bad'); };
  return (
    <div className="grid grid-cols-[1fr_1fr] gap-4">
      <Card t={t}>
        <div className="text-[16px] font-bold">Deposit</div>
        <div className="mt-1 text-[12.5px]" style={{ color: t.muted }}>From your main bank account ({usd(primary(g).balance)}). Minimum $5.</div>
        <div className="mt-3 flex gap-2">
          <div className="flex flex-1 items-center rounded-md border px-2" style={{ borderColor: t.line }}>$<input value={dep} onChange={(e) => setDep(e.target.value.replace(/[^0-9.]/g, ''))} className="w-full bg-transparent px-1 py-2 outline-none" aria-label="Deposit amount" /></div>
          <button onClick={() => run(() => act((s) => depositTo(s, p.domain, Number(dep), allowBonus && bonus)))} className="rounded-md px-4 text-[13.5px] font-bold text-black" style={{ background: t.accent }}>Deposit</button>
        </div>
        {allowBonus && !bonusUsed && (
          <label className="mt-3 flex items-start gap-2 text-[12.5px]">
            <input type="checkbox" checked={bonus} onChange={(e) => setBonus(e.target.checked)} className="mt-0.5" />
            <span>Add the welcome bonus: we match this deposit up to ${BONUS_MAX}. You must then wager {BONUS_WAGER_MULT}× the bonus before you can withdraw <i>anything</i>, including your own money. <A to="/terms" go={p.go} className="underline">Terms</A></span>
          </label>
        )}
      </Card>
      <Card t={t}>
        <div className="text-[16px] font-bold">Withdraw</div>
        <div className="mt-1 text-[12.5px]" style={{ color: t.muted }}>Back to your bank in 1 to 3 days. Available: {usd(a.wallet)}.</div>
        <div className="mt-3 flex gap-2">
          <div className="flex flex-1 items-center rounded-md border px-2" style={{ borderColor: t.line }}>$<input value={wd} onChange={(e) => setWd(e.target.value.replace(/[^0-9.]/g, ''))} placeholder={a.wallet.toFixed(2)} className="w-full bg-transparent px-1 py-2 outline-none" aria-label="Withdraw amount" /></div>
          <button onClick={() => run(() => act((s) => withdrawFrom(s, p.domain, Number(wd || a.wallet))))} className="rounded-md border px-4 text-[13.5px] font-bold" style={{ borderColor: t.accent, color: t.accent }}>Withdraw</button>
        </div>
        {a.wagerLeft > 0 && (
          <div className="mt-3 rounded-md border px-3 py-2 text-[12.5px]" style={{ borderColor: t.line }}>
            Bonus active: {usd(a.wagerLeft)} still to wager.{' '}
            {g.flags['readTerms_' + p.domain] ? <button onClick={() => run(() => act((s) => cancelBonus(s, p.domain)))} className="font-bold underline" style={{ color: t.accent }}>Cancel the bonus (terms §14.3)</button> : <span style={{ color: t.muted }}>The terms explain your options.</span>}
          </div>
        )}
        {a.pending.length > 0 && <div className="mt-3 text-[12.5px]">{a.pending.map((x, i) => <div key={i}>{usd(x.amount)} arriving {fmtDate(x.day)}</div>)}</div>}
      </Card>
      <div className="col-span-2"><Note msg={msg} /></div>
      <Card t={t} className="col-span-2">
        <div className="flex items-baseline justify-between">
          <div className="text-[16px] font-bold">History</div>
          <div className="text-[12.5px]" style={{ color: t.muted }}>Deposited {usd(a.deposited)} · withdrawn {usd(a.withdrawn)} · your result here: <b style={{ color: siteNet(a) < 0 ? '#fca5a5' : '#86efac' }}>{usd(siteNet(a), true)}</b></div>
        </div>
        {a.history.length === 0 ? <div className="mt-2 text-[13px]" style={{ color: t.muted }}>No rounds played yet.</div> : (
          <table className="mt-2 w-full text-[12.5px]">
            <thead><tr className="text-left" style={{ color: t.muted }}><th className="py-1">Day</th><th>Game</th><th className="text-right">Stake</th><th className="text-right">Paid</th><th className="text-right">Result</th></tr></thead>
            <tbody>
              {a.history.slice(-25).reverse().map((h, i) => (
                <tr key={i} className="border-t" style={{ borderColor: t.line }}>
                  <td className="py-1">{fmtDate(h.day)}</td><td>{h.game}</td><td className="text-right">{usd(h.stake)}</td><td className="text-right">{usd(h.payout)}</td>
                  <td className="text-right font-semibold" style={{ color: h.payout - h.stake < 0 ? '#fca5a5' : '#86efac' }}>{usd(h.payout - h.stake, true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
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
    <div className="space-y-4">
      <Card t={t}>
        <div className="flex items-center gap-2 text-[16px] font-bold"><ShieldCheck size={18} style={{ color: t.accent }} /> Your limits today</div>
        <p className="mt-1 text-[13px]" style={{ color: t.muted }}>Every licensed casino in Port Halden shares these limits. They grow with your career stage and reset when you sleep.</p>
        <div className="mt-3 grid grid-cols-3 gap-3 text-[13px]">
          <div><div style={{ color: t.muted }}>Staked today</div><div className="text-[18px] font-bold">{usd(g.stats.stakedToday)} <span className="text-[13px] font-normal" style={{ color: t.muted }}>of {usd(l.stake)}</span></div></div>
          <div><div style={{ color: t.muted }}>Result today</div><div className="text-[18px] font-bold">{usd(g.stats.gamblingNetToday, true)} <span className="text-[13px] font-normal" style={{ color: t.muted }}>stop at +{usd(l.win)}</span></div></div>
          <div><div style={{ color: t.muted }}>Lifetime, all casinos</div><div className="text-[18px] font-bold" style={{ color: g.stats.gamblingNet < 0 ? '#fca5a5' : '#86efac' }}>{usd(g.stats.gamblingNet, true)}</div></div>
        </div>
        <table className="mt-4 w-full text-[12.5px]">
          <thead><tr className="text-left" style={{ color: t.muted }}><th className="py-1">Career stage</th><th className="text-right">Daily stake limit</th><th className="text-right">Daily win stop</th></tr></thead>
          <tbody>{Object.entries(GAMBLING_LIMITS).map(([st, v]) => <tr key={st} className="border-t" style={{ borderColor: t.line }}><td className="py-1">{st} · {STAGES[Number(st) - 1]?.name ?? ''}</td><td className="text-right">{usd(v.stake)}</td><td className="text-right">{usd(v.win)}</td></tr>)}</tbody>
        </table>
      </Card>
      <Card t={t}>
        <div className="flex items-center gap-2 text-[16px] font-bold"><Coffee size={18} style={{ color: t.accent }} /> Take a break</div>
        <p className="mt-1 text-[13px]" style={{ color: t.muted }}>Closes every casino to you for a while: no stakes, no deposits. Withdrawals still work. A break cannot be shortened.</p>
        {brk ? <div className="mt-3 text-[13.5px] font-semibold">On a break until {fmtDate(brk)}.</div> : (
          <div className="mt-3 flex gap-2">{BREAK_DAYS.map((d) => <button key={d} onClick={() => { const r = act((s) => takeBreak(s, d)); setMsg({ ok: r.ok, text: r.message }); }} className="rounded-md border px-4 py-2 text-[13px] font-semibold" style={{ borderColor: t.line }}>{d} day{d > 1 ? 's' : ''}</button>)}</div>
        )}
        <Note msg={msg} />
      </Card>
      <Card t={t}>
        <div className="flex items-center gap-2 text-[16px] font-bold"><AlertTriangle size={18} style={{ color: t.accent }} /> Good to know</div>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px]">
          <li>Play money only. Nothing here can be bought with real money, won as a real prize or cashed out of the game.</li>
          <li>Every game returns between 92% and 97% of what is staked over time. In the long run the house wins.</li>
          <li>Gambling winnings never count toward money milestones, season goals, promotions or founding a company.</li>
          <li>You can hide every casino, ad and promo mail with one switch in Control Panel → Privacy & Gambling.</li>
        </ul>
      </Card>
    </div>
  );
}
