import { useEffect, useRef, useState } from 'react';
import { Anchor, ShieldCheck, PiggyBank, CreditCard, Landmark, HelpCircle, Phone, ChevronRight } from '../iconsets/fa';
import { useGame } from '../../store/game';
import type { SiteProps } from '../types';
import { A, AuthBox, NotFound, usd } from '../kit';
import { BANKS } from '../../config/economy';
import { Logos } from '../logos';
import { photo } from '../../assets/photos';
import { AccountsList, Statements, TransferForm, GoalsPanel, LoansPanel, CardsPanel, SecurityPanel, FraudReport, Insights, Panel, creditLabel, type BankTheme } from './widgets';

const T: BankTheme = { primary: '#1d4e89', soft: '#e8eef7', radius: 6 };
const B = BANKS.harborline;

/** Fires once when scrolled into view (used for "read the whole terms" secrets). */
export function ReadMarker({ onSeen }: { onSeen: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { onSeen(); io.disconnect(); } });
    io.observe(el);
    return () => io.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={ref} className="h-px" />;
}

export function HarborlineSite(p: SiteProps) {
  const { path, go, session } = p;
  const g = useGame((s) => s.game!);
  const nav = [
    ['/savings', 'Savings'],
    ['/loans', 'Loans'],
    ['/cards', 'Cards'],
    ['/rates', 'Rates & fees'],
    ['/help', 'Help'],
  ];
  const inAccount = path.startsWith('/account');
  return (
    <div className="min-h-full bg-[#f4f6f9] text-[#13233a]" style={{ fontFamily: 'var(--site-body)' }}>
      <div className="bg-[#0f2d52] px-8 py-1 text-right text-[11px] text-white/70" style={{ fontFamily: 'var(--site-body)' }}>Personal · Business · Private banking · <span className="text-white">Port Halden branches open until 17:00</span></div>
      <header className="flex items-center gap-8 bg-white px-8 py-4 shadow-sm">
        <A to="/" go={go} className="flex items-center"><Logos.harborline /></A>
        <nav className="flex gap-5 text-[14px]" style={{ fontFamily: 'var(--site-body)' }}>
          {nav.map(([to, l]) => <A key={to} to={to} go={go} className={`hover:text-[#1d4e89] ${path === to ? 'font-semibold text-[#1d4e89] underline underline-offset-8' : ''}`}>{l}</A>)}
        </nav>
        <div className="ml-auto" style={{ fontFamily: 'var(--site-body)' }}>
          {session ? (
            <div className="flex items-center gap-3 text-[13px]"><A to="/account" go={go} className="font-semibold text-[#1d4e89]">My accounts</A><button className="rounded border border-[#1d4e89] px-3 py-1.5 text-[#1d4e89]" onClick={() => { p.setSession(null); go('/'); }}>Sign out</button></div>
          ) : (
            <button className="rounded bg-[#1d4e89] px-4 py-2 text-[13px] font-semibold text-white" onClick={() => go('/login')}>Sign in</button>
          )}
        </div>
      </header>
      <main style={{ fontFamily: 'var(--site-body)' }}>
        {inAccount ? (session ? <Account p={p} /> : <Login p={p} next={path} />) : path === '/' ? <Home go={go} /> : path === '/login' ? <Login p={p} next="/account" /> : path === '/savings' ? <Product go={go} kind="savings" /> : path === '/loans' ? <Product go={go} kind="loans" /> : path === '/cards' ? <Product go={go} kind="cards" /> : path === '/rates' ? <Rates go={go} /> : path === '/terms' ? <Terms /> : path === '/help' ? <Help p={p} /> : <NotFound go={go} home="/" brand="Harborline" color={T.primary} />}
      </main>
      <footer className="mt-10 bg-[#0f2d52] px-8 py-8 text-[12px] text-white/70" style={{ fontFamily: 'var(--site-body)' }}>
        <div className="flex gap-10">
          <div><div className="mb-2 font-semibold text-white">Harborline Bank</div>Est. 1891, Old Harbour, Port Halden</div>
          <div className="flex flex-col gap-1"><A to="/rates" go={go}>Rates & fees</A><A to="/terms" go={go}>Terms and conditions</A><A to="/help" go={go}>Report fraud</A></div>
          <div className="flex flex-col gap-1"><span>Customer line 0800 HARBOUR</span><span>We never ask for codes by phone.</span></div>
        </div>
        <div className="mt-6 text-white/40">Day {g.time.day} · A fictional bank in a game. Not a real financial service.</div>
      </footer>
    </div>
  );
}

function Home({ go }: { go: (u: string) => void }) {
  return (
    <>
      <section className="relative flex items-center gap-10 overflow-hidden px-12 py-16 text-white" style={{ background: `linear-gradient(90deg, rgba(15,45,82,.94) 0%, rgba(15,45,82,.78) 45%, rgba(15,45,82,.15) 100%), url(${photo('b_harbor')}) center/cover` }}>
        <div className="max-w-[520px]">
          <h1 className="text-[36px] font-bold leading-tight" style={{ fontFamily: 'var(--site-display)' }}>Steady banking since 1891.</h1>
          <p className="mt-3 text-[15px] text-white/85">Everyday checking, savings goals and personal loans from {(B.loanAprBase * 100).toFixed(0)}% APR, with branches in every district of Port Halden.</p>
          <div className="mt-6 flex gap-3"><button className="rounded bg-white px-5 py-2.5 text-[14px] font-semibold text-[#1d4e89]" onClick={() => go('/login')}>Sign in to online banking</button><button className="rounded border border-white/60 px-5 py-2.5 text-[14px]" onClick={() => go('/savings')}>Explore savings</button></div>
        </div>
        <div className="ml-auto hidden h-[180px] w-[280px] flex-col justify-between rounded-2xl bg-white/10 p-5 backdrop-blur md:flex">
          <div className="text-[13px] font-semibold">Harborline Everyday</div>
          <div className="font-mono tracking-[0.25em]">•••• 4417</div>
          <div className="text-[12px] text-white/70">Fee waived above ${B.feeWaiver} balance</div>
        </div>
      </section>
      <section className="grid grid-cols-3 gap-5 px-12 py-10">
        {[
          { i: PiggyBank, t: 'Harborline Saver', d: `${(B.savingsApy * 100).toFixed(1)}% APY with savings goals.`, to: '/savings' },
          { i: Landmark, t: 'Personal loans', d: `From ${(B.loanAprBase * 100).toFixed(0)}% APR. Decision in minutes.`, to: '/loans' },
          { i: CreditCard, t: 'Harborline Card', d: `${(B.cardApr * 100).toFixed(0)}% APR, no annual fee.`, to: '/cards' },
        ].map((x) => (
          <button key={x.t} onClick={() => go(x.to)} className="rounded-md border border-black/10 bg-white p-6 text-left shadow-sm hover:shadow-md">
            <x.i size={28} className="text-[#1d4e89]" />
            <div className="mt-3 text-[17px] font-semibold" style={{ fontFamily: 'var(--site-display)' }}>{x.t}</div>
            <div className="mt-1 text-[13px] opacity-70">{x.d}</div>
            <div className="mt-3 flex items-center text-[13px] font-semibold text-[#1d4e89]">Learn more <ChevronRight size={14} /></div>
          </button>
        ))}
      </section>
      <section className="mx-12 flex items-center gap-4 rounded-md border-l-4 border-[#c8102e] bg-white p-5 text-[13.5px] shadow-sm">
        <ShieldCheck className="shrink-0 text-[#c8102e]" />
        <div><b>Security notice:</b> we never email you a link to “verify your account”. Always type <b>harborline.bank</b> yourself. Scam sites use look-alike addresses such as harb0rline-secure.com.</div>
      </section>
    </>
  );
}

function Product({ go, kind }: { go: (u: string) => void; kind: 'savings' | 'loans' | 'cards' }) {
  const info = {
    savings: { t: 'Harborline Saver', lines: [`${(B.savingsApy * 100).toFixed(1)}% APY, paid weekly`, `Open from $${B.minSavingsOpen}`, 'Savings goals with progress tracking', 'See our terms for loyalty rewards'] },
    loans: { t: 'Personal loans', lines: [`Rates from ${(B.loanAprBase * 100).toFixed(1)}% APR depending on credit score`, 'Borrow up to 12 weeks of income', '6 months to 3 years', 'Extra repayments any time, no penalty'] },
    cards: { t: 'Harborline Card', lines: [`${(B.cardApr * 100).toFixed(0)}% APR`, 'Limit based on your income and credit', '3% minimum weekly payment', 'Keep usage below 30% to build credit'] },
  }[kind];
  return (
    <section className="mx-auto max-w-[760px] px-8 py-10">
      <h1 className="text-[30px] font-bold" style={{ fontFamily: 'var(--site-display)' }}>{info.t}</h1>
      <ul className="mt-5 space-y-2">{info.lines.map((l) => <li key={l} className="flex items-center gap-2 text-[14.5px]"><span className="h-1.5 w-1.5 rounded-full bg-[#1d4e89]" />{l}</li>)}</ul>
      <button className="mt-6 rounded bg-[#1d4e89] px-5 py-2.5 text-[14px] font-semibold text-white" onClick={() => go(kind === 'savings' ? '/account/goals' : kind === 'loans' ? '/account/loans' : '/account/cards')}>{kind === 'savings' ? 'Open in online banking' : 'Check my rate'}</button>
      <div className="mt-3 text-[12px] opacity-60">Applying for credit lowers your credit score a little.</div>
    </section>
  );
}

function Rates({ go }: { go: (u: string) => void }) {
  const rows = [
    ['Everyday account maintenance', `$${B.monthlyFee}/month, waived when your balance is above $${B.feeWaiver}`],
    ['Saver interest', `${(B.savingsApy * 100).toFixed(2)}% APY`],
    ['Transfers to other banks', `$${B.transferFee.toFixed(2)} each`],
    ['Overdraft fee', `$${B.overdraftFee} each time your balance goes below zero`],
    ['Overdraft interest', '0.4% per week on the overdrawn amount'],
    ['Personal loan APR', `from ${(B.loanAprBase * 100).toFixed(1)}%`],
    ['Card APR', `${(B.cardApr * 100).toFixed(0)}%`],
  ];
  return (
    <section className="mx-auto max-w-[760px] px-8 py-10">
      <h1 className="mb-5 text-[28px] font-bold" style={{ fontFamily: 'var(--site-display)' }}>Rates & fees</h1>
      <table className="w-full bg-white text-[13.5px] shadow-sm"><tbody>{rows.map(([a, b]) => <tr key={a} className="border-b border-black/5"><td className="p-3 font-semibold">{a}</td><td className="p-3">{b}</td></tr>)}</tbody></table>
      <div className="mt-4 text-[12.5px] opacity-70">Full details in our <A to="/terms" go={go} className="underline">terms and conditions</A>.</div>
    </section>
  );
}

function Terms() {
  const act = useGame((s) => s.act);
  const sections = [
    ['1. Introduction', 'These terms govern your Harborline Everyday, Saver and card products. By using online banking you agree to them. Capitalised words have the meanings given in section 18.'],
    ['2. Opening an account', 'You must be 18 or over and resident in Port Halden. We may decline any application without giving a reason.'],
    ['3. Fees', `The Everyday account costs $${B.monthlyFee} per month, charged weekly in instalments, unless your balance stays above $${B.feeWaiver}.`],
    ['4. Overdrafts', `If a payment takes your balance below zero we charge $${B.overdraftFee} and interest of 0.4% per week. Repeated overdrafts lower your credit score.`],
    ['5. Transfers', `Transfers to other banks cost $${B.transferFee.toFixed(2)}. Transfers between Harborline accounts are free.`],
    ['6. Security', 'Keep your password private. We will never ask for it by email, text or phone. Report suspected fraud immediately.'],
    ['7. Liability', 'If you share your password, including on a fake website, we may not refund losses in full.'],
    ['8. Interest', `Saver accounts earn ${(B.savingsApy * 100).toFixed(1)}% APY, calculated and paid weekly.`],
    ['9. Rewards', '9.1 Rewards are discretionary. 9.2 They may change. 9.3 They are not transferable.'],
    ['10–17. General', 'Changes to these terms, closing accounts, complaints, dormant accounts, governing law (Port Halden), notices, severability and entire agreement. '.repeat(3)],
  ];
  return (
    <section className="mx-auto max-w-[760px] px-8 py-10 text-[13px] leading-relaxed">
      <h1 className="mb-5 text-[26px] font-bold" style={{ fontFamily: 'var(--site-display)' }}>Terms and conditions</h1>
      {sections.map(([h, b]) => <div key={h} className="mb-4"><div className="font-semibold">{h}</div><div className="opacity-80">{b}</div></div>)}
      <div className="mb-4"><div className="font-semibold">9.4 Loyalty credit</div><div className="opacity-80">{B.hidden.replace(/^Section 9\.4: /, '')} One credit per goal.</div></div>
      <div className="opacity-50">18. Definitions. “We” means Harborline Bank. “You” means the account holder. Last updated Spring, Year 1.</div>
      <ReadMarker onSeen={() => act((s) => { s.flags.readTerms = true; }, { quiet: true })} />
    </section>
  );
}

function Help({ p }: { p: SiteProps }) {
  const faqs = [
    ['How do I avoid the monthly fee?', `Keep at least $${B.feeWaiver} in your Everyday account.`],
    ['How do I move money to savings?', 'Sign in, open Transfers, and choose your Saver account.'],
    ['I see a payment I don’t recognise', 'Open Statements and press Dispute next to the payment.'],
    ['Someone else signed in to my account', 'Change your password under Security, then use “Report fraud” below.'],
  ];
  return (
    <section className="mx-auto max-w-[760px] px-8 py-10">
      <h1 className="mb-5 flex items-center gap-2 text-[28px] font-bold" style={{ fontFamily: 'var(--site-display)' }}><HelpCircle /> Help centre</h1>
      {faqs.map(([q, a]) => <details key={q} className="mb-2 rounded bg-white p-4 shadow-sm"><summary className="cursor-pointer text-[14px] font-semibold">{q}</summary><div className="mt-2 text-[13.5px] opacity-80">{a}</div></details>)}
      <div className="mt-6"><Panel t={T} title="Report fraud">{p.session ? <FraudReport t={T} domain={p.domain} /> : <div className="text-[13px]">Please <A to="/login" go={p.go} className="font-semibold underline">sign in</A> to report fraud.</div>}</Panel></div>
      <div className="flex items-center gap-2 text-[13px] opacity-70"><Phone size={14} /> 0800 HARBOUR, 8:00–20:00</div>
    </section>
  );
}

function Login({ p, next }: { p: SiteProps; next: string }) {
  return (
    <section className="flex justify-center px-8 py-14">
      <div className="w-[380px] rounded-md bg-white p-7 shadow">
        <AuthBox p={p} brand="Harborline" color={T.primary} allowSignup={false} onSignedIn={() => p.go(next === '/login' ? '/account' : next)} />
      </div>
    </section>
  );
}

function Account({ p }: { p: SiteProps }) {
  const g = useGame((s) => s.game!);
  const sub = p.path.replace('/account', '') || '/';
  const tabs = [['/', 'Overview'], ['/statements', 'Statements'], ['/transfer', 'Transfers'], ['/goals', 'Savings goals'], ['/loans', 'Loans'], ['/cards', 'Cards'], ['/security', 'Security']];
  const mine = g.accounts.filter((a) => a.bank === 'harborline');
  return (
    <div className="flex gap-6 px-8 py-8">
      <aside className="w-[200px] shrink-0">
        <div className="mb-4 text-[13px]">Good {g.time.minute < 720 ? 'morning' : g.time.minute < 1080 ? 'afternoon' : 'evening'},<div className="text-[17px] font-bold">{g.character.name.split(' ')[0]}</div></div>
        {tabs.map(([to, l]) => <A key={to} to={'/account' + (to === '/' ? '' : to)} go={p.go} className={`mb-0.5 block rounded px-3 py-2 text-[13.5px] ${sub === to ? 'bg-[#1d4e89] font-semibold text-white' : 'hover:bg-white'}`}>{l}</A>)}
      </aside>
      <div className="min-w-0 flex-1">
        {sub === '/' && (
          <>
            <div className="mb-5 grid grid-cols-3 gap-4">
              <div className="rounded-md bg-white p-4 shadow-sm"><div className="text-[12px] opacity-60">Total at Harborline</div><div className="text-[22px] font-bold tabular-nums">{usd(mine.reduce((t, a) => t + a.balance, 0))}</div></div>
              <div className="rounded-md bg-white p-4 shadow-sm"><div className="text-[12px] opacity-60">Credit score</div><div className="text-[22px] font-bold">{g.creditScore} <span className="text-[13px] font-medium opacity-60">{creditLabel(g.creditScore)}</span></div></div>
              <div className="rounded-md bg-white p-4 shadow-sm"><div className="text-[12px] opacity-60">Debt with us</div><div className="text-[22px] font-bold tabular-nums">{usd(g.loans.filter((l) => l.bank === 'harborline').reduce((t, l) => t + l.balance, 0) + g.cards.filter((c) => c.bank === 'harborline').reduce((t, c) => t + c.balance, 0))}</div></div>
            </div>
            <Panel t={T} title="Your accounts"><AccountsList t={T} bank="harborline" onOpen={() => p.go('/account/statements')} /></Panel>
            <Panel t={T} title="Spending insights"><Insights t={T} bank="harborline" /></Panel>
          </>
        )}
        {sub === '/statements' && <Panel t={T} title="Statements"><Statements t={T} bank="harborline" /></Panel>}
        {sub === '/transfer' && <Panel t={T} title="Move money"><TransferForm t={T} bank="harborline" /></Panel>}
        {sub === '/goals' && <Panel t={T} title="Savings goals"><GoalsPanel t={T} bank="harborline" note="Goals are free. See terms section 9 for rewards." /></Panel>}
        {sub === '/loans' && <Panel t={T} title="Loans"><LoansPanel t={T} bank="harborline" /></Panel>}
        {sub === '/cards' && <Panel t={T} title="Credit card"><CardsPanel t={T} bank="harborline" /></Panel>}
        {sub === '/security' && <Panel t={T} title="Security"><SecurityPanel t={T} domain={p.domain} /></Panel>}
        {!tabs.some(([to]) => to === sub) && <NotFound go={p.go} home="/account" brand="Harborline online banking" color={T.primary} />}
      </div>
    </div>
  );
}
