// Every generated employer has its own small website with a careers page (form style: quick/standard/full).
import { Building2, Users, MapPin, Calendar, Mail as MailIcon, ArrowRight } from '../iconsets/fa';
import { useGame } from '../../store/game';
import type { SiteProps } from '../types';
import type { Company, GameState } from '../../engine/types';
import { A, NotFound } from '../kit';
import { PATH_NAMES } from '../../config/skills';
import { titleOf, openListings } from '../../engine/jobs';
import { fmtDate } from '../../engine/calendar';
import { seeded } from '../../engine/rng';
import { CompanyMark, companyShape } from '../logos';
import { photo } from '../../assets/photos';
import { ApplyFlow, MatchBadge, Requirements, jobDescription, payLabel, ApplicationsList } from './common';


// Hero photo by sector (falls back to the career path), so a logistics firm never shows a coffee cup.
const SECTOR_PIC: [RegExp, string[]][] = [
  [/food|coffee|bever|bakery|restaurant/i, ['c_coffee']],
  [/retail|store|shop/i, ['g_store']],
  [/logistic|freight|transport|infrastructure/i, ['n_road']],
  [/hospitality|hotel/i, ['n_street', 'n_harbor']],
  [/consult|advisory/i, ['c_talk', 'c_chess']],
  [/accounting|payments|lending/i, ['c_money', 'n_coins']],
  [/asset|insurance|bank/i, ['n_towers']],
  [/software|cloud|cyber|apps|it services|developer/i, ['n_tech', 'c_code']],
  [/hospital|care|pharma|diagnos|biotech/i, ['n_hospital', 'c_health']],
  [/advert|publish|film|design|games|media/i, ['c_design']],
  [/renewable|utilit|construct|manufactur|robot|facilit/i, ['n_build', 'c_build']],
];
const PATH_PIC: Record<string, string> = { tech: 'n_tech', finance: 'n_towers', health: 'n_hospital', creative: 'c_design', engineering: 'n_build', service: 'n_street' };
export function sectorPic(c: Company): string {
  const hit = SECTOR_PIC.find(([re]) => re.test(c.sector));
  if (!hit) return PATH_PIC[c.path] ?? 'n_city';
  return hit[1][seeded(c.id, 'pic').int(0, hit[1].length - 1)];
}

export function companyByDomain(g: GameState | null, domain: string): Company | undefined {
  return g?.companies.find((c) => c.domain === domain);
}

export function CompanySite(p: SiteProps) {
  const { path, go, domain } = p;
  const g = useGame((s) => s.game!);
  const c = companyByDomain(g, domain);
  if (!c) return <NotFound go={go} home="/" brand={domain} />;
  const r = seeded(c.id, 'site');
  const layout = r.int(0, 2);
  const parts = path.split('/').filter(Boolean);
  const jobs = g.listings.filter((l) => l.companyId === c.id && l.expiresDay >= g.time.day && (l.board === 'company' || l.board === 'rungs' || l.board === 'quickshift'));
  let page;
  if (path === '/') page = <Home g={g} c={c} go={go} jobs={jobs.length} />;
  else if (path === '/about') page = <About c={c} />;
  else if (path === '/careers') page = <Careers g={g} c={c} go={go} />;
  else if (parts[0] === 'careers' && parts[1]) page = <JobPage g={g} c={c} id={parts[1]} go={go} />;
  else if (parts[0] === 'apply' && parts[1]) page = <ApplyPage g={g} c={c} id={parts[1]} go={go} />;
  else if (path === '/applications') page = <Section title="Your applications"><ApplicationsList go={go} color={c.color} jobUrl={(id) => '/careers/' + id} /></Section>;
  else if (path === '/news') page = <News g={g} c={c} />;
  else if (path === '/contact') page = <Contact c={c} />;
  else page = <NotFound go={go} home="/" brand={c.name} color={c.color} />;
  const nav: [string, string][] = [['/about', 'About'], ['/careers', `Careers${jobs.length ? ` (${jobs.length})` : ''}`], ['/news', 'News'], ['/contact', 'Contact']];
  const logo = (
    <A to="/" go={go} className="flex items-center gap-2.5">
      <CompanyMark name={c.name} color={layout === 2 ? 'rgba(255,255,255,.22)' : c.color} seed={companyShape(c.id)} size={34} />
      <span className="leading-none" style={{ fontFamily: 'var(--site-display)', fontSize: 21, fontWeight: 700, letterSpacing: layout === 1 ? 1.5 : -0.3, textTransform: layout === 1 ? 'uppercase' : undefined }}>{c.name}</span>
    </A>
  );
  return (
    <div className="min-h-full bg-white text-[#1a1a1a]" style={{ fontFamily: 'var(--site-body)' }}>
      {layout === 2 ? (
        <header className="px-8 py-5 text-white" style={{ background: c.color }}>
          <div className="flex items-center gap-8">{logo}<nav className="ml-auto flex gap-6 text-[14px]">{nav.map(([to, l]) => <A key={to} to={to} go={go} className={`hover:underline ${path.startsWith(to) ? 'font-bold underline' : 'opacity-90'}`}>{l}</A>)}</nav></div>
        </header>
      ) : (
        <header className={`flex items-center gap-8 border-b border-black/10 px-8 py-4 ${layout === 1 ? 'justify-center' : ''}`}>
          {logo}
          <nav className={`${layout === 1 ? '' : 'ml-auto'} flex gap-6 text-[14px]`}>{nav.map(([to, l]) => <A key={to} to={to} go={go} className={path.startsWith(to) ? 'font-bold' : 'opacity-75 hover:opacity-100'} style={path.startsWith(to) ? { color: c.color } : undefined}>{l}</A>)}</nav>
        </header>
      )}
      {page}
      <footer className="mt-10 border-t border-black/10 px-8 py-6 text-[12px] text-black/50">© {c.name} · {c.city}, Port Halden · <A to="/careers" go={go} className="underline">Work with us</A> · <A to="/contact" go={go} className="underline">Contact</A></footer>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="mx-auto max-w-[860px] px-8 py-8"><h1 className="display mb-4 text-[28px] font-bold">{title}</h1>{children}</div>;
}

function Home({ g, c, go, jobs }: { g: GameState; c: Company; go: (u: string) => void; jobs: number }) {
  const r = seeded(c.id, 'home');
  const layout = seeded(c.id, 'site').int(0, 2);
  const pic = photo(sectorPic(c));
  const values = r.sample(['Customers first', 'Do it properly', 'Grow people', 'Own the outcome', 'Keep it simple', 'Safety always', 'Be curious', 'Leave it better'], 3);
  return (
    <>
      <section className={`px-8 py-16 ${layout === 1 ? 'text-center text-white' : ''}`} style={{ background: layout === 1 ? `linear-gradient(0deg, rgba(0,0,0,.55), rgba(0,0,0,.35)), url(${pic}) center/cover` : layout === 0 ? `linear-gradient(90deg, #fff 0%, #fff 48%, rgba(255,255,255,0) 75%), url(${pic}) right center/55% auto no-repeat, ${c.color}10` : `linear-gradient(135deg, ${c.color}18, ${c.color}05)` }}>
        <div className={`mx-auto max-w-[860px] ${layout === 1 ? '[&_p]:mx-auto [&_p]:text-white/85 [&>div:last-child]:justify-center' : ''}`}>
          <div className="text-[12px] font-bold uppercase tracking-[0.2em]" style={{ color: layout === 1 ? '#fff' : c.color }}>{c.sector}</div>
          <h1 className={`display mt-2 font-bold leading-tight ${layout === 0 ? 'max-w-[440px] text-[38px]' : 'text-[42px]'}`}>{c.tagline}</h1>
          <p className={`mt-3 text-[15px] ${layout === 0 ? 'max-w-[430px]' : 'max-w-xl'} ${layout === 1 ? '' : 'text-black/65'}`}>Since {c.founded}, {c.name} has served Port Halden from {c.city}. Today we’re {c.employees.toLocaleString()} people strong{c.ticker ? ` and listed as ${c.ticker}` : ''}.</p>
          <div className="mt-6 flex gap-3">
            <A to="/careers" go={go} className="flex items-center gap-1.5 rounded-lg px-5 py-2.5 text-[14px] font-semibold text-white" style={{ background: c.color }}>{jobs ? `See ${jobs} open role${jobs > 1 ? 's' : ''}` : 'Careers'} <ArrowRight size={15} /></A>
            <A to="/about" go={go} className={`rounded-lg border px-5 py-2.5 text-[14px] font-semibold ${layout === 1 ? 'border-white/60' : 'border-black/15 bg-white'}`}>About us</A>
          </div>
        </div>
      </section>
      <section className="mx-auto grid max-w-[860px] grid-cols-3 gap-4 px-8 py-10">
        {values.map((v, i) => <div key={v} className="rounded-xl border border-black/10 p-5"><div className="text-[28px] font-bold" style={{ color: c.color }}>0{i + 1}</div><div className="mt-1 font-bold">{v}</div><div className="mt-1 text-[13px] text-black/60">How we work at {c.name}, every day.</div></div>)}
      </section>
      {g.news.some((n) => n.companyId === c.id) && <section className="mx-auto max-w-[860px] px-8"><A to="/news" go={go} className="text-[14px] font-semibold underline" style={{ color: c.color }}>{c.name} in the news</A></section>}
    </>
  );
}

function About({ c }: { c: Company }) {
  return (
    <Section title={`About ${c.name}`}>
      <div className="grid grid-cols-4 gap-3">
        {[[Building2, 'Sector', c.sector], [Users, 'People', c.employees.toLocaleString()], [MapPin, 'Based in', c.city], [Calendar, 'Founded', String(c.founded)]].map(([Icon, l, v]) => {
          const I = Icon as typeof Building2;
          return <div key={l as string} className="rounded-xl border border-black/10 p-4"><I size={18} style={{ color: c.color }} /><div className="mt-2 text-[11px] uppercase text-black/50">{l as string}</div><div className="font-bold">{v as string}</div></div>;
        })}
      </div>
      <div className="mt-6 space-y-3 text-[15px] leading-relaxed text-black/75">
        <p>{c.name} works in {PATH_NAMES[c.path].toLowerCase()}. {c.tagline}</p>
        <p>Our chief executive, {c.ceo}, leads a team that values steady growth and people who take ownership. {c.size === 'large' ? 'We are one of the largest employers in the city.' : c.size === 'mid' ? 'We are big enough to offer real careers and small enough to know your name.' : 'We are a small team: everyone wears several hats.'}</p>
      </div>
    </Section>
  );
}

function Careers({ g, c, go }: { g: GameState; c: Company; go: (u: string) => void }) {
  const jobs = g.listings.filter((l) => l.companyId === c.id && l.expiresDay >= g.time.day && ['company', 'rungs', 'quickshift'].includes(l.board));
  const elsewhere = openListings(g, 'linkwell').filter((l) => l.companyId === c.id).length;
  return (
    <Section title={`Careers at ${c.name}`}>
      <p className="mb-5 text-[14px] text-black/65">{c.formStyle === 'full' ? 'Our process: application, short skills test, then a video interview.' : c.formStyle === 'standard' ? 'Our process: application with a few questions, then a video interview.' : 'Quick apply: send your resume and we’ll be in touch.'} Some roles are only advertised here.</p>
      <div className="space-y-2.5">
        {jobs.map((l) => {
          const t = titleOf(l.titleId);
          const applied = g.applications.some((a) => a.listingId === l.id);
          return (
            <A key={l.id} to={'/careers/' + l.id} go={go} className="flex items-center gap-4 rounded-xl border border-black/10 p-4 hover:border-black/30">
              <div className="flex-1"><div className="text-[15px] font-bold">{t.title}{l.board === 'company' && <span className="ml-2 rounded px-1.5 py-0.5 text-[10.5px] font-bold text-white" style={{ background: c.color }}>Only here</span>}</div><div className="text-[12.5px] text-black/55">{t.partTime ? 'Part-time' : 'Full-time'} · {c.city} · closes {fmtDate(l.expiresDay)}</div></div>
              <MatchBadge g={g} t={t} />
              <div className="w-[120px] text-right text-[13px] font-semibold" style={{ color: c.color }}>{applied ? 'Applied ✓' : `$${l.pay}/day`}</div>
            </A>
          );
        })}
        {!jobs.length && <div className="rounded-xl border border-dashed border-black/20 p-8 text-center text-[14px] text-black/55">No open roles right now. We post new jobs regularly{elsewhere ? `, and have ${elsewhere} role${elsewhere > 1 ? 's' : ''} on Linkwell` : ''}.</div>}
      </div>
    </Section>
  );
}

function JobPage({ g, c, id, go }: { g: GameState; c: Company; id: string; go: (u: string) => void }) {
  const l = g.listings.find((x) => x.id === id && x.companyId === c.id);
  if (!l) return <Section title="Role not found"><A to="/careers" go={go} className="underline">See open roles</A></Section>;
  const t = titleOf(l.titleId);
  const d = jobDescription(t, c);
  const applied = g.applications.some((a) => a.listingId === l.id);
  return (
    <Section title={t.title}>
      <div className="text-[14px] font-semibold" style={{ color: c.color }}>{payLabel(l)}</div>
      <div className="mt-4 space-y-4 text-[14.5px] leading-relaxed">
        <p>{d.intro}</p>
        <ul className="list-disc pl-5">{d.duties.map((x) => <li key={x}>{x}</li>)}</ul>
        <div><div className="mb-1.5 font-bold">You’ll need</div><Requirements g={g} t={t} /></div>
        <div className="text-[13px] text-black/55">{d.level}</div>
      </div>
      <div className="mt-6">{applied ? <A to="/applications" go={go} className="font-semibold underline" style={{ color: c.color }}>You applied. Track your application.</A> : l.expiresDay < g.time.day ? <span>Closed.</span> : <A to={'/apply/' + l.id} go={go} className="rounded-lg px-5 py-2.5 text-[14px] font-semibold text-white" style={{ background: c.color }}>Apply for this role</A>}</div>
    </Section>
  );
}

function ApplyPage({ g, c, id, go }: { g: GameState; c: Company; id: string; go: (u: string) => void }) {
  const l = g.listings.find((x) => x.id === id && x.companyId === c.id);
  if (!l || l.expiresDay < g.time.day) return <Section title="This role has closed"><A to="/careers" go={go} className="underline">See open roles</A></Section>;
  return <Section title={`Apply: ${titleOf(l.titleId).title}`}><ApplyFlow listing={l} style={c.formStyle} color={c.color} go={go} appsUrl="/applications" brand={c.name} /></Section>;
}

function News({ g, c }: { g: GameState; c: Company }) {
  const items = g.news.filter((n) => n.companyId === c.id).slice(-10).reverse();
  return (
    <Section title="News">
      {items.map((n) => <div key={n.id} className="border-b border-black/10 py-4"><div className="text-[12px] text-black/50">{fmtDate(n.day, true)}</div><div className="text-[17px] font-bold">{n.headline}</div><div className="mt-1 text-[14px] text-black/70">{n.body}</div></div>)}
      {!items.length && <div className="text-[14px] text-black/55">No press releases this season.</div>}
    </Section>
  );
}

function Contact({ c }: { c: Company }) {
  return (
    <Section title="Contact us">
      <div className="space-y-2 text-[14.5px]">
        <div className="flex items-center gap-2"><MapPin size={16} style={{ color: c.color }} /> {c.city}, Port Halden</div>
        <div className="flex items-center gap-2"><MailIcon size={16} style={{ color: c.color }} /> hello@{c.domain}</div>
        <div className="flex items-center gap-2"><Users size={16} style={{ color: c.color }} /> Hiring questions: careers@{c.domain}</div>
      </div>
      <div className="mt-5 rounded-lg bg-black/[0.04] p-4 text-[13px] text-black/60">We never ask candidates to pay for training, equipment or background checks.</div>
    </Section>
  );
}
