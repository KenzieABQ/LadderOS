import { useState } from 'react';
import { Landmark, PieChart, TrendingUp, FileCheck2 } from 'lucide-react';
import { useGame } from '../../store/game';
import type { Win } from '../../store/os';
import type { GameState, TxCategory } from '../../engine/types';
import { incomeTax, marginalRate, pendingReturn, fileTaxes, educationCredit } from '../../engine/tax';
import { assetsBreakdown, netWorth } from '../../engine/progression';
import { fmtDate, money } from '../../engine/calendar';
import { TIME, CAPITAL_GAINS_RATE } from '../../config/economy';
import { Stat, Glyph } from '../../ui/common';
import { Donut, Bars, LineChart } from '../../ui/charts';
import { sfx } from '../../os/sound';

type Tab = 'tax' | 'spending' | 'worth';

const CAT_COLORS: Partial<Record<TxCategory, string>> = {
  rent: '#7c5cff', food: '#f0a33a', transport: '#3aa6ff', utilities: '#14b8a6', shopping: '#ff63a8', education: '#2fb873', fees: '#ef4f5f',
  interest: '#ef8f4f', loan: '#a855f7', investing: '#0ea5e9', gambling: '#b91c1c', health: '#22c55e', insurance: '#64748b', business: '#3d5afe', tax: '#8b5cf6', other: '#9aa3b5',
};

export function LedgerProApp({ win }: { win: Win }) {
  const g = useGame((s) => s.game)!;
  const [tab, setTab] = useState<Tab>((['tax', 'spending', 'worth'] as Tab[]).includes(win.arg as Tab) ? (win.arg as Tab) : 'tax');
  const items: [Tab, string, typeof Landmark][] = [['tax', 'Taxes', Landmark], ['spending', 'Spending', PieChart], ['worth', 'Net worth', TrendingUp]];
  return (
    <div className="flex h-full bg-base text-fg">
      <div className="flex w-[170px] shrink-0 flex-col gap-0.5 border-r border-line bg-surface/50 p-2">
        {items.map(([id, label, Icon]) => <button key={id} onClick={() => setTab(id)} className={`side-item ${tab === id ? 'active' : ''}`}><Glyph icon={Icon} /> <span className="flex-1 text-left">{label}</span></button>)}
      </div>
      <div className="min-w-0 flex-1 overflow-auto p-5">
        {tab === 'tax' && <Tax g={g} />}
        {tab === 'spending' && <Spending g={g} />}
        {tab === 'worth' && <Worth g={g} />}
      </div>
    </div>
  );
}

function Tax({ g }: { g: GameState }) {
  const act = useGame((s) => s.act);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const dayInYear = ((g.time.day - 1) % TIME.year) + 1;
  const projected = (g.taxYear.income / dayInYear) * TIME.year;
  const projWithheld = (g.taxYear.withheld / dayInYear) * TIME.year;
  const estTax = incomeTax(projected) + Math.max(0, g.taxYear.gains) * CAPITAL_GAINS_RATE;
  const estBalance = estTax - projWithheld;
  const ret = pendingReturn(g);
  const credit = ret ? educationCredit(g, ret.year) : 0;
  return (
    <div className="max-w-[760px]">
      <div className="text-[17px] font-semibold">Taxes</div>
      <div className="mb-3 text-[12.5px] text-muted">Estimates for this tax year so far, projected to the full year. The year closes every {TIME.year} days.</div>
      <div className="grid grid-cols-4 gap-3">
        <Stat label="Taxable income so far" value={money(g.taxYear.income)} sub={`Day ${dayInYear} of ${TIME.year}`} />
        <Stat label="Projected for the year" value={money(projected)} sub={`Top rate ${Math.round(marginalRate(projected) * 100)}%`} />
        <Stat label="Estimated tax" value={money(estTax)} sub={`Withheld so far ${money(g.taxYear.withheld)}`} />
        <Stat label={estBalance > 0 ? 'Likely to owe' : 'Likely refund'} value={money(Math.abs(estBalance))} tone={estBalance > 0 ? 'bad' : 'good'} sub="If income stays the same" />
      </div>
      <div className="card mt-4 p-4">
        <div className="flex items-center gap-2 text-[14px] font-semibold"><FileCheck2 size={16} /> File your return</div>
        {ret ? (
          <>
            <div className="mt-1 text-[12.5px] text-muted">Your return for year {ret.year} is open until {fmtDate(ret.deadline)}{ret.fined ? ' (already late: a fine was charged)' : ''}. LedgerPro fills it in for you and claims every credit you are owed.</div>
            <table className="mt-3 w-full max-w-[420px] text-[13px]"><tbody>
              <tr><td className="py-0.5 text-muted">Income</td><td className="text-right tnum">{money(ret.income)}</td></tr>
              <tr><td className="py-0.5 text-muted">Tax due</td><td className="text-right tnum">{money(ret.due)}</td></tr>
              <tr><td className="py-0.5 text-muted">Withheld by employers</td><td className="text-right tnum">{money(ret.withheld)}</td></tr>
              <tr><td className="py-0.5 text-muted">Education credit</td><td className="text-right tnum">{money(credit)}</td></tr>
              <tr className="border-t border-line font-semibold"><td className="py-1">{ret.balance - credit > 0 ? 'You pay' : 'Your refund'}</td><td className="text-right tnum">{money(Math.abs(ret.balance - credit))}</td></tr>
            </tbody></table>
            <button className="btn btn-primary mt-3" onClick={() => { const r = act((s) => fileTaxes(s, credit)); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'good' : 'bad'); }}>File with LedgerPro</button>
          </>
        ) : <div className="mt-1 text-[12.5px] text-muted">Nothing to file right now. When the tax year closes, the return opens here and on the Civic Portal at the same time.</div>}
        {msg && <div className={`mt-2 text-[12.5px] ${msg.ok ? 'text-success' : 'text-danger'}`}>{msg.text}</div>}
      </div>
      {g.taxYear.history.length > 0 && (
        <div className="card mt-4 p-4">
          <div className="mb-2 text-[13px] font-semibold">Past returns</div>
          <table className="w-full text-[12.5px]"><thead className="text-left text-[11px] uppercase text-muted"><tr><th>Year</th><th className="text-right">Income</th><th className="text-right">Tax</th><th className="text-right">Refund</th><th className="text-right">Filed</th></tr></thead>
            <tbody>{g.taxYear.history.map((h) => <tr key={h.year} className="border-t border-line"><td className="py-1">{h.year}</td><td className="text-right tnum">{money(h.income)}</td><td className="text-right tnum">{money(h.tax)}</td><td className="text-right tnum">{money(h.refund)}</td><td className="text-right">{fmtDate(h.filedDay)}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Spending({ g }: { g: GameState }) {
  const since = g.time.day - 28;
  const out = g.transactions.filter((t) => t.day > since && t.amount < 0 && t.category !== 'transfer');
  const byCat = new Map<TxCategory, number>();
  for (const t of out) byCat.set(t.category, (byCat.get(t.category) ?? 0) - t.amount);
  const cats = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
  const total = cats.reduce((t, [, v]) => t + v, 0);
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const end = g.time.day - (7 - i) * 7;
    const tx = g.transactions.filter((t) => t.day > end - 7 && t.day <= end && t.category !== 'transfer');
    return { label: `W-${7 - i}`, in: tx.filter((t) => t.amount > 0).reduce((a, t) => a + t.amount, 0), out: -tx.filter((t) => t.amount < 0).reduce((a, t) => a + t.amount, 0) };
  });
  return (
    <div className="max-w-[800px]">
      <div className="text-[17px] font-semibold">Spending</div>
      <div className="mb-3 text-[12.5px] text-muted">The last 28 days, across all your accounts. Transfers between your own accounts are left out.</div>
      <div className="grid grid-cols-[160px_1fr] gap-5">
        <Donut parts={cats.map(([c, v]) => ({ value: v, color: CAT_COLORS[c] ?? '#9aa3b5', label: c }))} size={150} />
        <table className="w-full text-[12.5px]"><tbody>
          {cats.length === 0 && <tr><td className="text-muted">No spending in the last 28 days.</td></tr>}
          {cats.map(([c, v]) => <tr key={c} className="border-t border-line"><td className="py-1"><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: CAT_COLORS[c] ?? '#9aa3b5' }} />{c[0].toUpperCase() + c.slice(1)}</td><td className="text-right tnum">{money(v)}</td><td className="w-14 text-right text-muted tnum">{Math.round((v / (total || 1)) * 100)}%</td></tr>)}
          {cats.length > 0 && <tr className="border-t border-line font-semibold"><td className="py-1">Total</td><td className="text-right tnum">{money(total)}</td><td /></tr>}
        </tbody></table>
      </div>
      <div className="card mt-5 p-4">
        <div className="mb-2 text-[13px] font-semibold">Money out per week (last 8 weeks)</div>
        <Bars items={weeks.map((w) => ({ label: w.label, value: w.out, color: w.out > w.in ? '#ef4f5f' : '#3aa6ff' }))} height={110} />
        <div className="mt-2 text-[11.5px] text-muted">Red weeks spent more than came in.</div>
      </div>
    </div>
  );
}

function Worth({ g }: { g: GameState }) {
  const b = assetsBreakdown(g);
  const rows: [string, number][] = [['Cash', b.cash], ['Investments', b.investments], ['Casino wallets', b.casino], ['Home', b.home], ['Vehicle', b.vehicle], ['Belongings', b.items], ['Businesses', b.business], ['Loans', -b.loans], ['Card balances', -b.cards]];
  const hist = g.netWorthHistory.slice(-60);
  return (
    <div className="max-w-[760px]">
      <div className="text-[17px] font-semibold">Net worth</div>
      <div className="mb-3 text-[12.5px] text-muted">Everything you own minus everything you owe.</div>
      <div className="grid grid-cols-[1fr_260px] gap-4">
        <div className="card p-4">
          {hist.length >= 2 ? <LineChart data={hist.map((h) => h.value)} labels={hist.map((h) => fmtDate(h.day))} height={170} format={(v) => money(v)} /> : <div className="py-10 text-center text-[12.5px] text-muted">The chart fills in day by day.</div>}
        </div>
        <table className="h-fit w-full text-[12.5px]"><tbody>
          {rows.filter(([, v]) => v !== 0).map(([k, v]) => <tr key={k} className="border-t border-line"><td className="py-1 text-muted">{k}</td><td className={`text-right tnum ${v < 0 ? 'text-danger' : ''}`}>{money(v)}</td></tr>)}
          <tr className="border-t border-line font-semibold"><td className="py-1">Net worth</td><td className="text-right tnum">{money(netWorth(g))}</td></tr>
        </tbody></table>
      </div>
    </div>
  );
}
