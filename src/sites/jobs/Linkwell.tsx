import { useMemo, useState } from 'react';
import { Home, Briefcase, Users, Trophy, UserCircle, ThumbsUp, MessageSquare, Award, Sparkles, Send, Check } from 'lucide-react';
import { useGame } from '../../store/game';
import { useOS } from '../../store/os';
import type { SiteProps } from '../types';
import type { GameState } from '../../engine/types';
import { A, AuthBox, NotFound } from '../kit';
import { JOB_BY_ID, CERTS, STAGES } from '../../config/careers';
import { SKILLS, SKILL_IDS, PATH_NAMES } from '../../config/skills';
import { openListings, titleOf, company, playerStage, currentStage } from '../../engine/jobs';
import { netWorth } from '../../engine/progression';
import { fmtDate } from '../../engine/calendar';
import { seeded } from '../../engine/rng';
import { ApplyFlow, ApplicationsList, MatchBadge, Requirements, jobDescription, payLabel, ago } from './common';
import { Avatar } from '../../ui/common';

const C = '#2643c4';
const BG = '#eef1f7';

export function LinkwellSite(p: SiteProps) {
  const { path, go, session } = p;
  const g = useGame((s) => s.game!);
  const parts = path.split('/').filter(Boolean);
  if (!session) {
    return (
      <div className="min-h-full" style={{ background: BG }}>
        <Header p={p} />
        <div className="mx-auto grid max-w-[980px] grid-cols-[1fr_380px] items-center gap-10 px-8 py-14">
          <div>
            <h1 className="text-[38px] font-light leading-tight text-[#1b2240]">Your career, <b className="font-bold" style={{ color: C }}>well connected.</b></h1>
            <p className="mt-3 text-[15px] text-black/65">Linkwell is where Port Halden’s professionals share news, refer each other and find roles you won’t see on public job boards.</p>
            <ul className="mt-5 space-y-2 text-[14px]">
              {['Referral and headhunted roles from your network', 'A professional profile built from your real career', 'See how you rank against your peers'].map((x) => <li key={x} className="flex items-center gap-2"><Check size={16} style={{ color: C }} /> {x}</li>)}
            </ul>
          </div>
          <div className="rounded-2xl bg-white p-6 shadow-lg">
            <AuthBox p={p} brand="Linkwell" color={C} initial={g.siteAccounts['linkwell.net'] ? 'signin' : 'signup'} onSignedIn={() => go(path === '/' ? '/feed' : path)} />
          </div>
        </div>
      </div>
    );
  }
  let page;
  if (path === '/' || path === '/feed') page = <Feed g={g} go={go} />;
  else if (path === '/jobs') page = <Jobs g={g} go={go} />;
  else if (parts[0] === 'job' && parts[1]) page = <Job g={g} id={parts[1]} go={go} />;
  else if (parts[0] === 'apply' && parts[1]) page = <Apply g={g} id={parts[1]} go={go} />;
  else if (path === '/me') page = <Me g={g} go={go} />;
  else if (path === '/network') page = <Network g={g} />;
  else if (path === '/leaderboard') page = <Leaderboard g={g} />;
  else if (path === '/applications') page = <Shell><h1 className="mb-3 text-[20px] font-bold">Applications</h1><ApplicationsList go={go} color={C} jobUrl={(id) => '/job/' + id} /></Shell>;
  else page = <NotFound go={go} home="/feed" brand="Linkwell" color={C} />;
  return (
    <div className="min-h-full text-[#1b2240]" style={{ background: BG }}>
      <Header p={p} />
      {page}
    </div>
  );
}

function Header({ p }: { p: SiteProps }) {
  const { go, path, session } = p;
  const items: [string, string, typeof Home][] = [['/feed', 'Home', Home], ['/jobs', 'Jobs', Briefcase], ['/network', 'Network', Users], ['/leaderboard', 'Leaderboard', Trophy], ['/me', 'Me', UserCircle]];
  return (
    <header className="sticky top-0 z-10 flex items-center gap-6 border-b border-black/10 bg-white px-8 py-2">
      <A to={session ? '/feed' : '/'} go={go} className="flex items-center gap-1.5 text-[20px] font-bold" style={{ color: C }}>
        <svg width="24" height="24" viewBox="0 0 24 24"><circle cx="8" cy="12" r="5" fill="none" stroke={C} strokeWidth="2.6" /><circle cx="16" cy="12" r="5" fill="none" stroke="#18b4a6" strokeWidth="2.6" /></svg>
        linkwell
      </A>
      {session && (
        <nav className="ml-auto flex gap-1">
          {items.map(([to, l, Icon]) => (
            <A key={to} to={to} go={go} className={`flex w-[78px] flex-col items-center gap-0.5 border-b-2 py-1 text-[11.5px] ${path === to || (to === '/feed' && path === '/') ? 'border-[#2643c4] text-[#2643c4]' : 'border-transparent text-black/55 hover:text-black'}`}><Icon size={19} />{l}</A>
          ))}
          <button className="ml-3 self-center rounded-full border border-black/15 px-3 py-1 text-[12px]" onClick={() => { p.setSession(null); go('/'); }}>Sign out</button>
        </nav>
      )}
    </header>
  );
}

function Shell({ children, side }: { children: React.ReactNode; side?: React.ReactNode }) {
  return <div className={`mx-auto grid max-w-[1020px] gap-5 px-6 py-5 ${side ? 'grid-cols-[1fr_280px]' : ''}`}><div className="min-w-0">{children}</div>{side && <aside className="space-y-4">{side}</aside>}</div>;
}

const card = 'rounded-xl border border-black/10 bg-white';

function headline(g: GameState) {
  if (g.job) return `${JOB_BY_ID[g.job.titleId].title} at ${company(g, g.job.companyId).name}`;
  if (g.businesses.length) return `Founder, ${g.businesses[0].name}`;
  return 'Open to work';
}

function ProfileCard({ g, go }: { g: GameState; go: (u: string) => void }) {
  return (
    <div className={card + ' overflow-hidden'}>
      <div className="h-14" style={{ background: `linear-gradient(90deg, ${C}, #18b4a6)` }} />
      <div className="-mt-7 px-4 pb-4">
        <div className="rounded-full border-4 border-white inline-block"><Avatar name={g.character.name} size={56} /></div>
        <A to="/me" go={go} className="block text-[15px] font-bold hover:underline">{g.character.name}</A>
        <div className="text-[12.5px] text-black/60">{headline(g)}</div>
        <div className="mt-3 flex justify-between border-t border-black/10 pt-2 text-[12px]"><span className="text-black/60">Connections</span><b>{g.character.contacts}</b></div>
        <div className="flex justify-between text-[12px]"><span className="text-black/60">Career stage</span><b>{Math.max(playerStage(g), currentStage(g))}</b></div>
      </div>
    </div>
  );
}

interface Post { id: string; who: string; title: string; text: string; day: number; likes: number; color?: string }

function usePosts(g: GameState): Post[] {
  return useMemo(() => {
    const out: Post[] = [];
    for (const n of g.news.slice(-14)) if (['jobs', 'business', 'tech'].includes(n.category)) out.push({ id: n.id, who: 'The Daily Ledger', title: 'News · 41k followers', text: n.headline + ' — ' + n.body.slice(0, 140) + (n.body.length > 140 ? '…' : ''), day: n.day, likes: 20 + (n.id.length * 13) % 200 });
    const r = seeded(g.seed, 'lw', Math.floor(g.time.day / 3));
    const templ = ['Thrilled to share that I’ve started a new role! Grateful to everyone who helped.', 'Just passed my certification exam. Two months of evenings, worth it.', 'Hot take: the best career move is learning one skill really well.', 'We’re hiring! DM me if you know someone great.', 'Five years ago I was stacking shelves. Today I lead a team. Keep going.', 'Remember to read the terms before you sign anything. Learned that one the hard way.', 'Quarter closed. Proud of this team.'];
    for (const rv of g.rivals.slice(0, 7)) if (r.chance(0.45)) out.push({ id: 'p_' + rv.id + g.time.day, who: rv.name, title: rv.title, text: r.pick(templ), day: g.time.day - r.int(0, 2), likes: r.int(3, 140) });
    for (const e of g.log.filter((x) => x.kind === 'level' || x.kind === 'job').slice(-4)) out.push({ id: 'me_' + e.day + e.text, who: g.character.name, title: headline(g), text: e.text, day: e.day, likes: 4 + (e.text.length % 30), color: C });
    for (const x of ((g.flags.lwPosts as string) || '').split('|').filter(Boolean).slice(-5)) {
      const [d, ...t] = x.split(':');
      out.push({ id: 'mine_' + x, who: g.character.name, title: headline(g), text: t.join(':'), day: Number(d), likes: 2 + (x.length % 25), color: C });
    }
    return out.sort((a, b) => b.day - a.day).slice(0, 18);
  }, [g.news, g.rivals, g.log, g.flags.lwPosts, g.seed, g.time.day, g.character.name, g.job]); // eslint-disable-line react-hooks/exhaustive-deps
}

function Feed({ g, go }: { g: GameState; go: (u: string) => void }) {
  const act = useGame((s) => s.act);
  const posts = usePosts(g);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [draft, setDraft] = useState('');
  const lastPost = Number(g.flags.lwLastPost ?? -99);
  const post = () => {
    const text = draft.trim().slice(0, 240).replace(/\|/g, '/');
    if (!text) return;
    act((s) => {
      const list = ((s.flags.lwPosts as string) || '').split('|').filter(Boolean);
      list.push(`${s.time.day}:${text}`);
      s.flags.lwPosts = list.slice(-8).join('|');
      if (s.time.day - Number(s.flags.lwLastPost ?? -99) >= 7) s.character.contacts += 1;
      s.flags.lwLastPost = s.time.day;
    });
    setDraft('');
  };
  return (
    <Shell side={<>
      <ProfileCard g={g} go={go} />
      <div className={card + ' p-4 text-[12.5px]'}>
        <div className="mb-2 font-bold">Jobs for you</div>
        {openListings(g, 'linkwell').slice(0, 4).map((l) => <A key={l.id} to={'/job/' + l.id} go={go} className="block py-1 hover:underline"><b>{titleOf(l.titleId).title}</b><span className="text-black/55"> · {company(g, l.companyId).name}</span></A>)}
        {!openListings(g, 'linkwell').length && <div className="text-black/55">Network roles appear as you grow your network and reach career stage 3.</div>}
      </div>
    </>}>
      <div className={card + ' mb-4 p-4'}>
        <div className="flex gap-3">
          <Avatar name={g.character.name} size={40} />
          <textarea className="min-h-[60px] flex-1 resize-none rounded-lg border border-black/15 px-3 py-2 text-[13.5px] outline-none focus:border-[#2643c4]" placeholder="Share an update with your network…" value={draft} onChange={(e) => setDraft(e.target.value)} />
        </div>
        <div className="mt-2 flex items-center justify-between text-[12px] text-black/55">
          <span>{g.time.day - lastPost >= 7 ? 'Posting this week grows your network.' : 'You posted this week. Great.'}</span>
          <button className="flex items-center gap-1 rounded-full px-4 py-1.5 font-semibold text-white disabled:opacity-40" style={{ background: C }} disabled={!draft.trim()} onClick={post}><Send size={13} /> Post</button>
        </div>
      </div>
      <div className="space-y-3">
        {posts.map((x) => (
          <div key={x.id} className={card + ' p-4'}>
            <div className="flex items-center gap-2.5">
              <Avatar name={x.who} size={38} color={x.who === 'The Daily Ledger' ? '#111' : undefined} />
              <div><div className="text-[13.5px] font-bold">{x.who}</div><div className="text-[11.5px] text-black/55">{x.title} · {ago(g, x.day)}</div></div>
            </div>
            <div className="mt-2.5 text-[13.5px] leading-relaxed">{x.text}</div>
            <div className="mt-3 flex gap-5 border-t border-black/10 pt-2 text-[12.5px] text-black/60">
              <button className={`flex items-center gap-1.5 ${liked.has(x.id) ? 'font-semibold text-[#2643c4]' : 'hover:text-black'}`} onClick={() => setLiked((s) => new Set(s).add(x.id))}><ThumbsUp size={14} /> {x.likes + (liked.has(x.id) ? 1 : 0)}</button>
              <span className="flex items-center gap-1.5"><MessageSquare size={14} /> {(x.likes % 9)}</span>
            </div>
          </div>
        ))}
      </div>
    </Shell>
  );
}

function Jobs({ g, go }: { g: GameState; go: (u: string) => void }) {
  const list = openListings(g, 'linkwell').sort((a, b) => Number(!!b.headhunter) - Number(!!a.headhunter) || Number(!!b.referral) - Number(!!a.referral) || b.pay - a.pay);
  return (
    <Shell side={<div className={card + ' p-4 text-[12.5px] leading-relaxed'}><div className="mb-1 flex items-center gap-1.5 font-bold"><Sparkles size={14} style={{ color: C }} /> Why network roles?</div>Referral roles skip the pile: they get far more interviews. They appear when your connections grow (8+) and as you climb. Headhunters call at stage 5.</div>}>
      <h1 className="mb-3 text-[20px] font-bold">Jobs in your network</h1>
      <div className="space-y-2.5">
        {list.map((l) => {
          const t = titleOf(l.titleId);
          const c = company(g, l.companyId);
          return (
            <A key={l.id} to={'/job/' + l.id} go={go} className={card + ' flex items-center gap-3 p-4 hover:border-[#2643c4]/40'}>
              <div className="flex h-11 w-11 items-center justify-center rounded-lg font-bold text-white" style={{ background: c.color }}>{c.name[0]}</div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 font-bold">{t.title}{l.headhunter && <span className="rounded bg-[#fff1d6] px-1.5 text-[10.5px] font-bold text-[#8a5a00]">HEADHUNTED</span>}{l.referral && <span className="rounded bg-[#e3ebff] px-1.5 text-[10.5px] font-bold text-[#2643c4]">REFERRAL</span>}</div>
                <div className="text-[12.5px] text-black/60">{c.name} · {payLabel(l)}</div>
              </div>
              <MatchBadge g={g} t={t} />
            </A>
          );
        })}
        {!list.length && <div className={card + ' p-8 text-center text-[13.5px] text-black/60'}>No network roles yet. Grow your connections and keep climbing: senior and referred roles show up here.</div>}
      </div>
    </Shell>
  );
}

function Job({ g, id, go }: { g: GameState; id: string; go: (u: string) => void }) {
  const l = g.listings.find((x) => x.id === id);
  if (!l) return <Shell><div className={card + ' p-8 text-center'}>This job is no longer open. <A to="/jobs" go={go} className="font-semibold underline" style={{ color: C }}>See jobs</A></div></Shell>;
  const t = titleOf(l.titleId);
  const c = company(g, l.companyId);
  const d = jobDescription(t, c);
  const applied = g.applications.some((a) => a.listingId === l.id);
  return (
    <Shell>
      <div className={card + ' p-6'}>
        <div className="text-[22px] font-bold">{t.title}</div>
        <div className="text-[13.5px] text-black/60">{c.name} · {c.city} · {payLabel(l)}</div>
        <div className="mt-4 space-y-3 text-[13.5px] leading-relaxed">
          <p>{d.intro}</p>
          <ul className="list-disc pl-5">{d.duties.map((x) => <li key={x}>{x}</li>)}</ul>
          <Requirements g={g} t={t} />
        </div>
        <div className="mt-5">{applied ? <A to="/applications" go={go} className="font-semibold underline" style={{ color: C }}>You applied. Track it here.</A> : l.expiresDay < g.time.day ? <span className="text-black/60">Closed.</span> : <A to={'/apply/' + l.id} go={go} className="rounded-full px-5 py-2 text-[13.5px] font-semibold text-white" style={{ background: C }}>Easy apply</A>}</div>
      </div>
    </Shell>
  );
}

function Apply({ g, id, go }: { g: GameState; id: string; go: (u: string) => void }) {
  const l = g.listings.find((x) => x.id === id);
  if (!l || l.expiresDay < g.time.day) return <Shell><div className={card + ' p-8 text-center'}>This job has closed.</div></Shell>;
  return <Shell><h1 className="mb-3 text-[20px] font-bold">Easy apply · {titleOf(l.titleId).title}</h1><ApplyFlow listing={l} style={l.test ? 'full' : 'quick'} color={C} go={go} appsUrl="/applications" brand="Linkwell" /></Shell>;
}

function Me({ g, go }: { g: GameState; go: (u: string) => void }) {
  const open = useOS((s) => s.open);
  const top = [...SKILL_IDS].sort((a, b) => g.skills[b].level - g.skills[a].level).slice(0, 6);
  const career = [...g.career].reverse();
  return (
    <Shell side={<ProfileCard g={g} go={go} />}>
      <div className={card + ' overflow-hidden'}>
        <div className="h-24" style={{ background: `linear-gradient(90deg, ${C}, #18b4a6)` }} />
        <div className="-mt-10 px-6 pb-5">
          <div className="inline-block rounded-full border-4 border-white"><Avatar name={g.character.name} size={80} /></div>
          <div className="text-[22px] font-bold">{g.character.name}</div>
          <div className="text-[14px] text-black/70">{headline(g)}</div>
          <div className="mt-1 text-[12.5px] text-black/55">Port Halden · {g.character.contacts} connections · stage {Math.max(playerStage(g), currentStage(g))}, {STAGES[Math.max(playerStage(g), currentStage(g)) - 1].name}</div>
          <button className="mt-3 rounded-full border px-4 py-1.5 text-[12.5px] font-semibold" style={{ borderColor: C, color: C }} onClick={() => open('resume')}>Update resume</button>
        </div>
      </div>
      <div className={card + ' mt-4 p-5'}>
        <div className="mb-2 font-bold">Experience</div>
        {g.job && <Exp title={JOB_BY_ID[g.job.titleId].title} co={company(g, g.job.companyId).name} when={`${fmtDate(g.job.startDay, true)} – present`} color={company(g, g.job.companyId).color} />}
        {career.map((c, i) => { const co = g.companies.find((x) => x.id === c.companyId); return <Exp key={i} title={JOB_BY_ID[c.titleId]?.title ?? 'Role'} co={co?.name ?? ''} when={`${c.startDay > 0 ? fmtDate(c.startDay, true) : 'Earlier'} – ${fmtDate(c.endDay, true)} · ${c.reason}`} color={co?.color ?? '#999'} />; })}
        {!g.job && !career.length && <div className="text-[13px] text-black/55">No experience yet. Your first job will appear here.</div>}
      </div>
      <div className={card + ' mt-4 p-5'}>
        <div className="mb-2 font-bold">Skills</div>
        {top.map((k) => <div key={k} className="flex items-center justify-between border-b border-black/5 py-1.5 text-[13px]"><span>{SKILLS[k].name}</span><span className="text-black/55">Level {g.skills[k].level} · {Math.max(0, g.skills[k].level * 3 - 2)} endorsements</span></div>)}
      </div>
      <div className={card + ' mt-4 p-5'}>
        <div className="mb-2 font-bold">Licenses & certifications</div>
        {g.certificates.map((c) => <div key={c} className="flex items-center gap-2 py-1 text-[13px]"><Award size={15} style={{ color: C }} /> {CERTS[c]?.name} <span className="text-black/50">· {CERTS[c]?.issuer}</span></div>)}
        {!g.certificates.length && <div className="text-[13px] text-black/55">None yet. Apex Certification courses unlock senior roles.</div>}
      </div>
    </Shell>
  );
}

function Exp({ title, co, when, color }: { title: string; co: string; when: string; color: string }) {
  return <div className="flex gap-3 border-b border-black/5 py-2.5 last:border-0"><div className="flex h-10 w-10 items-center justify-center rounded-md font-bold text-white" style={{ background: color }}>{co[0]}</div><div><div className="text-[13.5px] font-semibold">{title}</div><div className="text-[12.5px] text-black/60">{co}</div><div className="text-[12px] text-black/45">{when}</div></div></div>;
}

function Network({ g }: { g: GameState }) {
  const act = useGame((s) => s.act);
  const people = [
    ...g.npcs.filter((n) => ['friend', 'mentor', 'rival', 'boss'].includes(n.role) && !(n.role === 'boss' && !g.job) && !(n.role === 'mentor' && n.story === 0)).map((n) => ({ id: n.id, name: n.name, title: n.role === 'friend' ? 'Musician · Eastgate' : n.role === 'mentor' ? 'Advisor and board member' : n.role === 'boss' ? `Manager at ${g.job ? company(g, g.job.companyId).name : ''}` : 'Junior Analyst, Vantor Dynamics' })),
    ...g.rivals.filter((r) => r.id !== 'rival').map((r) => ({ id: r.id, name: r.name, title: r.title })),
  ];
  const connected = (id: string) => !!g.flags['lw_conn_' + id];
  return (
    <Shell>
      <h1 className="mb-1 text-[20px] font-bold">People you may know</h1>
      <div className="mb-3 text-[13px] text-black/60">Each connection grows your network. Bigger networks bring referrals.</div>
      <div className="grid grid-cols-3 gap-3">
        {people.map((x) => (
          <div key={x.id} className={card + ' flex flex-col items-center p-4 text-center'}>
            <Avatar name={x.name} size={56} />
            <div className="mt-2 text-[13.5px] font-bold">{x.name}</div>
            <div className="min-h-[32px] text-[12px] text-black/55">{x.title}</div>
            <button disabled={connected(x.id)} className="mt-2 w-full rounded-full border py-1.5 text-[12.5px] font-semibold disabled:border-black/10 disabled:text-black/40" style={connected(x.id) ? undefined : { borderColor: C, color: C }} onClick={() => act((s) => { if (!s.flags['lw_conn_' + x.id]) { s.flags['lw_conn_' + x.id] = true; s.character.contacts += 1; } })}>{connected(x.id) ? 'Connected' : 'Connect'}</button>
          </div>
        ))}
      </div>
    </Shell>
  );
}

function Leaderboard({ g }: { g: GameState }) {
  const me = Math.round(netWorth(g));
  const rows = [...g.rivals.map((r) => ({ name: r.name, title: r.title, nw: r.netWorth, me: false })), { name: g.character.name + ' (you)', title: headline(g), nw: me, me: true }].sort((a, b) => b.nw - a.nw);
  return (
    <Shell>
      <h1 className="mb-1 text-[20px] font-bold">Class of Port Halden: net worth</h1>
      <div className="mb-3 text-[13px] text-black/60">Members who opted in to share. Updated daily.</div>
      <div className={card + ' overflow-hidden'}>
        {rows.map((r, i) => (
          <div key={r.name} className={`flex items-center gap-3 border-b border-black/5 px-4 py-2.5 ${r.me ? 'bg-[#e9edff]' : ''}`}>
            <div className={`w-7 text-center text-[14px] font-bold ${i < 3 ? 'text-[#c58a00]' : 'text-black/40'}`}>{i + 1}</div>
            <Avatar name={r.name} size={32} />
            <div className="flex-1"><div className={`text-[13.5px] ${r.me ? 'font-bold' : 'font-semibold'}`}>{r.name}</div><div className="text-[12px] text-black/55">{r.title}</div></div>
            <div className={`text-[14px] font-bold ${r.nw < 0 ? 'text-[#b42323]' : ''}`}>{r.nw < 0 ? '−' : ''}${Math.abs(r.nw).toLocaleString()}</div>
          </div>
        ))}
      </div>
      <div className="mt-2 text-[12px] text-black/50">Paths represented: {Object.values(PATH_NAMES).join(', ')}.</div>
    </Shell>
  );
}
