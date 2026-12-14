import { useMemo, useState } from 'react';
import { Search, MapPin, Briefcase, Building2, BookOpen, ChevronRight, BadgeCheck, Star, DollarSign, Users } from '../iconsets/bs';
import type { IconType } from 'react-icons';
import { MdHome, MdWork, MdBusiness, MdAttachMoney, MdLightbulbOutline, MdBookmarks, MdWorkspacePremium, MdSearch, MdTrendingUp, MdAccessTime, MdBolt, MdArrowForward, MdExpandMore, MdInfoOutline, MdPublic, MdThumbUp, MdOutlineThumbUp, MdSend, MdMenuBook, MdArrowDropDown, MdChecklist } from 'react-icons/md';
import { useGame } from '../../store/game';
import type { SiteProps } from '../types';
import type { CareerPath, GameState, JobListing } from '../../engine/types';
import { A, NotFound } from '../kit';
import { JOB_TITLES, STAGES } from '../../config/careers';
import { PATH_NAMES, SKILLS } from '../../config/skills';
import { openListings, titleOf, company, skillMatch, competition } from '../../engine/jobs';
import { JOB_BY_ID } from '../../config/careers';
import { personName } from '../../engine/generators/names';
import { Avatar } from '../../ui/common';
import { photo } from '../../assets/photos';
import { sectorPic } from './CompanySite';
import { CompanyMark, companyShape } from '../logos';
import { fmtDate } from '../../engine/calendar';
import { seeded } from '../../engine/rng';
import { ApplyFlow, ApplicationsList, MatchBadge, Requirements, ago, jobDescription, match, payLabel } from './common';
import { ReadMarker } from '../banks/Harborline';
import { Logos } from '../logos';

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
  else if (parts[0] === 'job' && parts[1]) page = <JobPage g={g} id={parts[1]} go={go} />;
  else if (parts[0] === 'apply' && parts[1]) page = <Apply g={g} id={parts[1]} go={go} />;
  else if (path === '/applications') page = <Wrap title="My jobs" sub="Everything you applied to, and where it stands."><ApplicationsList go={go} color={C} jobUrl={(id) => '/job/' + id} /></Wrap>;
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
  const nav: [string, string, IconType, boolean, number?][] = [
    ['/', 'Home', MdHome, path === '/'],
    ['/jobs', 'Jobs', MdWork, path.startsWith('/job')],
    ['/companies', 'Companies', MdBusiness, path.startsWith('/compan')],
    ['/salaries', 'Salaries', MdAttachMoney, path === '/salaries'],
    ['/advice', 'Advice', MdLightbulbOutline, path.startsWith('/advice')],
    ['/applications', 'My jobs', MdBookmarks, path === '/applications', openCount],
  ];
  return (
    <div className="min-h-full text-[rgba(0,0,0,0.9)]" style={{ background: BG }}>
      <header className="sticky top-0 z-20 border-b border-black/[0.08] bg-white">
        <div className="mx-auto flex h-[52px] max-w-[1128px] items-center gap-2 px-4">
          <A to="/" go={go} className="mr-1 flex shrink-0 items-center"><Logos.rungs /></A>
          <TopSearch go={go} />
          <nav className="ml-auto flex h-full">
            {nav.map(([to, label, Icon, on, badge]) => (
              <A key={to} to={to} go={go} className={`relative flex h-full w-[76px] flex-col items-center justify-center border-b-2 text-[11.5px] ${on ? 'border-black text-black' : 'border-transparent text-black/55 hover:text-black'}`}>
                <Icon size={23} />
                <span className="mt-[1px] leading-none">{label}</span>
                {badge ? <span className="absolute right-[18px] top-[5px] min-w-[16px] rounded-full bg-[#cc1016] px-1 text-center text-[10px] font-bold leading-[16px] text-white">{badge}</span> : null}
              </A>
            ))}
            <div className="mx-2 my-2 w-px bg-black/10" />
            <A to="/boost" go={go} className="flex w-[84px] flex-col items-center justify-center text-center text-[11.5px] leading-tight text-[#915907] underline decoration-[#915907]/40 hover:decoration-[#915907]">
              <MdWorkspacePremium size={22} />Try Boost
            </A>
          </nav>
        </div>
      </header>
      {page}
      <footer className="mx-auto max-w-[1128px] px-4 py-8 text-center text-[11.5px] text-black/55">
        <div className="flex flex-wrap justify-center gap-x-4 gap-y-1">
          <A to="/about" go={go} className="hover:text-[#0a66c2] hover:underline">About</A>
          <A to="/terms" go={go} className="hover:text-[#0a66c2] hover:underline">Terms</A>
          <A to="/advice" go={go} className="hover:text-[#0a66c2] hover:underline">Career advice</A>
          <A to="/salaries" go={go} className="hover:text-[#0a66c2] hover:underline">Salary guide</A>
          <A to="quickshift.work" go={go} className="hover:text-[#0a66c2] hover:underline">QuickShift</A>
          <A to="linkwell.net" go={go} className="hover:text-[#0a66c2] hover:underline">Linkwell</A>
          <A to="taskforge.io" go={go} className="hover:text-[#0a66c2] hover:underline">Taskforge</A>
        </div>
        <div className="mt-2 flex items-center justify-center gap-1.5"><Logos.rungs /> <span>Rungs Corporation © Y{1 + Math.floor((g.time.day - 1) / 360)} · Port Halden</span></div>
      </footer>
    </div>
  );
}

const BG = '#f3f2ef';
const LINK = '#0a66c2';
const card = 'rounded-lg border border-black/[0.08] bg-white';

function TopSearch({ go }: { go: (u: string) => void }) {
  const [q, setQ] = useState('');
  return (
    <form onSubmit={(e) => { e.preventDefault(); go('/jobs' + (q.trim() ? '?q=' + encodeURIComponent(q.trim()) : '')); }} className="flex h-[34px] w-[280px] items-center gap-2 rounded-[4px] bg-[#edf3f8] px-2.5 text-[13.5px]">
      <MdSearch size={19} className="shrink-0 text-black/60" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search jobs, companies, skills" className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-black/55" aria-label="Search Rungs" />
    </form>
  );
}

function Wrap({ title, children, sub }: { title: string; children: React.ReactNode; sub?: string }) {
  return (
    <div className="mx-auto max-w-[900px] px-4 py-5">
      <div className={`${card} px-5 py-4`}>
        <h1 className="text-[20px] font-semibold">{title}</h1>
        {sub && <div className="mt-0.5 text-[13px] text-black/60">{sub}</div>}
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

/** How many people have applied, as the listing ages. Seeded so it never jumps around. */
function applicants(g: GameState, l: JobListing) {
  const age = Math.max(0, g.time.day - l.postedDay);
  const r = seeded(l.id, 'apps');
  return Math.round((4 + r.int(0, 25)) * (0.5 + competition(g, l) * 3) * Math.min(4, 1 + age * 0.6));
}

function Logo({ g, id, size = 48 }: { g: GameState; id: string; size?: number }) {
  const c = company(g, id);
  return <span className="flex shrink-0 items-center justify-center bg-white" style={{ width: size, height: size }}><CompanyMark name={c.name} color={c.color} seed={companyShape(c.id)} size={size} /></span>;
}

function metaLine(g: GameState, l: JobListing) {
  const n = applicants(g, l);
  const age = g.time.day - l.postedDay;
  const r = seeded(l.id, 'meta');
  if (l.tutorial) return { text: 'Actively recruiting', icon: MdTrendingUp, tone: '#057642' };
  if (age <= 1 && n < 25) return { text: 'Be an early applicant', icon: MdAccessTime, tone: '#057642' };
  if (r.chance(0.3)) return { text: 'Promoted', icon: null, tone: 'rgba(0,0,0,0.6)' };
  return { text: `${n} applicants`, icon: null, tone: 'rgba(0,0,0,0.6)' };
}

function ListingRow({ g, l, go, href, selected }: { g: GameState; l: JobListing; go: (u: string) => void; href?: string; selected?: boolean }) {
  const t = titleOf(l.titleId);
  const c = company(g, l.companyId);
  const app = g.applications.find((a) => a.listingId === l.id);
  const m = metaLine(g, l);
  const easy = c.formStyle === 'quick';
  return (
    <div className={`relative flex gap-3 border-b border-black/[0.08] px-3 py-3 ${selected ? 'bg-[#e8f0f8]' : 'bg-white hover:bg-black/[0.02]'}`}>
      {selected && <span className="absolute inset-y-0 left-0 w-[2px] bg-[#0a66c2]" />}
      <Logo g={g} id={c.id} size={48} />
      <div className="min-w-0 flex-1 leading-snug">
        <A to={href ?? '/job/' + l.id} go={go} className="block text-[15px] font-semibold hover:underline" style={{ color: LINK }}>{t.title}{l.referral ? ' (referral)' : ''}</A>
        <div className="text-[13px]">{c.name}</div>
        <div className="text-[13px] text-black/60">{c.city}, Port Halden (On-site)</div>
        <div className="mt-0.5 text-[12.5px] text-black/60">{payLabel(l)}{t.partTime ? ' · Part-time' : ''}</div>
        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[12px]">
          {app ? <span className="font-semibold text-[#057642]">Applied {ago(g, app.day).toLowerCase()}</span> : (
            <>
              <span className="flex items-center gap-0.5" style={{ color: m.tone }}>{m.icon && <m.icon size={14} />}{m.text}</span>
              <span className="text-black/40">·</span>
              <span className="text-black/60">{ago(g, l.postedDay)}</span>
              {easy && <><span className="text-black/40">·</span><span className="flex items-center gap-0.5 text-black/60"><MdBolt size={14} className="text-[#0a66c2]" />Easy Apply</span></>}
            </>
          )}
        </div>
      </div>
      <MatchDot g={g} l={l} />
    </div>
  );
}

function MatchDot({ g, l }: { g: GameState; l: JobListing }) {
  const m = match(g, titleOf(l.titleId));
  const [c, t] = m.level === 'strong' ? ['#057642', 'Strong match'] : m.level === 'fair' ? ['#915907', 'Fair match'] : m.level === 'blocked' ? ['#cc1016', 'Missing requirements'] : ['#666', 'Stretch'];
  return <span title={t} className="mt-1 h-[9px] w-[9px] shrink-0 rounded-full" style={{ background: c }} />;
}

function ProfileCard({ g, go }: { g: GameState; go: (u: string) => void }) {
  const r = seeded(g.character.name, 'views' + Math.floor(g.time.day / 7));
  const headline = g.job ? `${JOB_BY_ID[g.job.titleId]?.title ?? 'Working'} · open to new roles` : g.resumes.length ? 'Open to work · ' + (g.resumes[0].keywords.slice(0, 2).join(', ') || 'entry roles') : 'Open to work';
  return (
    <div className={`${card} overflow-hidden`}>
      <div className="h-[56px]" style={{ background: `linear-gradient(115deg, ${C}, #2c8f6c 60%, #c9e8d8)` }} />
      <div className="-mt-9 px-3 pb-3 text-center">
        <div className="mx-auto w-fit rounded-full border-[3px] border-[#57b06b] p-[2px]" title="Open to work"><div className="rounded-full border-2 border-white"><Avatar name={g.character.name} size={64} /></div></div>
        <A to="/applications" go={go} className="mt-1.5 block text-[16px] font-semibold hover:underline">{g.character.name}</A>
        <div className="text-[12px] leading-snug text-black/60">{headline}</div>
      </div>
      <div className="border-t border-black/[0.08] py-2 text-[12px]">
        <A to="/applications" go={go} className="flex justify-between px-3 py-1 hover:bg-black/[0.04]"><span className="text-black/60">Applications sent</span><b style={{ color: LINK }}>{g.stats.applications}</b></A>
        <A to="/applications" go={go} className="flex justify-between px-3 py-1 hover:bg-black/[0.04]"><span className="text-black/60">Interviews</span><b style={{ color: LINK }}>{g.stats.interviews}</b></A>
        <div className="flex justify-between px-3 py-1"><span className="text-black/60">Recruiters who viewed you</span><b style={{ color: LINK }}>{r.int(0, 3) + Math.min(40, g.stats.applications * 2)}</b></div>
      </div>
      <A to="/boost" go={go} className="block border-t border-black/[0.08] px-3 py-2 text-[12px] hover:bg-black/[0.04]"><span className="text-black/60">Get seen first by hiring teams</span><div className="flex items-center gap-1 font-semibold"><MdWorkspacePremium className="text-[#915907]" size={15} /> Try Rungs Boost</div></A>
      <A to="/applications" go={go} className="flex items-center gap-1.5 border-t border-black/[0.08] px-3 py-2.5 text-[12px] font-semibold hover:bg-black/[0.04]"><MdBookmarks size={15} /> My jobs</A>
    </div>
  );
}

const TAGS = ['hiring', 'firstjob', 'customerservice', 'warehouse', 'nursing', 'coding', 'design', 'finance'];

function Home({ g, go }: { g: GameState; go: (u: string) => void }) {
  const list = openListings(g, 'rungs');
  const tut = list.filter((l) => l.tutorial);
  const forYou = [...tut, ...list.filter((l) => !l.tutorial && match(g, titleOf(l.titleId)).level !== 'blocked').sort((a, b) => skillMatch(g, titleOf(b.titleId)) - skillMatch(g, titleOf(a.titleId)) || b.pay - a.pay)].slice(0, 5);
  const posts = useMemo(() => feed(g, list), [g.time.day, list.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const news = g.news.slice(-6).reverse();
  return (
    <div className="mx-auto grid max-w-[1128px] grid-cols-[225px_minmax(0,1fr)_300px] items-start gap-5 px-4 py-5">
      <aside className="sticky top-[64px] space-y-2">
        <ProfileCard g={g} go={go} />
        <div className={`${card} p-3 text-[12px]`}>
          <div className="mb-1 font-semibold text-black/70">Followed hashtags</div>
          {TAGS.map((t) => <A key={t} to={'/jobs?q=' + t.replace(/(service)$/, ' service')} go={go} className="flex items-center gap-1 py-[3px] text-black/60 hover:text-[#0a66c2] hover:underline"><span className="text-black/40">#</span>{t}</A>)}
        </div>
      </aside>
      <main className="min-w-0 space-y-2">
        <div className={`${card} p-3`}>
          <div className="mb-2 flex items-center justify-between"><div className="text-[16px] font-semibold">Top job picks for you</div><span className="text-[12px] text-black/50">Based on your profile and search history</span></div>
          <div className="-mx-3 border-t border-black/[0.08]">
            {forYou.map((l) => <ListingRow key={l.id} g={g} l={l} go={go} href={'/jobs?id=' + l.id} />)}
            {!forYou.length && <div className="px-3 py-6 text-[13px] text-black/60">Nothing matches your skills right now. Try a course, or browse all jobs.</div>}
          </div>
          <A to="/jobs" go={go} className="-mx-3 -mb-3 flex items-center justify-center gap-1 rounded-b-lg py-2.5 text-[14px] font-semibold text-black/60 hover:bg-black/[0.04]">Show all {list.length} <MdArrowForward size={16} /></A>
        </div>
        <div className="flex items-center gap-2 py-1 text-[12px] text-black/50"><div className="h-px flex-1 bg-black/15" />Sort by: <b className="text-black/80">Top</b> <MdExpandMore /></div>
        {posts.map((post) => <Post key={post.id} post={post} g={g} go={go} />)}
      </main>
      <aside className="sticky top-[64px] space-y-2">
        <div className={`${card} py-3`}>
          <div className="flex items-center justify-between px-3"><div className="text-[16px] font-semibold">Rungs News</div><MdInfoOutline size={16} className="text-black/60" /></div>
          <div className="mt-1 px-3 text-[13px] font-semibold text-black/60">Top stories</div>
          {news.map((n) => (
            <A key={n.id} to={'dailyledger.news/article/' + n.id} go={go} className="block px-3 py-1.5 hover:bg-black/[0.04]">
              <div className="flex gap-2 text-[13.5px] font-semibold leading-snug"><span className="mt-[7px] h-[5px] w-[5px] shrink-0 rounded-full bg-black/60" /><span className="line-clamp-2">{n.headline}</span></div>
              <div className="pl-[13px] text-[11.5px] text-black/50">{ago(g, n.day)} · {(seeded(n.id, 'rd').int(80, 9000)).toLocaleString()} readers</div>
            </A>
          ))}
        </div>
        <div className={`${card} p-3 text-center text-[12px]`}>
          <div className="text-right text-[11px] text-black/50">Ad ···</div>
          <div className="mx-auto mt-1 w-fit"><Logos.learnloft /></div>
          <div className="mt-2 text-[13px] text-black/80">{g.character.name.split(' ')[0]}, roles above Entry ask for certificates. Earn one in a few weeks.</div>
          <A to="learnloft.edu" go={go} className="mt-3 inline-block rounded-full border px-4 py-1 font-semibold" style={{ borderColor: LINK, color: LINK }}>Browse courses</A>
        </div>
        <div className={`${card} p-3 text-[12px]`}>
          <div className="font-semibold">Rent due before payday?</div>
          <div className="mt-0.5 text-black/60">Same-day gigs pay out instantly on QuickShift.</div>
          <A to="quickshift.work" go={go} className="mt-1 inline-block font-semibold hover:underline" style={{ color: LINK }}>Open QuickShift →</A>
        </div>
      </aside>
    </div>
  );
}

interface FeedPost { id: string; kind: 'hiring' | 'advice' | 'news' | 'tip'; companyId?: string; listingId?: string; article?: string; newsId?: string; day: number; text: string; pic?: string; likes: number; comments: number; promoted?: boolean }

const HIRING_LINES = [
  (t: string, c: string, area: string) => `We're hiring! 📣 Our ${area} team is looking for a ${t}. No fluff, good people, fair pay. Apply on Rungs 👇`,
  (t: string, c: string) => `${c} is growing again. If you know a great ${t}, tag them or send this their way.\n\n#hiring #porthalden`,
  (t: string) => `Shout-out to everyone who applied last month 🙏 We read every single application. New opening: ${t}. Early applicants get a reply within the week.`,
  (t: string, c: string, area: string) => `New role in ${area}: ${t}.\n\n✅ Training from day one\n✅ Paid weekly\n✅ Real chances to move up\n\nCome build ${c} with us.`,
];
const TIPS = [
  'Tailor your resume to the keywords in the ad. Copy the exact words they use: the screening software is literal.',
  'Rejected after an interview? Read the feedback mail. It usually tells you exactly which skill to level up.',
  'Dress for the job you are interviewing for. Showing up in the wrong clothes costs more points than you think.',
  'Never pay a "job fee". Real employers do not charge you to apply. If it smells like a scam, report it.',
];

function feed(g: GameState, list: JobListing[]): FeedPost[] {
  const out: FeedPost[] = [];
  const r = seeded('rungs-feed', String(g.time.day));
  const hiring = [...list].sort((a, b) => b.postedDay - a.postedDay).slice(0, 12);
  for (let i = 0; i < Math.min(6, hiring.length); i++) {
    const l = hiring[r.int(0, hiring.length - 1)];
    if (out.some((x) => x.listingId === l.id)) continue;
    const t = titleOf(l.titleId);
    const c = company(g, l.companyId);
    out.push({ id: 'h' + l.id, kind: 'hiring', companyId: c.id, listingId: l.id, day: l.postedDay, text: r.pick(HIRING_LINES)(t.title, c.name, c.city), pic: r.chance(0.7) ? sectorPic(c) : undefined, likes: r.int(3, 400), comments: r.int(0, 40), promoted: r.chance(0.25) });
  }
  const arts = Object.keys(ARTICLES);
  out.splice(1, 0, { id: 'a' + g.time.day, kind: 'advice', article: arts[g.time.day % arts.length], day: g.time.day - 1, text: '', likes: r.int(200, 2400), comments: r.int(10, 180) });
  const n = g.news[g.news.length - 1 - r.int(0, Math.min(4, Math.max(0, g.news.length - 1)))];
  if (n) out.splice(3, 0, { id: 'n' + n.id, kind: 'news', newsId: n.id, day: n.day, text: n.body.slice(0, 220), likes: r.int(30, 900), comments: r.int(2, 90) });
  out.splice(5, 0, { id: 't' + g.time.day, kind: 'tip', day: g.time.day, text: TIPS[g.time.day % TIPS.length], likes: r.int(500, 5000), comments: r.int(20, 300) });
  return out;
}

function Post({ post, g, go }: { post: FeedPost; g: GameState; go: (u: string) => void }) {
  const [liked, setLiked] = useState(false);
  const [open, setOpen] = useState(false);
  const c = post.companyId ? company(g, post.companyId) : null;
  const l = post.listingId ? g.listings.find((x) => x.id === post.listingId) : undefined;
  const news = post.newsId ? g.news.find((x) => x.id === post.newsId) : undefined;
  const art = post.article ? ARTICLES[post.article] : undefined;
  const followers = c ? Math.round(c.employees * 3.4 + seeded(c.id, 'f').int(50, 900)) : 0;
  const long = post.text.length > 170 && !open;
  return (
    <article className={`${card} pt-3`}>
      <div className="flex gap-2 px-3">
        {c ? <A to={'/company/' + c.slug} go={go}><Logo g={g} id={c.id} size={48} /></A> : post.kind === 'news' ? <span className="flex h-12 w-12 items-center justify-center bg-black text-[22px] font-black text-white" style={{ fontFamily: 'Georgia, serif' }}>L</span> : <span className="flex h-12 w-12 items-center justify-center rounded-full" style={{ background: C }}><MdLightbulbOutline size={26} color="#fff" /></span>}
        <div className="min-w-0 flex-1 leading-tight">
          {c ? <A to={'/company/' + c.slug} go={go} className="text-[14px] font-semibold hover:underline" style={{ color: 'inherit' }}>{c.name}</A> : <span className="text-[14px] font-semibold">{post.kind === 'news' ? 'The Daily Ledger' : 'Rungs Editors'}</span>}
          <div className="text-[12px] text-black/60">{c ? `${followers.toLocaleString()} followers` : post.kind === 'news' ? '48,211 followers' : 'Career advice from the Rungs team'}</div>
          <div className="flex items-center gap-1 text-[12px] text-black/60">{post.promoted ? 'Promoted' : ago(g, post.day)} · <MdPublic size={13} /></div>
        </div>
        {c && <A to={'/company/' + c.slug} go={go} className="h-fit text-[14px] font-semibold hover:underline" style={{ color: LINK }}>+ Follow</A>}
      </div>
      {post.kind === 'advice' && art ? (
        <div className="mt-2 px-3 text-[14px]">
          <p>Most people skip this. Don't. 👇</p>
          <A to={'/advice/' + post.article} go={go} className="mt-2 block border border-black/[0.08] bg-[#eef3f8] p-3 hover:underline"><div className="text-[14px] font-semibold">{art.title}</div><div className="text-[12px] text-black/60">rungs.jobs · {art.body.length + 2} min read</div></A>
        </div>
      ) : (
        <div className="mt-2 whitespace-pre-line px-3 text-[14px] leading-[1.45]">
          {long ? post.text.slice(0, 170).trimEnd() + '… ' : post.text}
          {long && <button className="text-black/60 hover:text-[#0a66c2] hover:underline" onClick={() => setOpen(true)}>see more</button>}
        </div>
      )}
      {news && <A to={'dailyledger.news/article/' + news.id} go={go} className="mx-3 mt-2 block border border-black/[0.08] bg-[#f6f6f6] p-3 hover:underline"><div className="text-[14px] font-semibold leading-snug">{news.headline}</div><div className="text-[12px] text-black/60">dailyledger.news</div></A>}
      {post.pic && photo(post.pic) && <img src={photo(post.pic)} alt="" className="mt-2 max-h-[340px] w-full object-cover" loading="lazy" />}
      {l && c && (
        <A to={'/jobs?id=' + l.id} go={go} className="flex items-center justify-between gap-3 border-y border-black/[0.08] bg-[#f3f6f8] px-3 py-2 hover:bg-[#e8eef3]">
          <div className="min-w-0"><div className="truncate text-[14px] font-semibold">{titleOf(l.titleId).title}</div><div className="text-[12px] text-black/60">{c.name} · {c.city} · {payLabel(l)}</div></div>
          <span className="shrink-0 rounded-full border px-3 py-1 text-[13px] font-semibold" style={{ borderColor: LINK, color: LINK }}>View job</span>
        </A>
      )}
      <div className="flex items-center justify-between px-3 py-1.5 text-[12px] text-black/60">
        <span className="flex items-center gap-1"><span className="flex -space-x-1"><span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#378fe9] text-white"><MdThumbUp size={10} /></span><span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#df704d] text-[9px] text-white">♥</span>{post.likes > 300 && <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#6dae4f] text-[9px] text-white">👏</span>}</span>{(post.likes + (liked ? 1 : 0)).toLocaleString()}</span>
        <span>{post.comments} comments · {Math.round(post.comments / 3)} reposts</span>
      </div>
      <div className="mx-3 flex border-t border-black/[0.08] py-1 text-[13.5px] font-semibold text-black/60">
        <button onClick={() => setLiked(!liked)} className={`flex flex-1 items-center justify-center gap-1.5 rounded py-2.5 hover:bg-black/[0.05] ${liked ? 'text-[#0a66c2]' : ''}`}>{liked ? <MdThumbUp size={18} /> : <MdOutlineThumbUp size={18} />} Like</button>
        {l ? <A to={'/apply/' + l.id} go={go} className="flex flex-1 items-center justify-center gap-1.5 rounded py-2.5 hover:bg-black/[0.05]"><MdSend size={17} /> Apply</A>
          : art ? <A to={'/advice/' + post.article} go={go} className="flex flex-1 items-center justify-center gap-1.5 rounded py-2.5 hover:bg-black/[0.05]"><MdMenuBook size={17} /> Read</A>
          : news ? <A to={'dailyledger.news/article/' + news.id} go={go} className="flex flex-1 items-center justify-center gap-1.5 rounded py-2.5 hover:bg-black/[0.05]"><MdMenuBook size={17} /> Read</A>
          : <A to="/advice" go={go} className="flex flex-1 items-center justify-center gap-1.5 rounded py-2.5 hover:bg-black/[0.05]"><MdMenuBook size={17} /> More advice</A>}
        {c && <A to={'/company/' + c.slug} go={go} className="flex flex-1 items-center justify-center gap-1.5 rounded py-2.5 hover:bg-black/[0.05]"><MdBusiness size={17} /> Company</A>}
      </div>
    </article>
  );
}

function FilterPill({ label, value, options, link, go }: { label: string; value: string; options: [string, string][]; link: (v: string) => string; go: (u: string) => void }) {
  const [open, setOpen] = useState(false);
  const active = value !== '' && value !== '0';
  const cur = options.find(([v]) => v === value)?.[1];
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className={`flex h-8 items-center gap-1 rounded-full border px-3 text-[14px] font-semibold ${active ? 'border-[#01754f] bg-[#01754f] text-white' : 'border-black/50 text-black/70 hover:border-black hover:bg-black/[0.04]'}`}>
        {active ? cur : label} <MdArrowDropDown size={20} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-9 z-20 w-56 rounded-lg border border-black/10 bg-white py-1 shadow-[0_4px_12px_rgba(0,0,0,0.15)]">
            {options.map(([v, l]) => <A key={v} to={link(v)} go={(u) => { setOpen(false); go(u); }} className={`flex items-center gap-2 px-3 py-1.5 text-[13.5px] hover:bg-black/[0.05] ${v === value ? 'font-semibold' : ''}`}><span className={`h-4 w-4 rounded-full border-2 ${v === value ? 'border-[#01754f] bg-[#01754f] shadow-[inset_0_0_0_2px_#fff]' : 'border-black/50'}`} />{l}</A>)}
          </div>
        </>
      )}
    </div>
  );
}

function Jobs({ g, p }: { g: GameState; p: SiteProps }) {
  const { query, go } = p;
  const q = (query.q ?? '').toLowerCase().trim();
  const pth = (query.path ?? '') as CareerPath | '';
  const stage = Number(query.stage ?? 0);
  const type = query.type ?? '';
  const sort = query.sort ?? 'match';
  const easy = query.easy === '1';
  const page = Math.max(1, Number(query.page ?? 1));
  const all = openListings(g, 'rungs');
  const list = useMemo(() => {
    let out = all.filter((l) => {
      const t = titleOf(l.titleId);
      const c = company(g, l.companyId);
      if (pth && t.path !== pth) return false;
      if (stage && t.stage !== stage) return false;
      if (type === 'part' && !t.partTime) return false;
      if (type === 'full' && t.partTime) return false;
      if (easy && c.formStyle !== 'quick') return false;
      if (q && !(`${t.title} ${c.name} ${l.keywords.join(' ')} ${PATH_NAMES[t.path]}`.toLowerCase().includes(q))) return false;
      return true;
    });
    if (sort === 'pay') out = out.sort((a, b) => b.pay - a.pay);
    else if (sort === 'new') out = out.sort((a, b) => b.postedDay - a.postedDay);
    else out = out.sort((a, b) => (a.tutorial ? -1 : 0) - (b.tutorial ? -1 : 0) || skillMatch(g, titleOf(b.titleId)) - skillMatch(g, titleOf(a.titleId)) || b.pay - a.pay);
    return out;
  }, [all, q, pth, stage, type, sort, easy, g]);
  const per = 12;
  const pages = Math.max(1, Math.ceil(list.length / per));
  const shown = list.slice((page - 1) * per, page * per);
  const sel = shown.find((l) => l.id === query.id) ?? (query.id ? g.listings.find((l) => l.id === query.id) : undefined) ?? shown[0];
  const link = (patch: Record<string, string | number>) => {
    const next: Record<string, string | number> = { q: query.q ?? '', path: pth, stage: stage || '', type, sort, easy: easy ? '1' : '', page: 1, ...patch };
    return '/jobs?' + Object.entries(next).filter(([, v]) => v !== '' && v !== 0 && v !== '0').map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');
  };
  return (
    <>
      <div className="sticky top-[52px] z-10 border-b border-black/[0.08] bg-white">
        <div className="mx-auto flex max-w-[1128px] flex-wrap items-center gap-2 px-4 py-2.5">
          <FilterPill label="Field" value={pth} options={[['', 'All fields'], ...PATHS.map((x) => [x, PATH_NAMES[x]] as [string, string])]} link={(v) => link({ path: v })} go={go} />
          <FilterPill label="Experience level" value={String(stage)} options={[['0', 'Any level'], ...STAGES.slice(0, 6).map((st, i) => [String(i + 1), st.name] as [string, string])]} link={(v) => link({ stage: v })} go={go} />
          <FilterPill label="Job type" value={type} options={[['', 'Any'], ['full', 'Full-time'], ['part', 'Part-time']]} link={(v) => link({ type: v })} go={go} />
          <A to={link({ easy: easy ? '' : '1' })} go={go} className={`flex h-8 items-center rounded-full border px-3 text-[14px] font-semibold ${easy ? 'border-[#01754f] bg-[#01754f] text-white' : 'border-black/50 text-black/70 hover:border-black hover:bg-black/[0.04]'}`}>Easy Apply</A>
          <div className="mx-1 h-6 w-px bg-black/15" />
          <FilterPill label="Sort by" value={sort === 'match' ? '' : sort} options={[['', 'Most relevant'], ['pay', 'Highest pay'], ['new', 'Most recent']]} link={(v) => link({ sort: v || 'match' })} go={go} />
          {(pth || stage || type || easy || q) && <A to="/jobs" go={go} className="ml-1 text-[14px] font-semibold text-black/60 hover:underline">Reset</A>}
        </div>
      </div>
      <div className="mx-auto grid max-w-[1128px] grid-cols-[minmax(0,430px)_minmax(0,1fr)] items-start px-4 py-4">
        <div className="overflow-hidden rounded-l-lg border border-black/[0.08] bg-white">
          <div className="px-3 py-3" style={{ background: '#0a66c2', color: '#fff' }}>
            <div className="text-[16px] font-semibold">{q ? `${query.q} in Port Halden` : pth ? `${PATH_NAMES[pth]} jobs` : 'Jobs in Port Halden'}</div>
            <div className="text-[12px] opacity-85">{list.length} results</div>
          </div>
          {shown.map((l) => <ListingRow key={l.id} g={g} l={l} go={go} href={link({ id: l.id, page })} selected={sel?.id === l.id} />)}
          {!shown.length && <div className="px-4 py-10 text-center text-[13.5px] text-black/60">No matching jobs found. Try removing a filter, or a broader word like “assistant”.</div>}
          {pages > 1 && (
            <div className="flex items-center justify-center gap-1 py-3 text-[14px]">
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => <A key={n} to={link({ page: n })} go={go} className={`flex h-8 min-w-8 items-center justify-center px-2 ${n === page ? 'bg-black/[0.08] font-semibold' : 'text-black/60 hover:bg-black/[0.05]'}`}>{n}</A>)}
            </div>
          )}
        </div>
        <div className="sticky top-[110px] min-h-[400px] rounded-r-lg border border-l-0 border-black/[0.08] bg-white">
          {sel ? <JobDetail g={g} l={sel} go={go} /> : <div className="p-10 text-center text-[14px] text-black/60">Select a job to see the details.</div>}
        </div>
      </div>
    </>
  );
}

function JobDetail({ g, l, go }: { g: GameState; l: JobListing; go: (u: string) => void }) {
  const t = titleOf(l.titleId);
  const c = company(g, l.companyId);
  const d = jobDescription(t, c);
  const applied = g.applications.find((a) => a.listingId === l.id);
  const closed = l.expiresDay < g.time.day;
  const m = match(g, t);
  const recruiter = personName(seeded(l.id, 'rec'));
  const easy = c.formStyle === 'quick';
  return (
    <div className="px-6 py-5">
      <div className="flex items-center gap-2 text-[13px]"><Logo g={g} id={c.id} size={26} /><A to={'/company/' + c.slug} go={go} className="font-semibold hover:underline">{c.name}</A></div>
      <A to={'/job/' + l.id} go={go} className="mt-2 block text-[22px] font-semibold leading-tight hover:underline">{t.title}</A>
      <div className="mt-1 text-[13px] text-black/60">{c.city}, Port Halden · {ago(g, l.postedDay)} · <span className={applicants(g, l) < 25 ? 'font-semibold text-[#057642]' : ''}>{applicants(g, l)} applicants</span></div>
      <div className="mt-3 space-y-1.5 text-[13.5px]">
        <div className="flex items-center gap-2"><MdWork size={20} className="text-black/60" /><span className="rounded bg-[#daebd1] px-1.5 text-[12.5px] font-semibold text-[#3b6a2d]">{payLabel(l)}</span><span className="rounded bg-black/[0.06] px-1.5 text-[12.5px]">{t.partTime ? 'Part-time' : 'Full-time'}</span><span className="rounded bg-black/[0.06] px-1.5 text-[12.5px]">{STAGES[t.stage - 1].name} level</span></div>
        <div className="flex items-center gap-2"><MdBusiness size={20} className="text-black/60" />{c.employees.toLocaleString()} employees · {c.sector}</div>
        <div className="flex items-center gap-2"><MdChecklist size={20} className="text-black/60" /><span>{m.hardMiss.length ? <span className="text-[#cc1016]">Missing: {m.hardMiss.map((r) => r.label).join(', ')}</span> : m.level === 'strong' ? 'Your profile matches the requirements' : m.level === 'fair' ? 'You match most of the requirements' : 'This is a stretch for your current skills'}</span></div>
      </div>
      <div className="mt-4 flex items-center gap-2">
        {applied ? <A to="/applications" go={go} className="rounded-full border-2 px-5 py-1.5 text-[15px] font-semibold" style={{ borderColor: LINK, color: LINK }}>Applied {fmtDate(applied.day)} · See status</A>
          : closed ? <span className="text-[14px] font-semibold text-black/60">No longer accepting applications</span>
          : <A to={'/apply/' + l.id} go={go} className="flex items-center gap-1 rounded-full px-5 py-2 text-[15px] font-semibold text-white" style={{ background: LINK }}>{easy && <MdBolt size={18} />}{easy ? 'Easy Apply' : 'Apply'}</A>}
        <A to={'/company/' + c.slug} go={go} className="rounded-full border px-4 py-1.5 text-[15px] font-semibold" style={{ borderColor: LINK, color: LINK }}>Company</A>
      </div>
      <div className="mt-5 border border-black/[0.08] p-3">
        <div className="text-[15px] font-semibold">Meet the hiring team</div>
        <div className="mt-2 flex items-center gap-2"><Avatar name={recruiter} size={40} /><div className="text-[13px] leading-tight"><div className="font-semibold">{recruiter}</div><div className="text-black/60">Talent Partner at {c.name}</div><div className="text-[12px] text-black/50">Job poster · usually replies in {seeded(l.id, 'rep').int(1, 5)} days</div></div></div>
      </div>
      <div className="mt-5 text-[14px] leading-[1.5]">
        <div className="mb-2 text-[18px] font-semibold">About the job</div>
        <p>{d.intro}</p>
        <div className="mb-1 mt-3 font-semibold">What you'll do</div>
        <ul className="list-disc space-y-0.5 pl-5">{d.duties.map((x) => <li key={x}>{x}</li>)}</ul>
        <div className="mb-1.5 mt-3 font-semibold">Requirements</div>
        <Requirements g={g} t={t} />
        <div className="mb-1 mt-3 font-semibold">Skills</div>
        <div className="text-[13.5px]">{l.keywords.join(', ')}</div>
        <div className="mt-3 text-[13px] text-black/60">{d.level}. Applications close {fmtDate(l.expiresDay)}.{l.test ? ' Includes a short skills test.' : ''}</div>
      </div>
    </div>
  );
}

function JobPage({ g, id, go }: { g: GameState; id: string; go: (u: string) => void }) {
  const l = g.listings.find((x) => x.id === id);
  if (!l) return <Wrap title="This job is no longer available"><div className="text-[14px]">The listing was removed or has expired. <A to="/jobs" go={go} className="font-semibold underline" style={{ color: LINK }}>Browse open jobs</A></div></Wrap>;
  const t = titleOf(l.titleId);
  const similar = openListings(g, 'rungs').filter((x) => x.id !== l.id && titleOf(x.titleId).path === t.path).slice(0, 5);
  return (
    <div className="mx-auto grid max-w-[1128px] grid-cols-[minmax(0,1fr)_300px] items-start gap-5 px-4 py-5">
      <div className={card}><JobDetail g={g} l={l} go={go} /></div>
      <aside className={`${card} sticky top-[64px] overflow-hidden`}>
        <div className="px-3 pt-3 text-[16px] font-semibold">People also viewed</div>
        <div className="mt-1">{similar.map((x) => <ListingRow key={x.id} g={g} l={x} go={go} />)}</div>
        {!similar.length && <div className="p-3 text-[13px] text-black/60">No similar jobs right now.</div>}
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
            <A key={c.id} to={'/company/' + c.slug} go={p.go} className="flex items-center gap-3 rounded-lg border border-black/[0.08] bg-white p-3.5 hover:bg-black/[0.02]">
              <Logo g={g} id={c.id} size={40} />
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
      <div className="rounded-lg border border-black/[0.08] bg-white p-6">
        <div className="flex items-center gap-4">
          <Logo g={g} id={c.id} size={64} />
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
          {jobs.length > 0 && <div className="overflow-hidden rounded-lg border border-black/[0.08]">{jobs.map((l) => <ListingRow key={l.id} g={g} l={l} go={go} />)}</div>}
          {!jobs.length && <div className="rounded-lg border border-dashed border-black/20 bg-white p-6 text-[13px] text-black/60">No open roles right now. Check back next week or look at their website.</div>}
        </div>
        <div className="space-y-2.5">
          <h2 className="text-[17px] font-bold">Employee reviews</h2>
          {reviews.map((rv, i) => (
            <div key={i} className="rounded-lg border border-black/[0.08] bg-white p-3 text-[12.5px]">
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
      <div className="overflow-hidden rounded-lg border border-black/[0.08] bg-white">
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
          <A key={slug} to={'/advice/' + slug} go={go} className="rounded-lg border border-black/[0.08] bg-white p-4 hover:bg-black/[0.02]">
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
      <div className="max-w-md rounded-lg border border-black/[0.08] bg-white p-5">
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
