import { useMemo, useState } from 'react';
import { Search, MapPin, Briefcase, Building2, BookOpen, ChevronRight, BadgeCheck, Star, DollarSign, Users } from 'lucide-react';
import { useGame } from '../../store/game';
import type { SiteProps } from '../types';
import type { CareerPath, GameState, JobListing } from '../../engine/types';
import { A, NotFound } from '../kit';
import { JOB_TITLES, STAGES } from '../../config/careers';
import { PATH_NAMES, SKILLS } from '../../config/skills';
import { openListings, titleOf, company, skillMatch } from '../../engine/jobs';
import { fmtDate } from '../../engine/calendar';
import { seeded } from '../../engine/rng';
import { ApplyFlow, ApplicationsList, MatchBadge, Requirements, ago, jobDescription, match, payLabel } from './common';
import { ReadMarker } from '../banks/Harborline';

const C = '#0d6b4f';
const ACC = '#f5c033';
const PATHS = Object.keys(PATH_NAMES) as CareerPath[];

export function RungsSite(p: SiteProps) {
  const { path, go } = p;
  const g = useGame((s) => s.game!);
  const parts = path.split('/').filter(Boolean);
  let page;
  if (path === '/') page = <Home g={g} go={go} />;
  else if (parts[0] === 'jobs') page = <Jobs g={g} p={p} />;
  else if (parts[0] === 'job' && parts[1]) page = <Job g={g} id={parts[1]} go={go} />;
  else if (parts[0] === 'apply' && parts[1]) page = <Apply g={g} id={parts[1]} go={go} />;
  else if (path === '/applications') page = <Wrap title="My applications"><ApplicationsList go={go} color={C} jobUrl={(id) => '/job/' + id} /></Wrap>;
  else if (path === '/companies') page = <Companies g={g} p={p} />;
  else if (parts[0] === 'company' && parts[1]) page = <CompanyPage g={g} slug={parts[1]} go={go} />;
  else if (path === '/salaries') page = <Salaries go={go} />;
  else if (path === '/advice') page = <Advice go={go} />;
  else if (parts[0] === 'advice' && parts[1] && ARTICLES[parts[1]]) page = <Article slug={parts[1]} go={go} />;
  else if (path === '/about') page = <About />;
  else if (path === '/terms') page = <Terms />;
  else if (path === '/boost') page = <Boost g={g} />;
  else page = <NotFound go={go} home="/" brand="Rungs" color={C} />;

  const openCount = g.applications.filter((a) => ['pending', 'interview', 'offer'].includes(a.status)).length;
  return (
    <div className="min-h-full bg-[#f3f5f2] text-[#16201b]">
      <header className="sticky top-0 z-10 flex items-center gap-6 border-b border-black/10 bg-white px-8 py-3">
        <A to="/" go={go} className="flex items-center gap-2 text-[21px] font-extrabold tracking-tight" >
          <svg width="26" height="26" viewBox="0 0 26 26"><rect width="26" height="26" rx="6" fill={C} /><path d="M8 5v16M18 5v16M8 9h10M8 13h10M8 17h10" stroke={ACC} strokeWidth="2.2" strokeLinecap="round" /></svg>
          <span style={{ color: C }}>rungs</span>
        </A>
        <nav className="flex gap-5 text-[13.5px] font-medium">
          <A to="/jobs" go={go} className={path.startsWith('/jobs') ? 'text-[#0d6b4f] underline decoration-2 underline-offset-[18px]' : 'hover:text-[#0d6b4f]'}>Find jobs</A>
          <A to="/companies" go={go} className={path.startsWith('/compan') ? 'text-[#0d6b4f] underline decoration-2 underline-offset-[18px]' : 'hover:text-[#0d6b4f]'}>Companies</A>
          <A to="/salaries" go={go} className={path === '/salaries' ? 'text-[#0d6b4f] underline decoration-2 underline-offset-[18px]' : 'hover:text-[#0d6b4f]'}>Salaries</A>
          <A to="/advice" go={go} className={path.startsWith('/advice') ? 'text-[#0d6b4f] underline decoration-2 underline-offset-[18px]' : 'hover:text-[#0d6b4f]'}>Career advice</A>
        </nav>
        <div className="ml-auto flex items-center gap-3 text-[13px]">
          <A to="/applications" go={go} className="flex items-center gap-1.5 rounded-full border border-black/15 px-3 py-1.5 font-semibold hover:bg-black/[0.03]">
            <Briefcase size={14} /> My applications {openCount > 0 && <span className="rounded-full px-1.5 text-[11px] font-bold text-white" style={{ background: C }}>{openCount}</span>}
          </A>
        </div>
      </header>
      {page}
      <footer className="mt-12 border-t border-black/10 bg-white px-8 py-8 text-[12.5px] text-black/60">
        <div className="flex flex-wrap gap-x-10 gap-y-2">
          <div><div className="mb-1 font-bold text-black/80">rungs</div>Every career starts on the first rung.</div>
          <div className="flex flex-col gap-1"><A to="/jobs" go={go}>Browse jobs</A><A to="/applications" go={go}>My applications</A><A to="/salaries" go={go}>Salary guide</A></div>
          <div className="flex flex-col gap-1"><A to="/advice" go={go}>Career advice</A><A to="/about" go={go}>About Rungs</A><A to="/terms" go={go}>Terms of use</A></div>
          <div className="flex flex-col gap-1"><A to="quickshift.work" go={go}>Need cash today? QuickShift</A><A to="linkwell.net" go={go}>Linkwell professional network</A><A to="taskforge.io" go={go}>Freelance on Taskforge</A></div>
        </div>
      </footer>
    </div>
  );
}

function Wrap({ title, children, sub }: { title: string; children: React.ReactNode; sub?: string }) {
  return (
    <div className="mx-auto max-w-[920px] px-6 py-6">
      <h1 className="text-[24px] font-extrabold tracking-tight">{title}</h1>
      {sub && <div className="mt-0.5 text-[13.5px] text-black/60">{sub}</div>}
      <div className="mt-4">{children}</div>
    </div>
  );
}

function SearchBar({ go, initial = '', initialPath = '' }: { go: (u: string) => void; initial?: string; initialPath?: string }) {
  const [q, setQ] = useState(initial);
  const [pth, setPth] = useState(initialPath);
  return (
    <form className="flex overflow-hidden rounded-xl border border-black/15 bg-white shadow-sm" onSubmit={(e) => { e.preventDefault(); go(`/jobs?q=${encodeURIComponent(q)}${pth ? '&path=' + pth : ''}`); }}>
      <div className="flex flex-1 items-center gap-2 px-3"><Search size={17} className="text-black/40" /><input className="h-12 flex-1 bg-transparent text-[14.5px] outline-none" placeholder="Job title, keyword or company" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="flex items-center gap-2 border-l border-black/10 px-3"><MapPin size={16} className="text-black/40" />
        <select className="h-12 bg-transparent text-[13.5px] outline-none" value={pth} onChange={(e) => setPth(e.target.value)} aria-label="Career path">
          <option value="">All fields</option>
          {PATHS.map((x) => <option key={x} value={x}>{PATH_NAMES[x]}</option>)}
        </select>
      </div>
      <button className="px-6 text-[14px] font-bold text-white" style={{ background: C }}>Search</button>
    </form>
  );
}

function ListingCard({ g, l, go }: { g: GameState; l: JobListing; go: (u: string) => void }) {
  const t = titleOf(l.titleId);
  const c = company(g, l.companyId);
  const applied = g.applications.some((a) => a.listingId === l.id);
  return (
    <div className="flex gap-4 rounded-xl border border-black/10 bg-white p-4 hover:border-[#0d6b4f]/40 hover:shadow-sm">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[17px] font-bold text-white" style={{ background: c.color }}>{c.name[0]}</div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <A to={'/job/' + l.id} go={go} className="text-[15.5px] font-bold hover:underline">{t.title}</A>
          {l.tutorial && <span className="rounded bg-[#fff3c4] px-1.5 text-[10.5px] font-bold uppercase text-[#7a5b00]">Hiring now</span>}
          {l.board === 'quickshift' && <span className="rounded bg-[#efe7ff] px-1.5 text-[10.5px] font-bold uppercase text-[#5b2bb5]">via QuickShift</span>}
        </div>
        <div className="text-[13px] text-black/70">{c.name} · {c.city}</div>
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12.5px]">
          <span className="font-semibold text-[#0d6b4f]">{payLabel(l)}</span>
          <span className="text-black/40">·</span>
          <span>{STAGES[t.stage - 1].name}</span>
          <span className="text-black/40">·</span>
          <span>{t.partTime ? 'Part-time' : 'Full-time'}</span>
          <MatchBadge g={g} t={t} />
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end justify-between text-[12px] text-black/50">
        <span>{ago(g, l.postedDay)}</span>
        {applied ? <span className="font-semibold text-[#0d6b4f]">Applied ✓</span> : <A to={'/job/' + l.id} go={go} className="font-semibold text-[#0d6b4f] hover:underline">View job</A>}
      </div>
    </div>
  );
}

function Home({ g, go }: { g: GameState; go: (u: string) => void }) {
  const list = openListings(g, 'rungs');
  const tut = list.filter((l) => l.tutorial);
  const forYou = list.filter((l) => !l.tutorial && match(g, titleOf(l.titleId)).level !== 'blocked').sort((a, b) => skillMatch(g, titleOf(b.titleId)) - skillMatch(g, titleOf(a.titleId)) || b.pay - a.pay).slice(0, 5);
  return (
    <>
      <section className="px-8 pb-10 pt-12" style={{ background: `linear-gradient(135deg, ${C} 0%, #0a4f3b 100%)` }}>
        <div className="mx-auto max-w-[860px]">
          <h1 className="text-[34px] font-extrabold leading-tight tracking-tight text-white">Find the next rung.</h1>
          <p className="mb-6 mt-1 text-[15px] text-white/80">{list.length} open jobs in Port Halden, from first jobs to the corner office.</p>
          <SearchBar go={go} />
          <div className="mt-4 flex flex-wrap gap-2">
            {PATHS.map((x) => <A key={x} to={'/jobs?path=' + x} go={go} className="rounded-full bg-white/15 px-3 py-1 text-[12.5px] font-medium text-white hover:bg-white/25">{PATH_NAMES[x]} ({list.filter((l) => titleOf(l.titleId).path === x).length})</A>)}
          </div>
        </div>
      </section>
      <div className="mx-auto grid max-w-[1000px] grid-cols-[1fr_280px] gap-6 px-6 py-8">
        <div className="space-y-3">
          {tut.length > 0 && (
            <>
              <h2 className="text-[17px] font-bold">Entry jobs hiring this week</h2>
              {tut.map((l) => <ListingCard key={l.id} g={g} l={l} go={go} />)}
            </>
          )}
          <h2 className="pt-2 text-[17px] font-bold">Recommended for you</h2>
          {forYou.map((l) => <ListingCard key={l.id} g={g} l={l} go={go} />)}
          {!forYou.length && <div className="rounded-xl border border-dashed border-black/20 p-6 text-[13px] text-black/60">Nothing matches your skills right now. Try a course, or browse all jobs.</div>}
          <A to="/jobs" go={go} className="inline-flex items-center gap-1 text-[13.5px] font-semibold text-[#0d6b4f] hover:underline">See all {list.length} jobs <ChevronRight size={15} /></A>
        </div>
        <aside className="space-y-4">
          <div className="rounded-xl border border-black/10 bg-white p-4">
            <div className="mb-1 flex items-center gap-2 font-bold"><BadgeCheck size={17} className="text-[#0d6b4f]" /> Your job search</div>
            <div className="text-[13px] text-black/70">{g.resumes.length ? `${g.resumes.length} resume${g.resumes.length > 1 ? 's' : ''} ready.` : 'No resume yet. Build one in Resume Builder.'}</div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center">
              {[['Sent', g.stats.applications], ['Interviews', g.stats.interviews], ['Offers', g.stats.offers]].map(([l, v]) => <div key={l} className="rounded-lg bg-black/[0.04] py-2"><div className="text-[17px] font-bold">{v}</div><div className="text-[11px] text-black/60">{l}</div></div>)}
            </div>
            <A to="/applications" go={go} className="mt-3 block rounded-lg py-2 text-center text-[13px] font-semibold text-white" style={{ background: C }}>Track applications</A>
          </div>
          <div className="rounded-xl border border-black/10 bg-white p-4">
            <div className="mb-2 flex items-center gap-2 font-bold"><BookOpen size={16} className="text-[#0d6b4f]" /> Career advice</div>
            {Object.entries(ARTICLES).slice(0, 4).map(([slug, a]) => <A key={slug} to={'/advice/' + slug} go={go} className="block py-1 text-[13px] hover:text-[#0d6b4f] hover:underline">{a.title}</A>)}
          </div>
          <div className="rounded-xl p-4 text-[13px]" style={{ background: '#fff6d8' }}>
            <div className="font-bold">Short on rent?</div>
            <div className="mt-0.5 text-black/70">Same-day gigs pay out instantly on QuickShift.</div>
            <A to="quickshift.work" go={go} className="mt-2 inline-block font-semibold underline">Open QuickShift</A>
          </div>
        </aside>
      </div>
    </>
  );
}

function Jobs({ g, p }: { g: GameState; p: SiteProps }) {
  const { query, go } = p;
  const q = (query.q ?? '').toLowerCase().trim();
  const pth = (query.path ?? '') as CareerPath | '';
  const stage = Number(query.stage ?? 0);
  const type = query.type ?? '';
  const sort = query.sort ?? 'match';
  const page = Math.max(1, Number(query.page ?? 1));
  const [onlyMatch, setOnlyMatch] = useState(false);
  const all = openListings(g, 'rungs');
  const list = useMemo(() => {
    let out = all.filter((l) => {
      const t = titleOf(l.titleId);
      const c = company(g, l.companyId);
      if (pth && t.path !== pth) return false;
      if (stage && t.stage !== stage) return false;
      if (type === 'part' && !t.partTime) return false;
      if (type === 'full' && t.partTime) return false;
      if (q && !(`${t.title} ${c.name} ${l.keywords.join(' ')} ${PATH_NAMES[t.path]}`.toLowerCase().includes(q))) return false;
      if (onlyMatch && match(g, t).level === 'blocked') return false;
      return true;
    });
    if (sort === 'pay') out = out.sort((a, b) => b.pay - a.pay);
    else if (sort === 'new') out = out.sort((a, b) => b.postedDay - a.postedDay);
    else out = out.sort((a, b) => (a.tutorial ? -1 : 0) - (b.tutorial ? -1 : 0) || skillMatch(g, titleOf(b.titleId)) - skillMatch(g, titleOf(a.titleId)) || b.pay - a.pay);
    return out;
  }, [all, q, pth, stage, type, sort, onlyMatch, g]);
  const per = 10;
  const pages = Math.max(1, Math.ceil(list.length / per));
  const shown = list.slice((page - 1) * per, page * per);
  const link = (patch: Record<string, string | number>) => {
    const next = { q: query.q ?? '', path: pth, stage: stage || '', type, sort, page: 1, ...patch };
    return '/jobs?' + Object.entries(next).filter(([, v]) => v !== '' && v !== 0).map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');
  };
  return (
    <div className="mx-auto max-w-[1060px] px-6 py-6">
      <SearchBar go={go} initial={query.q ?? ''} initialPath={pth} />
      <div className="mt-5 grid grid-cols-[220px_1fr] gap-6">
        <aside className="space-y-5 text-[13px]">
          <div>
            <div className="mb-1.5 font-bold">Level</div>
            {[0, 1, 2, 3, 4, 5, 6].map((st) => <A key={st} to={link({ stage: st })} go={go} className={`block rounded px-2 py-1 ${stage === st ? 'bg-[#0d6b4f]/10 font-semibold text-[#0d6b4f]' : 'hover:bg-black/[0.04]'}`}>{st ? `${st}. ${STAGES[st - 1].name}` : 'Any level'}</A>)}
          </div>
          <div>
            <div className="mb-1.5 font-bold">Job type</div>
            {[['', 'Any'], ['full', 'Full-time'], ['part', 'Part-time']].map(([v, l]) => <A key={v} to={link({ type: v })} go={go} className={`block rounded px-2 py-1 ${type === v ? 'bg-[#0d6b4f]/10 font-semibold text-[#0d6b4f]' : 'hover:bg-black/[0.04]'}`}>{l}</A>)}
          </div>
          <label className="flex items-center gap-2"><input type="checkbox" checked={onlyMatch} onChange={(e) => setOnlyMatch(e.target.checked)} /> Hide jobs I can't get yet</label>
        </aside>
        <div>
          <div className="mb-3 flex items-center justify-between text-[13px]">
            <div><b>{list.length}</b> jobs{q ? <> for “{query.q}”</> : ''}{pth ? ` in ${PATH_NAMES[pth]}` : ''}</div>
            <div className="flex items-center gap-1">Sort:
              {[['match', 'Best match'], ['pay', 'Highest pay'], ['new', 'Newest']].map(([v, l]) => <A key={v} to={link({ sort: v })} go={go} className={`rounded px-2 py-0.5 ${sort === v ? 'bg-[#0d6b4f] text-white' : 'hover:bg-black/[0.05]'}`}>{l}</A>)}
            </div>
          </div>
          <div className="space-y-2.5">
            {shown.map((l) => <ListingCard key={l.id} g={g} l={l} go={go} />)}
            {!shown.length && <div className="rounded-xl border border-dashed border-black/20 bg-white p-10 text-center text-[13.5px] text-black/60">No jobs match. Try fewer filters or a broader word like “assistant”.</div>}
          </div>
          {pages > 1 && (
            <div className="mt-5 flex items-center justify-center gap-1 text-[13px]">
              {page > 1 && <A to={link({ page: page - 1 })} go={go} className="rounded px-3 py-1 hover:bg-black/[0.05]">‹ Prev</A>}
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => <A key={n} to={link({ page: n })} go={go} className={`rounded px-3 py-1 ${n === page ? 'bg-[#0d6b4f] font-bold text-white' : 'hover:bg-black/[0.05]'}`}>{n}</A>)}
              {page < pages && <A to={link({ page: page + 1 })} go={go} className="rounded px-3 py-1 hover:bg-black/[0.05]">Next ›</A>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Job({ g, id, go }: { g: GameState; id: string; go: (u: string) => void }) {
  const l = g.listings.find((x) => x.id === id);
  if (!l) return <Wrap title="This job is no longer available"><div className="text-[14px]">The listing was removed or has expired. <A to="/jobs" go={go} className="font-semibold text-[#0d6b4f] underline">Browse open jobs</A></div></Wrap>;
  const t = titleOf(l.titleId);
  const c = company(g, l.companyId);
  const d = jobDescription(t, c);
  const applied = g.applications.find((a) => a.listingId === l.id);
  const closed = l.expiresDay < g.time.day;
  const m = match(g, t);
  return (
    <div className="mx-auto grid max-w-[1000px] grid-cols-[1fr_300px] gap-6 px-6 py-6">
      <div className="rounded-xl border border-black/10 bg-white p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl text-[22px] font-bold text-white" style={{ background: c.color }}>{c.name[0]}</div>
          <div>
            <h1 className="text-[23px] font-extrabold leading-tight">{t.title}</h1>
            <div className="text-[14px] text-black/70"><A to={'/company/' + c.slug} go={go} className="font-semibold hover:underline">{c.name}</A> · {c.city} · posted {ago(g, l.postedDay).toLowerCase()}</div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px]"><span className="font-bold text-[#0d6b4f]">{payLabel(l)}</span><MatchBadge g={g} t={t} />{l.referral && <span className="rounded bg-[#e6f0ff] px-1.5 text-[11px] font-bold text-[#2a4fb5]">Referral</span>}</div>
          </div>
        </div>
        <div className="mt-5 space-y-4 text-[14px] leading-relaxed">
          <p>{d.intro}</p>
          <div><div className="mb-1 font-bold">What you'll do</div><ul className="list-disc space-y-0.5 pl-5">{d.duties.map((x) => <li key={x}>{x}</li>)}</ul></div>
          <div><div className="mb-1.5 font-bold">Requirements</div><Requirements g={g} t={t} /></div>
          <div><div className="mb-1 font-bold">Keywords we look for</div><div className="flex flex-wrap gap-1.5">{l.keywords.map((k) => <span key={k} className="rounded-full bg-black/[0.06] px-2.5 py-0.5 text-[12.5px]">{k}</span>)}</div></div>
          <div className="text-[13px] text-black/60">{d.level}. Application closes {fmtDate(l.expiresDay)}.{l.test ? ' Includes a short skills test.' : ''}</div>
        </div>
      </div>
      <aside className="space-y-4">
        <div className="rounded-xl border border-black/10 bg-white p-4">
          {applied ? (
            <>
              <div className="font-bold">You applied on {fmtDate(applied.day)}</div>
              <A to="/applications" go={go} className="mt-3 block rounded-lg py-2.5 text-center text-[13.5px] font-semibold text-white" style={{ background: C }}>Track application</A>
            </>
          ) : closed ? (
            <div className="font-semibold text-black/60">Applications for this job have closed.</div>
          ) : (
            <>
              <div className="text-[13px] text-black/70">{m.hardMiss.length ? `You're missing: ${m.hardMiss.map((r) => r.label).join(', ')}. You can still apply, but it's unlikely.` : m.level === 'strong' ? 'You meet what they ask for.' : m.level === 'fair' ? 'You meet most of it. A tailored resume helps.' : 'This is a stretch. Raise your skills or aim one level lower.'}</div>
              <A to={'/apply/' + l.id} go={go} className="mt-3 block rounded-lg py-2.5 text-center text-[14px] font-bold" style={{ background: ACC, color: '#16201b' }}>Apply now</A>
            </>
          )}
        </div>
        <div className="rounded-xl border border-black/10 bg-white p-4 text-[13px]">
          <div className="mb-1 font-bold">About {c.name}</div>
          <div className="text-black/70">{c.sector} · {c.employees.toLocaleString()} employees · founded {c.founded}</div>
          <div className="mt-2 flex flex-col gap-1"><A to={'/company/' + c.slug} go={go} className="font-semibold text-[#0d6b4f] hover:underline">Company profile and reviews</A><A to={c.domain} go={go} className="font-semibold text-[#0d6b4f] hover:underline">{c.domain}</A></div>
        </div>
      </aside>
    </div>
  );
}

function Apply({ g, id, go }: { g: GameState; id: string; go: (u: string) => void }) {
  const l = g.listings.find((x) => x.id === id);
  if (!l || l.expiresDay < g.time.day) return <Wrap title="This job is closed"><A to="/jobs" go={go} className="font-semibold text-[#0d6b4f] underline">Browse open jobs</A></Wrap>;
  const t = titleOf(l.titleId);
  return (
    <Wrap title={`Apply: ${t.title}`} sub={`${company(g, l.companyId).name} · ${payLabel(l)}`}>
      <ApplyFlow listing={l} style={l.board === 'quickshift' ? 'quick' : 'standard'} color={C} go={go} appsUrl="/applications" brand="Rungs" />
    </Wrap>
  );
}

function Companies({ g, p }: { g: GameState; p: SiteProps }) {
  const [q, setQ] = useState('');
  const [pth, setPth] = useState<CareerPath | ''>('');
  const open = openListings(g);
  const list = g.companies.filter((c) => (!pth || c.path === pth) && (!q || c.name.toLowerCase().includes(q.toLowerCase()) || c.sector.toLowerCase().includes(q.toLowerCase())));
  return (
    <Wrap title="Companies" sub={`${g.companies.length} employers in Port Halden`}>
      <div className="mb-4 flex gap-2">
        <input className="h-10 flex-1 rounded-lg border border-black/15 bg-white px-3 text-[13.5px] outline-none" placeholder="Search companies or sectors" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="h-10 rounded-lg border border-black/15 bg-white px-2 text-[13px]" value={pth} onChange={(e) => setPth(e.target.value as CareerPath | '')} aria-label="Field"><option value="">All fields</option>{PATHS.map((x) => <option key={x} value={x}>{PATH_NAMES[x]}</option>)}</select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {list.map((c) => {
          const n = open.filter((l) => l.companyId === c.id).length;
          return (
            <A key={c.id} to={'/company/' + c.slug} go={p.go} className="flex items-center gap-3 rounded-xl border border-black/10 bg-white p-3.5 hover:border-[#0d6b4f]/40">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg font-bold text-white" style={{ background: c.color }}>{c.name[0]}</div>
              <div className="min-w-0 flex-1"><div className="truncate font-bold">{c.name}</div><div className="truncate text-[12px] text-black/60">{c.sector} · {c.size === 'large' ? 'Large' : c.size === 'mid' ? 'Mid-size' : 'Small'} · {rating(c.id).toFixed(1)} ★</div></div>
              <div className="text-[12px] font-semibold text-[#0d6b4f]">{n} jobs</div>
            </A>
          );
        })}
      </div>
    </Wrap>
  );
}

const rating = (id: string) => 2.6 + seeded(id, 'rating').next() * 2.2;

function CompanyPage({ g, slug, go }: { g: GameState; slug: string; go: (u: string) => void }) {
  const c = g.companies.find((x) => x.slug === slug);
  if (!c) return <NotFound go={go} home="/companies" brand="Rungs" color={C} />;
  const jobs = openListings(g).filter((l) => l.companyId === c.id);
  const r = seeded(c.id, 'reviews');
  const pros = ['Friendly team', 'Good training', 'Flexible shifts', 'Fair pay', 'Learn a lot fast', 'Great manager', 'Nice office', 'Clear promotion path'];
  const cons = ['Busy weekends', 'Slow promotions', 'Old equipment', 'Long meetings', 'Pay could be better', 'Chaotic at times', 'Strict dress code', 'Lots of overtime'];
  const reviews = Array.from({ length: 3 }, () => ({ stars: r.int(2, 5), pro: r.pick(pros), con: r.pick(cons), role: r.pick(JOB_TITLES.filter((t) => t.path === c.path)).title }));
  return (
    <div className="mx-auto max-w-[920px] px-6 py-6">
      <div className="rounded-xl border border-black/10 bg-white p-6">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-xl text-[26px] font-bold text-white" style={{ background: c.color }}>{c.name[0]}</div>
          <div className="flex-1">
            <h1 className="text-[24px] font-extrabold">{c.name}</h1>
            <div className="text-[13.5px] text-black/70">{c.tagline}</div>
            <div className="mt-1 flex items-center gap-3 text-[12.5px] text-black/60"><span className="flex items-center gap-1"><Star size={13} className="fill-[#f5c033] text-[#f5c033]" /> {rating(c.id).toFixed(1)}</span><span className="flex items-center gap-1"><Users size={13} /> {c.employees.toLocaleString()}</span><span className="flex items-center gap-1"><Building2 size={13} /> {c.sector}</span><span>{c.city}</span>{c.ticker && <span>Listed: {c.ticker}</span>}</div>
          </div>
          <A to={c.domain} go={go} className="rounded-lg border border-black/15 px-3 py-2 text-[13px] font-semibold hover:bg-black/[0.03]">Visit website</A>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-[1fr_300px] gap-5">
        <div className="space-y-2.5">
          <h2 className="text-[17px] font-bold">Open jobs ({jobs.length})</h2>
          {jobs.map((l) => <ListingCard key={l.id} g={g} l={l} go={go} />)}
          {!jobs.length && <div className="rounded-xl border border-dashed border-black/20 bg-white p-6 text-[13px] text-black/60">No open roles right now. Check back next week or look at their website.</div>}
        </div>
        <div className="space-y-2.5">
          <h2 className="text-[17px] font-bold">Employee reviews</h2>
          {reviews.map((rv, i) => (
            <div key={i} className="rounded-xl border border-black/10 bg-white p-3 text-[12.5px]">
              <div className="text-[#e0a21b]">{'★'.repeat(rv.stars)}<span className="text-black/20">{'★'.repeat(5 - rv.stars)}</span></div>
              <div className="mt-1 font-semibold">{rv.role}</div>
              <div className="mt-1"><span className="text-[#17663a]">+ {rv.pro}</span></div>
              <div><span className="text-[#a12a2a]">− {rv.con}</span></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Salaries({ go }: { go: (u: string) => void }) {
  const [pth, setPth] = useState<CareerPath>('service');
  const rows = JOB_TITLES.filter((t) => t.path === pth && !t.legacy).sort((a, b) => a.stage - b.stage || a.pay - b.pay);
  return (
    <Wrap title="Salary guide" sub="Typical daily pay in Port Halden. Actual offers vary by company and season.">
      <div className="mb-4 flex flex-wrap gap-2">{PATHS.map((x) => <button key={x} onClick={() => setPth(x)} className={`rounded-full px-3 py-1 text-[13px] font-semibold ${pth === x ? 'text-white' : 'bg-white'}`} style={pth === x ? { background: C } : undefined}>{PATH_NAMES[x]}</button>)}</div>
      <div className="overflow-hidden rounded-xl border border-black/10 bg-white">
        <table className="w-full text-[13px]">
          <thead className="bg-black/[0.04] text-left text-[12px] uppercase tracking-wide text-black/60"><tr><th className="px-4 py-2">Job title</th><th className="px-2">Level</th><th className="px-2">Typical pay</th><th className="px-2">Main skill</th><th className="px-2">Also needs</th></tr></thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id} className="border-t border-black/5">
                <td className="px-4 py-2 font-semibold"><A to={'/jobs?q=' + encodeURIComponent(t.title)} go={go} className="hover:underline">{t.title}</A></td>
                <td className="px-2">{t.stage}. {STAGES[t.stage - 1].name}</td>
                <td className="px-2 font-semibold text-[#0d6b4f]"><DollarSign size={12} className="inline" />{t.pay}/day</td>
                <td className="px-2">{SKILLS[t.main].name}{t.mainReq ? ` ${t.mainReq}+` : ''}</td>
                <td className="px-2 text-black/60">{[t.cert ? 'certificate' : '', t.project ? 'portfolio project' : '', t.computer ? `tier ${t.computer} computer` : '', STAGES[t.stage - 1].expDays ? `${STAGES[t.stage - 1].expDays} days experience` : ''].filter(Boolean).join(', ') || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Wrap>
  );
}

const ARTICLES: Record<string, { title: string; body: string[] }> = {
  keywords: { title: 'Why your resume needs the ad’s keywords', body: ['Hiring teams skim. Most also use software that ranks resumes by how many of the ad’s keywords they contain.', 'Open the job ad, look at “Keywords we look for”, and make sure your resume uses the same words. Our application form shows how many you matched.', 'Keep two or three resumes for different kinds of jobs rather than one that tries to fit everything.'] },
  interviews: { title: 'How to pass a video interview', body: ['Join on time: the call opens 30 minutes before the start and closes two hours after.', 'Answer with a specific example: what happened, what you did, what changed. Vague or arrogant answers score low.', 'Dress for the role. A suit in a café is odd; a hoodie at a bank is worse. Clothing shops are in the marketplace.', 'Questions are timed. If time runs out, you lose that answer.'] },
  rejection: { title: 'Rejected? You’re in good company', body: ['Even strong candidates are rejected most of the time. Some companies never reply at all.', 'Read the feedback when you get it: it usually points at a skill level, a missing certificate, or a resume that didn’t match.', 'Keep three or more applications open at once. The numbers work in your favour over a week.'] },
  negotiate: { title: 'Negotiating your first offer', body: ['Asking for 5% more is usually safe. Asking for 15% can make a company walk away.', 'Your Negotiation skill lowers that risk. If you really need the job, accept it and negotiate at the next promotion.'] },
  ladder: { title: 'The seven rungs of a career', body: STAGES.map((s) => `Stage ${s.stage}, ${s.name}: ${s.stage === 1 ? 'any job that pays the rent.' : s.stage === 7 ? 'several companies of your own.' : `around $${s.pay}/day. Needs main skill level ${s.mainReq}${s.expDays ? ` and ${s.expDays} days of experience` : ''}.`}`) },
  promotion: { title: 'Getting promoted from inside', body: ['Promotions happen at the end of each 90-day season.', 'You need enough days in the role, a good average weekly rating over the last four weeks, and the skill levels of the next title. Some titles also need a certificate or portfolio project.', 'Your manager’s season review mail lists exactly what is missing.'] },
};

function Advice({ go }: { go: (u: string) => void }) {
  return (
    <Wrap title="Career advice" sub="Straight answers from the Rungs editorial team.">
      <div className="grid grid-cols-2 gap-3">
        {Object.entries(ARTICLES).map(([slug, a]) => (
          <A key={slug} to={'/advice/' + slug} go={go} className="rounded-xl border border-black/10 bg-white p-4 hover:border-[#0d6b4f]/40">
            <div className="font-bold">{a.title}</div>
            <div className="mt-1 line-clamp-2 text-[13px] text-black/60">{a.body[0]}</div>
          </A>
        ))}
      </div>
    </Wrap>
  );
}

function Article({ slug, go }: { slug: string; go: (u: string) => void }) {
  const a = ARTICLES[slug];
  return (
    <div className="mx-auto max-w-[680px] px-6 py-8">
      <A to="/advice" go={go} className="text-[13px] font-semibold text-[#0d6b4f] hover:underline">‹ All advice</A>
      <h1 className="mt-2 text-[28px] font-extrabold leading-tight">{a.title}</h1>
      <div className="mt-4 space-y-3 text-[15px] leading-relaxed">{a.body.map((b, i) => <p key={i}>{b}</p>)}</div>
      <A to="/jobs" go={go} className="mt-6 inline-block rounded-lg px-4 py-2 text-[13.5px] font-bold text-white" style={{ background: C }}>Browse jobs</A>
    </div>
  );
}

function About() {
  return (
    <Wrap title="About Rungs">
      <div className="space-y-3 text-[14.5px] leading-relaxed">
        <p>Rungs is Port Halden’s largest job board. Every listing comes straight from the employer, and applications go directly to their hiring team.</p>
        <p>We never charge job seekers. If anyone asks you to pay a “processing fee” for a job, it is a scam: report it and move on.</p>
      </div>
    </Wrap>
  );
}

function Terms() {
  const act = useGame((s) => s.act);
  const clauses = [
    'Rungs connects job seekers with employers. We do not guarantee interviews, offers or replies.',
    'You agree to provide truthful information in resumes and applications.',
    'Employers are responsible for their listings. Report suspicious listings to us.',
    'We may remove listings or accounts that break these terms.',
    'Applications are stored for twelve months.',
    'Rungs is free for job seekers. Employers pay to post listings.',
    'Readers who made it this far: enter code RUNGSREADER on rungs.jobs/boost for two weeks as a featured applicant. We like people who read the small print.',
    'These terms are governed by the laws of Port Halden.',
  ];
  return (
    <Wrap title="Terms of use">
      <ol className="list-decimal space-y-3 pl-5 text-[13.5px] leading-relaxed text-black/80">{clauses.map((c, i) => <li key={i}>{c}</li>)}</ol>
      <ReadMarker onSeen={() => act((s) => { s.flags.readTerms_rungs = true; }, { quiet: true })} />
    </Wrap>
  );
}

function Boost({ g }: { g: GameState }) {
  const act = useGame((s) => s.act);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const until = Number(g.flags.rungsBoostUntil || 0);
  const redeem = () => {
    if (code.trim().toUpperCase() !== 'RUNGSREADER') return setMsg('That code is not valid.');
    if (g.flags.rungsBoostUsed) return setMsg('You already used this code.');
    act((s) => { s.flags.rungsBoostUsed = true; s.flags.rungsBoostUntil = s.time.day + 14; });
    setMsg('Done! Your applications are featured for the next 14 days.');
  };
  return (
    <Wrap title="Featured applicant" sub="Featured applicants are shown first to hiring teams.">
      <div className="max-w-md rounded-xl border border-black/10 bg-white p-5">
        {until >= g.time.day ? <div className="text-[14px] font-semibold text-[#0d6b4f]">You are featured until {fmtDate(until)}.</div> : (
          <>
            <div className="text-[13.5px]">Have a promo code? Enter it below.</div>
            <div className="mt-3 flex gap-2"><input className="h-10 flex-1 rounded-lg border border-black/15 px-3 uppercase tracking-wide outline-none" value={code} onChange={(e) => setCode(e.target.value)} /><button className="rounded-lg px-4 font-semibold text-white" style={{ background: C }} onClick={redeem}>Redeem</button></div>
          </>
        )}
        {msg && <div className="mt-3 text-[13px]">{msg}</div>}
      </div>
    </Wrap>
  );
}
