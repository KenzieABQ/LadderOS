import { Leaf, Home, ListOrdered, ArrowLeftRight, Target, Gauge, Shield, LogOut, Sparkles } from '../iconsets/pi';
import { useGame } from '../../store/game';
import type { SiteProps } from '../types';
import { A, AuthBox, NotFound, usd } from '../kit';
import { BANKS } from '../../config/economy';
import { Logos } from '../logos';
import { photo } from '../../assets/photos';
import { AccountsList, Statements, TransferForm, GoalsPanel, LoansPanel, CardsPanel, SecurityPanel, FraudReport, Insights, Panel, creditLabel, type BankTheme } from './widgets';
import { ReadMarker } from './Harborline';

const T: BankTheme = { primary: '#1f9d6b', soft: '#e6f6ef', radius: 16 };
const B = BANKS.fernleaf;

export function FernleafSite(p: SiteProps) {
  const { path, go, session } = p;
  if (path.startsWith('/app')) {
    if (!session) return <Auth p={p} mode="signin" />;
    return <App p={p} />;
  }
  return (
    <div className="min-h-full bg-[#fbfdfb] text-[#0e2a1f]">
      <header className="mx-auto flex max-w-[1040px] items-center gap-6 px-6 py-5">
        <A to="/" go={go} className="flex items-center"><Logos.fernleaf /></A>
        <nav className="flex gap-5 text-[14px] text-[#0e2a1f]/70">
          <A to="/features" go={go} className="hover:text-[#0e2a1f]">Features</A>
          <A to="/pricing" go={go} className="hover:text-[#0e2a1f]">Pricing</A>
          <A to="/help" go={go} className="hover:text-[#0e2a1f]">Help</A>
        </nav>
        <div className="ml-auto flex gap-2">
          {session ? <button className="rounded-full bg-[#0e2a1f] px-4 py-2 text-[13px] font-semibold text-white" onClick={() => go('/app')}>Open app</button> : (
            <>
              <button className="rounded-full px-4 py-2 text-[13px] font-semibold" onClick={() => go('/login')}>Log in</button>
              <button className="rounded-full bg-[#1f9d6b] px-4 py-2 text-[13px] font-semibold text-white" onClick={() => go('/signup')}>Get Fernleaf</button>
            </>
          )}
        </div>
      </header>
      {path === '/' ? <Landing go={go} /> : path === '/features' ? <Features /> : path === '/pricing' ? <Pricing go={go} /> : path === '/legal' ? <Legal /> : path === '/help' ? <Help p={p} /> : path === '/login' ? <Auth p={p} mode="signin" /> : path === '/signup' ? <Auth p={p} mode="signup" /> : <NotFound go={go} home="/" brand="Fernleaf" color={T.primary} />}
      <footer className="mx-auto mt-12 flex max-w-[1040px] gap-6 border-t border-black/5 px-6 py-6 text-[12px] text-black/50">
        <span>© Fernleaf Money Ltd. Fictional.</span>
        <A to="/legal" go={go} className="underline">Legal</A>
        <A to="/pricing" go={go} className="underline">Pricing</A>
      </footer>
    </div>
  );
}

function Landing({ go }: { go: (u: string) => void }) {
  return (
    <section className="mx-auto max-w-[1040px] px-6 pt-10">
      <div className="grid grid-cols-2 items-center gap-10">
        <div>
          <div className="mb-3 inline-block rounded-full bg-[#e6f6ef] px-3 py-1 text-[12px] font-semibold text-[#1f9d6b]">Zero fees. Seriously.</div>
          <h1 className="display text-[50px] font-extrabold leading-[1.02] tracking-[-0.03em]">Money that grows<br />while you sleep.</h1>
          <p className="mt-4 max-w-[420px] text-[15.5px] text-black/60">{(B.savingsApy * 100).toFixed(1)}% on savings, instant budgets and no monthly fee. Open in two minutes, no branch visit.</p>
          <button className="mt-6 rounded-full bg-[#1f9d6b] px-6 py-3 text-[14px] font-semibold text-white" onClick={() => go('/signup')}>Open an account</button>
          <div className="mt-2 text-[11.5px] text-black/40">Interest conditions apply. See <A to="/legal" go={go} className="underline">legal</A>.</div>
        </div>
        <div className="relative grid h-[420px] place-items-center overflow-hidden rounded-[32px]" style={{ background: `url(${photo('b_fern')}) center/cover` }}>
        <div className="relative mx-auto h-[360px] w-[220px] rounded-[34px] border-[6px] border-[#0e2a1f] bg-gradient-to-b from-[#1f9d6b] to-[#0e2a1f] p-4 text-white shadow-2xl">
          <div className="text-[11px] opacity-70">Total balance</div>
          <div className="text-[26px] font-bold">$2,418.20</div>
          <div className="mt-4 space-y-2">{['Rent pot', 'Holiday', 'Emergency'].map((x, i) => <div key={x} className="rounded-xl bg-white/15 p-2 text-[11px]">{x}<div className="mt-1 h-1.5 rounded-full bg-white/20"><div className="h-full rounded-full bg-white" style={{ width: `${[80, 35, 55][i]}%` }} /></div></div>)}</div>
        </div>
        </div>
      </div>
    </section>
  );
}

function Features() {
  const f = [
    ['Pots', 'Split savings into goals and watch them fill.'],
    ['Instant insights', 'See where every dollar went in the last four weeks.'],
    ['Free transfers', 'Move money to any bank at no cost.'],
    ['Credit, when you’re ready', `Loans from ${(B.loanAprBase * 100).toFixed(0)}% APR for scores above ${B.minCredit}.`],
  ];
  return <section className="mx-auto grid max-w-[1040px] grid-cols-2 gap-5 px-6 py-10">{f.map(([t, d]) => <div key={t} className="rounded-2xl bg-[#e6f6ef] p-6"><Sparkles className="text-[#1f9d6b]" /><div className="mt-2 text-[18px] font-bold">{t}</div><div className="text-[14px] text-black/60">{d}</div></div>)}</section>;
}

function Pricing({ go }: { go: (u: string) => void }) {
  return (
    <section className="mx-auto max-w-[640px] px-6 py-10">
      <h1 className="text-[32px] font-extrabold">Pricing</h1>
      <div className="mt-4 rounded-2xl border border-black/10 p-6">
        {[['Monthly fee', '$0'], ['Transfers', '$0'], ['Overdraft fee', '$0 (overdraft interest still applies)'], ['Savings', `${(B.savingsApy * 100).toFixed(1)}% APY*`], ['Card APR', `${(B.cardApr * 100).toFixed(0)}%`]].map(([a, b]) => <div key={a} className="flex justify-between border-b border-black/5 py-2.5 text-[14px] last:border-0"><span>{a}</span><b>{b}</b></div>)}
      </div>
      <div className="mt-2 text-[11.5px] text-black/45">*Conditions apply, see <A to="/legal" go={go} className="underline">clause 14</A>.</div>
    </section>
  );
}

function Legal() {
  const act = useGame((s) => s.act);
  return (
    <section className="mx-auto max-w-[720px] px-6 py-10 text-[13px] leading-relaxed text-black/70">
      <h1 className="mb-4 text-[26px] font-extrabold text-[#0e2a1f]">Legal</h1>
      {Array.from({ length: 13 }, (_, i) => <p key={i} className="mb-3"><b>Clause {i + 1}.</b> {['Fernleaf is a fictional electronic money service.', 'You must keep your login private.', 'We can close accounts with notice.', 'Pots are not separate accounts.', 'Interest is variable.', 'Statements are available in the app.', 'We may update these terms.', 'Card use is subject to limits.', 'Transfers are usually instant.', 'Disputes are handled within 15 days.', 'We do not charge overdraft fees.', 'Overdraft interest of 0.4% per week applies.', 'Complaints go to help@fernleaf.money.'][i]}</p>)}
      <p className="mb-3"><b>Clause 14.</b> {B.hidden.replace(/^Clause 14: /, '')}</p>
      <ReadMarker onSeen={() => act((s) => { s.flags.readTerms = true; }, { quiet: true })} />
    </section>
  );
}

function Help({ p }: { p: SiteProps }) {
  return (
    <section className="mx-auto max-w-[720px] px-6 py-10">
      <h1 className="mb-4 text-[30px] font-extrabold">How can we help?</h1>
      {[['Why did my interest drop?', 'Check clause 14 of our legal page.'], ['Can I get a loan?', `Yes, if your credit score is ${B.minCredit}+ and you have income.`], ['I was scammed', 'Change your password in the app (Security), then report fraud below.']].map(([q, a]) => <div key={q} className="mb-3 rounded-2xl bg-[#f1f7f3] p-4"><div className="font-bold">{q}</div><div className="text-[14px] text-black/60">{a}</div></div>)}
      <div className="mt-6"><Panel t={T} title="Report fraud">{p.session ? <FraudReport t={T} domain={p.domain} /> : <div className="text-[13px]"><A to="/login" go={p.go} className="font-semibold text-[#1f9d6b] underline">Log in</A> to report fraud.</div>}</Panel></div>
    </section>
  );
}

function Auth({ p, mode }: { p: SiteProps; mode: 'signin' | 'signup' }) {
  return (
    <section className="flex justify-center px-6 py-12">
      <div className="w-[400px] rounded-3xl bg-white p-8 shadow-[0_10px_40px_rgba(14,42,31,0.12)]">
        <AuthBox p={p} brand="Fernleaf" color={T.primary} initial={mode} onSignedIn={() => p.go('/app')} />
      </div>
    </section>
  );
}

function App({ p }: { p: SiteProps }) {
  const g = useGame((s) => s.game!);
  const sub = p.path.replace('/app', '') || '/';
  const items = [['/', 'Home', Home], ['/activity', 'Activity', ListOrdered], ['/move', 'Move money', ArrowLeftRight], ['/pots', 'Pots', Target], ['/credit', 'Credit', Gauge], ['/security', 'Security', Shield]] as const;
  const mine = g.accounts.filter((a) => a.bank === 'fernleaf');
  return (
    <div className="flex min-h-full bg-[#f1f7f3] text-[#0e2a1f]">
      <aside className="flex w-[210px] shrink-0 flex-col bg-[#0e2a1f] p-4 text-white">
        <div className="mb-6 flex items-center gap-1.5 text-[19px] font-extrabold text-[#5ee0a8]"><Leaf size={20} /> fernleaf</div>
        {items.map(([to, l, I]) => <A key={to} to={'/app' + (to === '/' ? '' : to)} go={p.go} className={`mb-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13.5px] ${sub === to ? 'bg-white/15 font-semibold' : 'text-white/70 hover:bg-white/10'}`}><I size={16} />{l}</A>)}
        <button className="mt-auto flex items-center gap-2 rounded-xl px-3 py-2 text-[13px] text-white/60 hover:bg-white/10" onClick={() => { p.setSession(null); p.go('/'); }}><LogOut size={15} /> Log out</button>
      </aside>
      <div className="min-w-0 flex-1 p-7">
        {sub === '/' && (
          <>
            <div className="mb-6 rounded-3xl bg-gradient-to-br from-[#1f9d6b] to-[#0e2a1f] p-6 text-white">
              <div className="text-[13px] opacity-70">Hey {g.character.name.split(' ')[0]} 👋 · Total balance</div>
              <div className="text-[38px] font-extrabold tabular-nums">{usd(mine.reduce((t, a) => t + a.balance, 0))}</div>
              <div className="text-[12.5px] opacity-70">Credit score {g.creditScore} · {creditLabel(g.creditScore)}</div>
            </div>
            <Panel t={T} title="Accounts"><AccountsList t={T} bank="fernleaf" onOpen={() => p.go('/app/activity')} /></Panel>
            <Panel t={T} title="Where your money went"><Insights t={T} bank="fernleaf" /></Panel>
          </>
        )}
        {sub === '/activity' && <Panel t={T} title="Activity"><Statements t={T} bank="fernleaf" /></Panel>}
        {sub === '/move' && <Panel t={T} title="Move money"><TransferForm t={T} bank="fernleaf" /></Panel>}
        {sub === '/pots' && <Panel t={T} title="Pots"><GoalsPanel t={T} bank="fernleaf" note="Keep pots above $100 to keep full interest (clause 14)." /></Panel>}
        {sub === '/credit' && (<><Panel t={T} title="Loans"><LoansPanel t={T} bank="fernleaf" /></Panel><Panel t={T} title="Fernleaf card"><CardsPanel t={T} bank="fernleaf" /></Panel></>)}
        {sub === '/security' && <Panel t={T} title="Security"><SecurityPanel t={T} domain={p.domain} /></Panel>}
        {!items.some(([to]) => to === sub) && <NotFound go={p.go} home="/app" brand="Fernleaf" color={T.primary} />}
      </div>
    </div>
  );
}
