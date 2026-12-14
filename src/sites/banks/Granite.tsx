import { Users, CalendarHeart, Percent } from '../iconsets/bs';
import { useGame } from '../../store/game';
import type { SiteProps } from '../types';
import { A, AuthBox, NotFound, usd } from '../kit';
import { BANKS } from '../../config/economy';
import { Logos } from '../logos';
import { photo } from '../../assets/photos';
import { AccountsList, Statements, TransferForm, GoalsPanel, LoansPanel, CardsPanel, SecurityPanel, FraudReport, Insights, Panel, creditLabel, type BankTheme } from './widgets';
import { ReadMarker } from './Harborline';

const T: BankTheme = { primary: '#7a4a2a', soft: '#f6ece2', radius: 10 };
const B = BANKS.granite;

export function GraniteSite(p: SiteProps) {
  const { path, go, session } = p;
  const g = useGame((s) => s.game!);
  const members = path.startsWith('/members');
  const nav = [['/', 'Home'], ['/join', 'Become a member'], ['/rates', 'Rates'], ['/community', 'Community'], ['/bylaws', 'Bylaws'], ['/help', 'Member help']];
  return (
    <div className="min-h-full bg-[#fbf7f2] text-[#2e1d12]" style={{ fontFamily: 'var(--site-body)' }}>
      <header className="border-b-4 border-[#d9822b] bg-[#7a4a2a] text-white">
        <div className="mx-auto flex max-w-[1000px] items-center gap-3 px-6 py-4">
          <A to="/" go={go}><Logos.granite /></A>
          <div className="ml-auto text-[13px]">{session ? <span>Member <b>{session}</b> · <A to="/members" go={go} className="underline">My accounts</A> · <button className="underline" onClick={() => { p.setSession(null); go('/'); }}>Log out</button></span> : <button className="rounded-full bg-[#d9822b] px-4 py-1.5 font-semibold" onClick={() => go('/members')}>Member login</button>}</div>
        </div>
        <nav className="mx-auto flex max-w-[1000px] gap-1 px-4 pb-2 text-[13px]">{nav.map(([to, l]) => <A key={to} to={to} go={go} className={`rounded-full px-3 py-1 ${path === to ? 'bg-white/20 font-semibold' : 'hover:bg-white/10'}`}>{l}</A>)}</nav>
      </header>
      <main className="mx-auto max-w-[1000px] px-6 py-8">
        {members ? (session ? <Members p={p} /> : <Login p={p} />) : path === '/' ? <Home go={go} /> : path === '/join' ? <Join p={p} /> : path === '/rates' ? <Rates /> : path === '/community' ? <Community /> : path === '/bylaws' ? <Bylaws /> : path === '/help' ? <Help p={p} /> : <NotFound go={go} home="/" brand="Granite Peak" color={T.primary} />}
      </main>
      <footer className="border-t border-black/10 py-6 text-center text-[12px] text-black/50">Granite Peak Credit Union · Upper Town, Port Halden · Fictional · Member #{g.siteAccounts['granitepeak.coop'] ? '0' + (g.siteAccounts['granitepeak.coop'].created * 37 + 1000) : '—'}</footer>
    </div>
  );
}

function Home({ go }: { go: (u: string) => void }) {
  return (
    <>
      <div className="mb-6 h-[220px] overflow-hidden rounded-2xl" style={{ background: `linear-gradient(180deg, rgba(46,29,18,0) 40%, rgba(46,29,18,.75) 100%), url(${photo('b_mountain')}) center 60%/cover` }}>
        <div className="flex h-full items-end p-6 text-white"><div className="display text-[15px] italic opacity-95">“The rate I got on my van loan beat every bank in town.” · Ines, member since 2016</div></div>
      </div>
      <div className="grid grid-cols-[1.3fr_1fr] gap-6">
        <div className="rounded-2xl bg-white p-8 shadow-sm">
          <h1 className="display text-[34px] font-bold leading-tight">Owned by members,<br />not shareholders.</h1>
          <p className="mt-3 text-[14.5px] text-black/65">Our profits come back to you as the lowest loan rates in Port Halden: personal loans from <b>{(B.loanAprBase * 100).toFixed(1)}% APR</b> and cards at {(B.cardApr * 100).toFixed(0)}%.</p>
          <button className="mt-5 rounded-full bg-[#d9822b] px-5 py-2.5 text-[14px] font-semibold text-white" onClick={() => go('/join')}>Become a member</button>
          <div className="mt-2 text-[12px] text-black/45">Membership needs proof of current employment.</div>
        </div>
        <div className="flex flex-col gap-3">
          {[[Percent, `${(B.savingsApy * 100).toFixed(1)}% savings`, 'Plus a yearly member dividend.'], [Users, '12,400 members', 'Teachers, nurses, builders, baristas.'], [CalendarHeart, 'Money clinics', 'Free budgeting help every Thursday.']].map(([I, t, d]) => {
            const Icon = I as typeof Percent;
            return <div key={String(t)} className="flex items-center gap-3 rounded-2xl bg-[#f6ece2] p-4"><Icon className="shrink-0 text-[#7a4a2a]" /><div><div className="font-bold">{String(t)}</div><div className="text-[12.5px] text-black/60">{String(d)}</div></div></div>;
          })}
        </div>
      </div>
    </>
  );
}

function Join({ p }: { p: SiteProps }) {
  const g = useGame((s) => s.game!);
  const acc = g.siteAccounts[p.domain];
  const employed = !!g.job || g.businesses.length > 0;
  return (
    <div className="grid grid-cols-2 gap-6">
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="mb-3 text-[22px] font-bold">Join Granite Peak</h2>
        <ol className="list-decimal space-y-2 pl-5 text-[14px]">
          <li>Create your online login.</li>
          <li>Open a member checking or savings account (needs current employment).</li>
          <li>Move your salary here to start earning the member dividend.</li>
        </ol>
        <div className={`mt-4 rounded-lg p-3 text-[13px] ${employed ? 'bg-[#e8f6ee] text-[#17663a]' : 'bg-[#fdecea] text-[#a12a2a]'}`}>{employed ? 'You meet the employment requirement.' : 'You need a job before you can open an account. You can still create a login.'}</div>
        {acc && p.session && <div className="mt-4"><AccountsList t={T} bank="granite" /></div>}
      </div>
      <div className="rounded-2xl bg-white p-6 shadow-sm">{p.session ? <div className="text-[14px]">You are signed in as <b>{p.session}</b>. Open your account on the left, then visit <A to="/members" go={p.go} className="font-semibold underline">My accounts</A>.</div> : <AuthBox p={p} brand="Granite Peak" color={T.primary} initial={acc ? 'signin' : 'signup'} />}</div>
    </div>
  );
}

function Rates() {
  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm">
      <h2 className="mb-3 text-[22px] font-bold">Member rates</h2>
      {[['Share savings', `${(B.savingsApy * 100).toFixed(2)}% APY`], ['Member checking fee', `$${B.monthlyFee}/month, waived above $${B.feeWaiver}`], ['Personal loans', `from ${(B.loanAprBase * 100).toFixed(1)}% APR`], ['Visa-style card', `${(B.cardApr * 100).toFixed(0)}% APR`], ['External transfers', `$${B.transferFee.toFixed(2)}`], ['Overdraft fee', `$${B.overdraftFee}`]].map(([a, b]) => <div key={a} className="flex justify-between border-b border-black/5 py-2.5 text-[14px]"><span>{a}</span><b>{b}</b></div>)}
    </div>
  );
}

function Community() {
  const events = ['Thursday money clinic: budgeting basics', 'First-home workshop at the Upper Town branch', 'Member AGM: vote on this year’s dividend', 'Kids savings club, Saturday mornings'];
  return <div className="grid grid-cols-2 gap-4">{events.map((e, i) => <div key={e} className="rounded-2xl bg-white p-5 shadow-sm"><div className="text-[11px] font-semibold uppercase tracking-wider text-[#d9822b]">{['Weekly', 'Monthly', 'Yearly', 'Weekly'][i]}</div><div className="mt-1 text-[16px] font-bold">{e}</div></div>)}</div>;
}

function Bylaws() {
  const act = useGame((s) => s.act);
  return (
    <div className="rounded-2xl bg-white p-6 text-[13.5px] leading-relaxed shadow-sm">
      <h2 className="mb-3 text-[22px] font-bold">Bylaws of the Credit Union</h2>
      <p className="mb-2"><b>Article 1.</b> The credit union is owned by its members. One member, one vote.</p>
      <p className="mb-2"><b>Article 2.</b> Membership is open to people employed in Port Halden.</p>
      <p className="mb-2"><b>Bylaw 3.1.</b> Surplus is returned to members through rates and dividends.</p>
      <p className="mb-2"><b>Bylaw 3.2.</b> {B.hidden.replace(/^Bylaw 3\.2: /, '')} Paid on the first day of each year.</p>
      <p className="mb-2"><b>Article 4.</b> The board is elected at the annual general meeting.</p>
      <ReadMarker onSeen={() => act((s) => { s.flags.readTerms = true; }, { quiet: true })} />
    </div>
  );
}

function Help({ p }: { p: SiteProps }) {
  return (
    <>
      <div className="mb-4 rounded-2xl bg-white p-6 shadow-sm"><h2 className="mb-2 text-[22px] font-bold">Member help</h2><p className="text-[14px] text-black/65">Call the branch or visit a money clinic. For fraud, secure your account and report below.</p></div>
      <Panel t={T} title="Report fraud">{p.session ? <FraudReport t={T} domain={p.domain} /> : <div className="text-[13px]"><A to="/members" go={p.go} className="font-semibold underline">Log in</A> to report fraud.</div>}</Panel>
    </>
  );
}

function Login({ p }: { p: SiteProps }) {
  return <div className="mx-auto w-[400px] rounded-2xl bg-white p-7 shadow-sm"><AuthBox p={p} brand="Granite Peak" color={T.primary} onSignedIn={() => p.go('/members')} /></div>;
}

function Members({ p }: { p: SiteProps }) {
  const g = useGame((s) => s.game!);
  const sub = p.path.replace('/members', '') || '/';
  const tabs = [['/', 'Summary'], ['/history', 'History'], ['/transfer', 'Transfer'], ['/goals', 'Goals'], ['/borrow', 'Borrow'], ['/security', 'Security']];
  const mine = g.accounts.filter((a) => a.bank === 'granite');
  return (
    <>
      <div className="mb-5 flex flex-wrap gap-2">{tabs.map(([to, l]) => <A key={to} to={'/members' + (to === '/' ? '' : to)} go={p.go} className={`rounded-full border px-4 py-1.5 text-[13px] ${sub === to ? 'border-[#7a4a2a] bg-[#7a4a2a] text-white' : 'border-black/15 bg-white'}`}>{l}</A>)}</div>
      {sub === '/' && (
        <>
          <div className="mb-5 flex gap-4">
            <div className="flex-1 rounded-2xl bg-[#7a4a2a] p-5 text-white"><div className="text-[12px] opacity-70">Member balance</div><div className="text-[28px] font-bold tabular-nums">{usd(mine.reduce((t, a) => t + a.balance, 0))}</div></div>
            <div className="flex-1 rounded-2xl bg-white p-5 shadow-sm"><div className="text-[12px] opacity-60">Credit score</div><div className="text-[28px] font-bold">{g.creditScore}</div><div className="text-[12px] opacity-60">{creditLabel(g.creditScore)}</div></div>
          </div>
          <Panel t={T} title="Your shares and accounts"><AccountsList t={T} bank="granite" onOpen={() => p.go('/members/history')} /></Panel>
          <Panel t={T} title="Spending"><Insights t={T} bank="granite" /></Panel>
        </>
      )}
      {sub === '/history' && <Panel t={T} title="Account history"><Statements t={T} bank="granite" /></Panel>}
      {sub === '/transfer' && <Panel t={T} title="Transfer"><TransferForm t={T} bank="granite" /></Panel>}
      {sub === '/goals' && <Panel t={T} title="Savings goals"><GoalsPanel t={T} bank="granite" /></Panel>}
      {sub === '/borrow' && (<><Panel t={T} title="Member loans"><LoansPanel t={T} bank="granite" /></Panel><Panel t={T} title="Member card"><CardsPanel t={T} bank="granite" /></Panel></>)}
      {sub === '/security' && <Panel t={T} title="Security"><SecurityPanel t={T} domain={p.domain} /></Panel>}
      {!tabs.some(([to]) => to === sub) && <NotFound go={p.go} home="/members" brand="Granite Peak" color={T.primary} />}
    </>
  );
}
