// Banking widgets shared by the three bank sites. Each site supplies its own shell, colours and wording.
import { useMemo, useState, type ReactNode } from 'react';
import { useGame } from '../../store/game';
import type { BankId, GameState, TxCategory } from '../../engine/types';
import { BANKS } from '../../config/economy';
import { transfer, openAccount, takeLoan, loanOffer, repayLoan, openCard, cardOffer, payCard, setPrimary, closeAccount, addSavingsGoal, removeSavingsGoal } from '../../engine/bank';
import { disputeFraud } from '../../engine/challenges';
import { changePassword, reportPhish } from '../../engine/accounts';
import { fmtDate } from '../../engine/calendar';
import { usd } from '../kit';

export interface BankTheme {
  primary: string;
  soft: string;
  radius: number;
  font?: string;
}

export function Panel({ t, title, children, right }: { t: BankTheme; title?: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="mb-5 border border-black/10 bg-white p-5" style={{ borderRadius: t.radius }}>
      {title && <div className="mb-3 flex items-center justify-between"><h3 className="text-[15px] font-bold">{title}</h3>{right}</div>}
      {children}
    </section>
  );
}

export function Btn({ t, children, onClick, kind = 'primary', disabled, small }: { t: BankTheme; children: ReactNode; onClick?: () => void; kind?: 'primary' | 'ghost' | 'danger'; disabled?: boolean; small?: boolean }) {
  const style = kind === 'primary' ? { background: t.primary, color: '#fff' } : kind === 'danger' ? { background: '#fff', color: '#b42318', border: '1px solid #f3c2bd' } : { background: '#fff', color: t.primary, border: `1px solid ${t.primary}55` };
  return (
    <button disabled={disabled} onClick={onClick} className={`${small ? 'px-3 py-1 text-[12px]' : 'px-4 py-2 text-[13px]'} font-semibold disabled:opacity-40`} style={{ ...style, borderRadius: Math.min(t.radius, 999) }}>
      {children}
    </button>
  );
}

export function Result({ r }: { r: { ok: boolean; message: string } | null }) {
  if (!r) return null;
  return <div className={`mt-3 rounded-md px-3 py-2 text-[12.5px] ${r.ok ? 'bg-[#e8f6ee] text-[#17663a]' : 'bg-[#fdecea] text-[#a12a2a]'}`}>{r.message}</div>;
}

export const field = 'rounded-md border border-black/15 bg-white px-3 py-2 text-[13px] text-[#111] outline-none focus:border-black/40';

export function creditLabel(score: number) {
  return score >= 760 ? 'Excellent' : score >= 700 ? 'Good' : score >= 640 ? 'Fair' : score >= 580 ? 'Poor' : 'Very poor';
}

const bankAccounts = (g: GameState, bank: BankId) => g.accounts.filter((a) => a.bank === bank);

export function AccountsList({ t, bank, onOpen }: { t: BankTheme; bank: BankId; onOpen?: (id: string) => void }) {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  const [r, setR] = useState<{ ok: boolean; message: string } | null>(null);
  const accs = bankAccounts(g, bank);
  const cfg = BANKS[bank];
  return (
    <div>
      {accs.map((a) => (
        <div key={a.id} className="flex items-center justify-between border-b border-black/5 py-3 last:border-0">
          <button className="text-left" onClick={() => onOpen?.(a.id)}>
            <div className="text-[14px] font-semibold">{a.name}{g.primaryAccount === a.id && <span className="ml-2 rounded px-1.5 py-0.5 text-[10.5px] font-semibold" style={{ background: t.soft, color: t.primary }}>Salary & bills</span>}</div>
            <div className="text-[12px] opacity-60">{a.type === 'checking' ? 'Checking' : `Savings · ${(cfg.savingsApy * 100).toFixed(1)}% APY`} · ••{a.number.slice(-4)}</div>
          </button>
          <div className="text-right">
            <div className={`text-[17px] font-bold tabular-nums ${a.balance < 0 ? 'text-[#b42318]' : ''}`}>{usd(a.balance)}</div>
            <div className="flex justify-end gap-2 text-[11.5px]">
              {a.type === 'checking' && g.primaryAccount !== a.id && <button className="underline opacity-70" onClick={() => setR(act((s) => setPrimary(s, a.id)))}>Use for salary</button>}
              {g.accounts.length > 1 && <button className="underline opacity-50" onClick={() => setR(act((s) => closeAccount(s, a.id)))}>Close</button>}
            </div>
          </div>
        </div>
      ))}
      {!accs.length && <div className="py-2 text-[13px] opacity-60">You have no accounts here yet.</div>}
      <div className="mt-3 flex flex-wrap gap-2">
        {!accs.some((a) => a.type === 'checking') && <Btn t={t} small onClick={() => setR(act((s) => openAccount(s, bank, 'checking')))}>Open checking</Btn>}
        {!accs.some((a) => a.type === 'savings') && <Btn t={t} small kind="ghost" onClick={() => setR(act((s) => openAccount(s, bank, 'savings')))}>Open savings ({(cfg.savingsApy * 100).toFixed(1)}%)</Btn>}
      </div>
      <Result r={r} />
    </div>
  );
}

export function Statements({ t, bank, accountId }: { t: BankTheme; bank: BankId; accountId?: string }) {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  const [acc, setAcc] = useState(accountId ?? 'all');
  const [cat, setCat] = useState<'all' | TxCategory>('all');
  const [q, setQ] = useState('');
  const [r, setR] = useState<{ ok: boolean; message: string } | null>(null);
  const ids = bankAccounts(g, bank).map((a) => a.id);
  const tx = useMemo(() => g.transactions.filter((x) => ids.includes(x.accountId) && (acc === 'all' || x.accountId === acc) && (cat === 'all' || x.category === cat) && (!q || x.desc.toLowerCase().includes(q.toLowerCase()))).slice().reverse(), [g.transactions, acc, cat, q, ids.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const cats = Array.from(new Set(g.transactions.filter((x) => ids.includes(x.accountId)).map((x) => x.category)));
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        <select className={field} value={acc} onChange={(e) => setAcc(e.target.value)}>
          <option value="all">All accounts</option>
          {bankAccounts(g, bank).map((a) => <option key={a.id} value={a.id}>{a.name} ••{a.number.slice(-4)}</option>)}
        </select>
        <select className={field} value={cat} onChange={(e) => setCat(e.target.value as TxCategory)}>
          <option value="all">All categories</option>
          {cats.map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}
        </select>
        <input className={field + ' flex-1'} placeholder="Search transactions" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <table className="w-full text-[13px]">
        <thead><tr className="border-b border-black/10 text-left text-[11.5px] uppercase tracking-wide opacity-60"><th className="py-2">Date</th><th>Description</th><th>Category</th><th className="text-right">Amount</th><th className="text-right">Balance</th></tr></thead>
        <tbody>
          {tx.slice(0, 120).map((x) => (
            <tr key={x.id} className="border-b border-black/5">
              <td className="py-2 pr-3 whitespace-nowrap opacity-70">{fmtDate(x.day).replace(/^\w+ /, '')}</td>
              <td className="pr-3">
                {x.desc}
                {g.flags.fraudCharge && x.desc.includes('NEXUSGAMES') && <button className="ml-2 rounded px-1.5 py-0.5 text-[11px] font-semibold text-white" style={{ background: '#b42318' }} onClick={() => setR(act((s) => disputeFraud(s)))}>Dispute</button>}
              </td>
              <td className="pr-3 capitalize opacity-70">{x.category}</td>
              <td className={`text-right tabular-nums ${x.amount < 0 ? '' : 'text-[#17663a]'}`}>{usd(x.amount, true)}</td>
              <td className="text-right tabular-nums opacity-70">{usd(x.balance)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!tx.length && <div className="py-8 text-center text-[13px] opacity-60">No transactions match.</div>}
      <Result r={r} />
    </div>
  );
}

export function TransferForm({ t, bank }: { t: BankTheme; bank: BankId }) {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  const mine = bankAccounts(g, bank);
  const [from, setFrom] = useState(mine[0]?.id ?? '');
  const [to, setTo] = useState(g.accounts.find((a) => a.id !== mine[0]?.id)?.id ?? '');
  const [amt, setAmt] = useState('');
  const [r, setR] = useState<{ ok: boolean; message: string } | null>(null);
  const target = g.accounts.find((a) => a.id === to);
  const fee = target && target.bank !== bank ? BANKS[bank].transferFee : 0;
  if (!mine.length) return <div className="text-[13px] opacity-60">Open an account first.</div>;
  if (g.accounts.length < 2) return <div className="text-[13px] opacity-70">You need a second account to transfer between. Open a savings account here, or an account at another bank.</div>;
  return (
    <div className="max-w-[460px]">
      <label className="mb-1 block text-[12px] font-semibold opacity-70">From</label>
      <select className={field + ' mb-3 w-full'} value={from} onChange={(e) => setFrom(e.target.value)}>{mine.map((a) => <option key={a.id} value={a.id}>{a.name} ••{a.number.slice(-4)} — {usd(a.balance)}</option>)}</select>
      <label className="mb-1 block text-[12px] font-semibold opacity-70">To</label>
      <select className={field + ' mb-3 w-full'} value={to} onChange={(e) => setTo(e.target.value)}>{g.accounts.filter((a) => a.id !== from).map((a) => <option key={a.id} value={a.id}>{BANKS[a.bank].name}: {a.name} ••{a.number.slice(-4)}</option>)}</select>
      <label className="mb-1 block text-[12px] font-semibold opacity-70">Amount</label>
      <div className="mb-2 flex items-center gap-2"><span className="text-[15px] font-semibold">$</span><input className={field + ' flex-1'} inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^\d.]/g, ''))} placeholder="0.00" /></div>
      <div className="mb-3 text-[12px] opacity-60">{fee ? `Transfers to other banks cost $${fee.toFixed(2)}.` : 'Free between your accounts here.'} Arrives instantly.</div>
      <Btn t={t} onClick={() => { const v = act((s) => transfer(s, from, to, Number(amt))); setR(v); if (v.ok) setAmt(''); }}>Send transfer</Btn>
      <Result r={r} />
    </div>
  );
}

export function GoalsPanel({ t, bank, note }: { t: BankTheme; bank: BankId; note?: string }) {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  const mine = bankAccounts(g, bank);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [acc, setAcc] = useState(mine.find((a) => a.type === 'savings')?.id ?? mine[0]?.id ?? '');
  const [r, setR] = useState<{ ok: boolean; message: string } | null>(null);
  const goals = g.savingsGoals.filter((x) => mine.some((a) => a.id === x.accountId));
  return (
    <div>
      {goals.map((x) => {
        const a = g.accounts.find((y) => y.id === x.accountId);
        const pct = Math.max(0, Math.min(1, (a?.balance ?? 0) / x.target));
        return (
          <div key={x.id} className="mb-3">
            <div className="flex justify-between text-[13px]"><b>{x.name}</b><span className="tabular-nums">{usd(a?.balance ?? 0)} of {usd(x.target)}</span></div>
            <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-black/[0.07]"><div className="h-full rounded-full" style={{ width: `${pct * 100}%`, background: t.primary }} /></div>
            <div className="mt-0.5 flex justify-between text-[11px] opacity-60"><span>{a?.name} · since {x.created ? fmtDate(x.created) : 'earlier'}</span><button className="underline" onClick={() => act((s) => removeSavingsGoal(s, x.id))}>Remove</button></div>
          </div>
        );
      })}
      {!goals.length && <div className="mb-3 text-[13px] opacity-60">No goals yet. A goal shows progress towards a target on one of your accounts.</div>}
      <div className="flex flex-wrap items-end gap-2">
        <input className={field} placeholder="Goal name (e.g. Emergency fund)" value={name} onChange={(e) => setName(e.target.value)} />
        <input className={field + ' w-28'} placeholder="Target $" value={target} onChange={(e) => setTarget(e.target.value.replace(/[^\d.]/g, ''))} />
        <select className={field} value={acc} onChange={(e) => setAcc(e.target.value)}>{mine.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        <Btn t={t} small onClick={() => { const v = act((s) => addSavingsGoal(s, name, Number(target), acc)); setR(v); if (v.ok) { setName(''); setTarget(''); } }}>Add goal</Btn>
      </div>
      {note && <div className="mt-2 text-[11.5px] opacity-60">{note}</div>}
      <Result r={r} />
    </div>
  );
}

export function LoansPanel({ t, bank }: { t: BankTheme; bank: BankId }) {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  const offer = loanOffer(g, bank, 'personal');
  const [amount, setAmount] = useState(String(Math.min(1000, Math.max(100, offer.max))));
  const [weeks, setWeeks] = useState(52);
  const [r, setR] = useState<{ ok: boolean; message: string } | null>(null);
  const [extra, setExtra] = useState<Record<string, string>>({});
  const loans = g.loans.filter((l) => l.bank === bank);
  const a = Number(amount) || 0;
  const rate = offer.apr / 52;
  const pay = a > 0 ? (a * rate) / (1 - Math.pow(1 + rate, -weeks)) : 0;
  return (
    <div>
      {loans.map((l) => (
        <div key={l.id} className="mb-3 border-b border-black/5 pb-3">
          <div className="flex justify-between text-[13.5px]"><b className="capitalize">{l.kind} loan</b><span className="tabular-nums font-semibold">{usd(l.balance)} left</span></div>
          <div className="text-[12px] opacity-60">{(l.apr * 100).toFixed(1)}% APR · {usd(l.weeklyPayment)} per week{l.missed ? ` · ${l.missed} missed payment(s)` : ''}</div>
          <div className="mt-2 flex gap-2">
            <input className={field + ' w-28'} placeholder="Extra $" value={extra[l.id] ?? ''} onChange={(e) => setExtra({ ...extra, [l.id]: e.target.value.replace(/[^\d.]/g, '') })} />
            <Btn t={t} small kind="ghost" onClick={() => setR(act((s) => repayLoan(s, l.id, Number(extra[l.id] || 0))))}>Pay extra</Btn>
          </div>
        </div>
      ))}
      <div className="rounded-md p-4" style={{ background: t.soft }}>
        <div className="mb-2 text-[14px] font-bold">Personal loan</div>
        {offer.eligible ? (
          <>
            <div className="mb-3 text-[12.5px] opacity-75">Your rate: <b>{(offer.apr * 100).toFixed(1)}% APR</b>, up to <b>{usd(offer.max)}</b> based on your income and credit score ({g.creditScore}).</div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13px]">$</span><input className={field + ' w-28'} value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ''))} />
              <select className={field} value={weeks} onChange={(e) => setWeeks(Number(e.target.value))}>{[26, 52, 104, 156].map((w) => <option key={w} value={w}>{w / 52 < 1 ? '6 months' : `${w / 52} year${w > 52 ? 's' : ''}`}</option>)}</select>
              <span className="text-[13px]">≈ <b>{usd(pay)}</b>/week · total interest {usd(Math.max(0, pay * weeks - a))}</span>
            </div>
            <div className="mt-3"><Btn t={t} onClick={() => setR(act((s) => takeLoan(s, bank, a, weeks)))}>Apply now</Btn></div>
          </>
        ) : (
          <div className="text-[12.5px] opacity-75">Loans need a regular income and a credit score of at least {BANKS[bank].minCredit}. Yours is {g.creditScore}.</div>
        )}
      </div>
      <Result r={r} />
    </div>
  );
}

export function CardsPanel({ t, bank }: { t: BankTheme; bank: BankId }) {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  const [pay, setPay] = useState('');
  const [r, setR] = useState<{ ok: boolean; message: string } | null>(null);
  const card = g.cards.find((c) => c.bank === bank);
  const offer = cardOffer(g, bank);
  if (card) {
    return (
      <div>
        <div className="mb-4 flex h-[150px] w-[260px] flex-col justify-between p-4 text-white shadow-lg" style={{ background: `linear-gradient(135deg, ${t.primary}, #111)`, borderRadius: 14 }}>
          <div className="text-[13px] font-bold tracking-wide">{BANKS[bank].name}</div>
          <div className="font-mono text-[15px] tracking-[0.2em]">•••• •••• •••• {card.id.slice(-4).toUpperCase()}</div>
          <div className="flex justify-between text-[11px] opacity-80"><span>{g.character.name.toUpperCase()}</span><span>CREDIT</span></div>
        </div>
        <div className="mb-1 text-[13.5px]">Balance <b>{usd(card.balance)}</b> of {usd(card.limit)} limit · {(card.apr * 100).toFixed(0)}% APR</div>
        <div className="mb-3 text-[12px] opacity-60">A minimum payment of 3% is taken every week. Interest is charged weekly on the balance. Keep usage below 30% for a better credit score.</div>
        <div className="flex gap-2"><input className={field + ' w-28'} placeholder="$" value={pay} onChange={(e) => setPay(e.target.value.replace(/[^\d.]/g, ''))} /><Btn t={t} small onClick={() => setR(act((s) => payCard(s, card.id, Number(pay))))}>Pay card</Btn><Btn t={t} small kind="ghost" onClick={() => setR(act((s) => payCard(s, card.id, card.balance)))}>Pay in full</Btn></div>
        <Result r={r} />
      </div>
    );
  }
  return (
    <div>
      <div className="mb-3 text-[13px] opacity-75">{offer.eligible ? `You're pre-approved for a ${usd(offer.limit)} limit at ${(offer.apr * 100).toFixed(0)}% APR.` : `Cards need an income and a credit score near ${BANKS[bank].minCredit}.`}</div>
      <Btn t={t} disabled={!offer.eligible} onClick={() => setR(act((s) => openCard(s, bank)))}>Apply for a card</Btn>
      <Result r={r} />
    </div>
  );
}

export function SecurityPanel({ t, domain }: { t: BankTheme; domain: string }) {
  const act = useGame((s) => s.act);
  const acc = useGame((s) => s.game!.siteAccounts[domain]);
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [r, setR] = useState<{ ok: boolean; message: string } | null>(null);
  return (
    <div className="max-w-[380px]">
      <div className="mb-3 text-[13px]">Signed in as <b>{acc?.username}</b>. Member since {acc ? fmtDate(acc.created) : '—'}.</div>
      <input className={field + ' mb-2 w-full'} type="password" placeholder="Current password" value={cur} onChange={(e) => setCur(e.target.value)} />
      <input className={field + ' mb-3 w-full'} type="password" placeholder="New password (8+ characters, a number)" value={next} onChange={(e) => setNext(e.target.value)} />
      <Btn t={t} onClick={() => { const v = act((s) => changePassword(s, domain, cur, next), { quiet: true }); setR(v); if (v.ok) { setCur(''); setNext(''); } }}>Change password</Btn>
      <Result r={r} />
    </div>
  );
}

export function FraudReport({ t, domain }: { t: BankTheme; domain: string }) {
  const act = useGame((s) => s.act);
  const open = useGame((s) => s.game!.flags.phishedDomain === domain);
  const [r, setR] = useState<{ ok: boolean; message: string } | null>(null);
  return (
    <div>
      <div className="mb-3 text-[13px] opacity-80">{open ? 'We see an open fraud case on your account. Secure your account by changing your password, then file the report.' : 'If money left your account without your permission, change your password and report it here.'}</div>
      <Btn t={t} kind={open ? 'primary' : 'ghost'} onClick={() => setR(act((s) => reportPhish(s, domain)))}>Report fraud</Btn>
      <Result r={r} />
    </div>
  );
}

/** Spending by category over the last 4 weeks, plus lifetime gambling result (required on every bank). */
export function Insights({ t, bank }: { t: BankTheme; bank: BankId }) {
  const g = useGame((s) => s.game!);
  const ids = bankAccounts(g, bank).map((a) => a.id);
  const since = g.time.day - 28;
  const by: Record<string, number> = {};
  let income = 0;
  for (const x of g.transactions) {
    if (!ids.includes(x.accountId) || x.day < since || x.category === 'transfer') continue;
    if (x.amount < 0) by[x.category] = (by[x.category] ?? 0) - x.amount;
    else income += x.amount;
  }
  const rows = Object.entries(by).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <div>
      <div className="mb-3 flex gap-6 text-[13px]"><div>In: <b className="text-[#17663a]">{usd(income)}</b></div><div>Out: <b>{usd(rows.reduce((s, r) => s + r[1], 0))}</b></div><div className="opacity-60">last 28 days</div></div>
      {rows.map(([c, v]) => (
        <div key={c} className="mb-1.5 flex items-center gap-2 text-[12.5px]">
          <span className="w-24 capitalize opacity-70">{c}</span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-black/[0.06]"><div className="h-full rounded-full" style={{ width: `${(v / max) * 100}%`, background: t.primary }} /></div>
          <span className="w-20 text-right tabular-nums">{usd(v)}</span>
        </div>
      ))}
      {!rows.length && <div className="text-[12.5px] opacity-60">No spending in the last 28 days.</div>}
      <div className="mt-3 border-t border-black/10 pt-2 text-[12.5px]">Lifetime gambling result: <b className={g.stats.gamblingNet < 0 ? 'text-[#b42318]' : ''}>{usd(g.stats.gamblingNet, true)}</b> <span className="opacity-60">(all casino deposits minus withdrawals)</span></div>
    </div>
  );
}
