import { useMemo, useState, type ReactNode } from 'react';
import { MessageSquare, Pin, Trophy, ChevronRight, Eye, Lock, KeyRound, CheckCircle2, ScrollText } from 'lucide-react';
import { useGame } from '../../store/game';
import type { SiteProps } from '../types';
import type { GameState } from '../../engine/types';
import { A, AuthBox, NotFound, usd } from '../kit';
import { FORUM_CATEGORIES, REGULARS, forumReply, forumNewThread, forumUser, isVisible, backroomLogin, solvePuzzle, PUZZLES, FORUM_POSTS_PER_DAY } from '../../engine/forum';
import { netWorth } from '../../engine/progression';
import { fmtDate } from '../../engine/calendar';
import { seededThreads, BACKROOM_THREADS, type SeedThread } from './content';
import { sfx } from '../../os/sound';

const C = { bg: '#f3f1ec', card: '#ffffff', ink: '#1f2430', muted: '#6b7280', line: '#e3dfd6', head: '#1d2a44', accent: '#f08c2e' };

interface ThreadView { id: string; cat: string; title: string; pinned?: boolean; replies: number; views: number; author: string; mine?: boolean; lastAgo: number }

function ago(n: number) {
  if (n <= 0) return 'today';
  if (n === 1) return 'yesterday';
  if (n < 14) return `${n} days ago`;
  if (n < 60) return `${Math.round(n / 7)} weeks ago`;
  if (n < 720) return `${Math.round(n / 30)} months ago`;
  return `${Math.round(n / 360)} years ago`;
}

function Logo() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden>
      <rect width="30" height="30" rx="7" fill={C.accent} />
      <path d="M10 6v18M20 6v18M10 10h10M10 15h10M10 20h10" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function Avatar({ name, size = 34 }: { name: string; size?: number }) {
  const color = REGULARS[name]?.color ?? '#475569';
  return <div className="grid shrink-0 place-items-center rounded-full font-bold text-white" style={{ width: size, height: size, background: color, fontSize: size * 0.4 }}>{name[0].toUpperCase()}</div>;
}

function useThreads(g: GameState) {
  return useMemo(() => {
    const seeds = seededThreads(g);
    const mineCounts: Record<string, number> = {};
    const lastMine: Record<string, number> = {};
    for (const p of g.forum.posts) {
      if (!isVisible(g, p)) continue;
      mineCounts[p.thread] = (mineCounts[p.thread] ?? 0) + 1;
      lastMine[p.thread] = Math.max(lastMine[p.thread] ?? -1e9, p.day);
    }
    const out: ThreadView[] = seeds.map((t) => ({
      id: t.id, cat: t.cat, title: t.title, pinned: t.pinned, views: t.views, author: t.posts[0].author,
      replies: t.replies + (mineCounts[t.id] ?? 0),
      lastAgo: Math.min(...t.posts.map((p) => p.ago), lastMine[t.id] !== undefined ? g.time.day - lastMine[t.id] : 1e9),
    }));
    for (const t of g.forum.threads) {
      out.push({ id: t.id, cat: t.cat, title: t.title, views: 3 + (mineCounts[t.id] ?? 0) * 14, author: forumUser(g) ?? 'you', mine: true, replies: Math.max(0, (mineCounts[t.id] ?? 1) - 1), lastAgo: lastMine[t.id] !== undefined ? g.time.day - lastMine[t.id] : 0 });
    }
    return { seeds, list: out };
  }, [g]);
}

export function LadderboardsSite(p: SiteProps) {
  const g = useGame((s) => s.game)!;
  const hide = g.settings.hideGambling;
  const user = p.session && forumUser(g) === p.session ? p.session : null;
  const { seeds, list } = useThreads(g);
  const cats = FORUM_CATEGORIES.filter((c) => !(hide && 'gambling' in c && c.gambling));
  const visible = list.filter((t) => cats.some((c) => c.id === t.cat));
  const parts = p.path.split('/').filter(Boolean);
  let page: ReactNode;
  if (p.path === '/') page = <Index p={p} cats={cats} threads={visible} />;
  else if (parts[0] === 'c' && parts[1] && cats.some((c) => c.id === parts[1])) page = <Category p={p} cat={parts[1]} threads={visible.filter((t) => t.cat === parts[1])} user={user} />;
  else if (parts[0] === 't' && parts[1] && visible.some((t) => t.id === parts[1])) page = <Thread p={p} g={g} id={parts[1]} seed={seeds.find((x) => x.id === parts[1])} user={user} />;
  else if (parts[0] === 't' && parts[1] && hide && list.some((t) => t.id === parts[1])) page = <div className="p-10 text-center text-[14px]" style={{ color: C.muted }}>This thread is in a category hidden by your settings (gambling content is turned off).</div>;
  else if (p.path === '/leaderboard') page = <Leaderboard g={g} user={user} />;
  else if (parts[0] === 'u' && parts[1]) page = <Member p={p} g={g} name={decodeURIComponent(parts[1])} seeds={seeds} />;
  else if (p.path === '/signin') page = <div className="mx-auto max-w-[420px] py-10"><AuthBox p={p} brand="Ladderboards" color={C.accent} onSignedIn={() => p.go('/')} /></div>;
  else if (p.path === '/rules') page = <Rules />;
  else page = <NotFound go={p.go} home="/" brand="Ladderboards" color={C.accent} />;
  return (
    <div className="min-h-full" style={{ background: C.bg, color: C.ink }}>
      <header style={{ background: C.head }} className="text-white">
        <div className="mx-auto flex max-w-[980px] items-center gap-3 px-5 py-3">
          <A to="/" go={p.go} className="flex items-center gap-2"><Logo /><span className="text-[19px] font-bold tracking-tight">ladderboards</span></A>
          <nav className="ml-6 flex gap-4 text-[13px] opacity-90">
            <A to="/" go={p.go}>Forums</A>
            <A to="/leaderboard" go={p.go}>Leaderboard</A>
            <A to="/rules" go={p.go}>Rules</A>
          </nav>
          <div className="ml-auto text-[13px]">
            {user ? <span className="flex items-center gap-2"><Avatar name={user} size={24} /> {user} <button className="ml-2 underline opacity-80" onClick={() => p.setSession(null)}>Sign out</button></span> : <A to="/signin" go={p.go} className="rounded-md px-3 py-1.5 font-semibold" style={{ background: C.accent }}>Sign in</A>}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[980px] px-5 py-6">{page}</main>
      <footer className="mx-auto max-w-[980px] px-5 pb-8 text-[11.5px]" style={{ color: C.muted }}>Ladderboards is a community forum for Port Halden. Never post passwords or account details. · <A to="/rules" go={p.go} className="underline">Rules</A></footer>
    </div>
  );
}

function ThreadRow({ p, t }: { p: SiteProps; t: ThreadView }) {
  return (
    <A to={`/t/${t.id}`} go={p.go} className="flex items-center gap-3 border-t px-4 py-3 hover:bg-black/[0.02]" style={{ borderColor: C.line }}>
      <Avatar name={t.author} size={30} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-[14px] font-semibold">{t.pinned && <Pin size={13} style={{ color: C.accent }} />}<span className="truncate">{t.title}</span>{t.mine && <span className="rounded px-1.5 text-[10px] font-bold text-white" style={{ background: C.accent }}>YOURS</span>}</div>
        <div className="text-[12px]" style={{ color: C.muted }}>by {t.author} · last post {ago(t.lastAgo)}</div>
      </div>
      <div className="w-20 text-right text-[12px]" style={{ color: C.muted }}><div className="font-semibold" style={{ color: C.ink }}>{t.replies}</div>replies</div>
      <div className="w-20 text-right text-[12px]" style={{ color: C.muted }}><div className="font-semibold" style={{ color: C.ink }}>{t.views.toLocaleString()}</div>views</div>
    </A>
  );
}

function Index({ p, cats, threads }: { p: SiteProps; cats: readonly (typeof FORUM_CATEGORIES)[number][]; threads: ThreadView[] }) {
  const recent = [...threads].sort((a, b) => a.lastAgo - b.lastAgo).slice(0, 6);
  return (
    <div className="grid grid-cols-[1fr_260px] gap-5">
      <div>
        <h1 className="mb-3 text-[22px] font-bold">Forums</h1>
        <div className="overflow-hidden rounded-xl border" style={{ background: C.card, borderColor: C.line }}>
          {cats.map((c, i) => {
            const ts = threads.filter((t) => t.cat === c.id);
            const last = [...ts].sort((a, b) => a.lastAgo - b.lastAgo)[0];
            return (
              <A key={c.id} to={`/c/${c.id}`} go={p.go} className={`flex items-center gap-3 px-4 py-3.5 hover:bg-black/[0.02] ${i ? 'border-t' : ''}`} style={{ borderColor: C.line }}>
                <div className="grid h-9 w-9 place-items-center rounded-lg text-white" style={{ background: C.head }}><MessageSquare size={17} /></div>
                <div className="flex-1"><div className="text-[15px] font-semibold">{c.name}</div><div className="text-[12.5px]" style={{ color: C.muted }}>{c.desc}</div></div>
                <div className="w-52 text-right text-[12px]" style={{ color: C.muted }}>{ts.length} threads{last && <div className="truncate" style={{ color: C.ink }}>{last.title}</div>}</div>
                <ChevronRight size={16} style={{ color: C.muted }} />
              </A>
            );
          })}
        </div>
      </div>
      <aside className="space-y-4">
        <div className="rounded-xl border p-4" style={{ background: C.card, borderColor: C.line }}>
          <div className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold"><Trophy size={14} style={{ color: C.accent }} /> Leaderboard</div>
          <div className="text-[12.5px]" style={{ color: C.muted }}>See where your net worth ranks against other members.</div>
          <A to="/leaderboard" go={p.go} className="mt-2 inline-block text-[12.5px] font-semibold underline" style={{ color: C.accent }}>View rankings</A>
        </div>
        <div className="rounded-xl border p-4" style={{ background: C.card, borderColor: C.line }}>
          <div className="mb-2 text-[13px] font-semibold">Recently active</div>
          <ul className="space-y-2">{recent.map((t) => <li key={t.id}><A to={`/t/${t.id}`} go={p.go} className="block text-[12.5px] leading-snug hover:underline">{t.title}</A><div className="text-[11px]" style={{ color: C.muted }}>{ago(t.lastAgo)}</div></li>)}</ul>
        </div>
      </aside>
    </div>
  );
}

function Category({ p, cat, threads, user }: { p: SiteProps; cat: string; threads: ThreadView[]; user: string | null }) {
  const act = useGame((s) => s.act);
  const c = FORUM_CATEGORIES.find((x) => x.id === cat)!;
  const [composing, setComposing] = useState(false);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const sorted = [...threads].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || a.lastAgo - b.lastAgo);
  const submit = () => {
    const r = act((s) => forumNewThread(s, cat, title, text), { quiet: true });
    setMsg({ ok: r.ok, text: r.message });
    sfx(r.ok ? 'good' : 'bad');
    if (r.ok && r.data?.id) p.go(`/t/${String(r.data.id)}`);
  };
  return (
    <div>
      <div className="mb-1 text-[12.5px]" style={{ color: C.muted }}><A to="/" go={p.go} className="hover:underline">Forums</A> › {c.name}</div>
      <div className="mb-3 flex items-end justify-between">
        <div><h1 className="text-[22px] font-bold">{c.name}</h1><div className="text-[13px]" style={{ color: C.muted }}>{c.desc}</div></div>
        {user ? <button className="rounded-md px-3 py-2 text-[13px] font-semibold text-white" style={{ background: C.accent }} onClick={() => setComposing(!composing)}>New thread</button> : <A to="/signin" go={p.go} className="rounded-md border px-3 py-2 text-[13px] font-semibold" style={{ borderColor: C.line }}>Sign in to post</A>}
      </div>
      {composing && user && (
        <div className="mb-4 rounded-xl border p-4" style={{ background: C.card, borderColor: C.line }}>
          <input aria-label="Thread title" className="mb-2 w-full rounded-md border px-3 py-2 text-[14px] outline-none" style={{ borderColor: C.line }} placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <textarea aria-label="Thread text" className="h-28 w-full rounded-md border px-3 py-2 text-[13.5px] outline-none" style={{ borderColor: C.line }} placeholder="What would you like to ask or share?" value={text} onChange={(e) => setText(e.target.value)} />
          {msg && !msg.ok && <div className="mt-1 text-[12.5px] text-red-600">{msg.text}</div>}
          <div className="mt-2 flex justify-end"><button className="rounded-md px-3 py-2 text-[13px] font-semibold text-white" style={{ background: C.head }} onClick={submit}>Post thread</button></div>
        </div>
      )}
      <div className="overflow-hidden rounded-xl border" style={{ background: C.card, borderColor: C.line }}>
        <div className="px-4 py-2 text-[11.5px] font-semibold uppercase tracking-wide" style={{ color: C.muted }}>{threads.length} threads</div>
        {sorted.map((t) => <ThreadRow key={t.id} p={p} t={t} />)}
      </div>
    </div>
  );
}

function Post({ p, author, text, when, mine }: { p: SiteProps; author: string; text: string; when: string; mine?: boolean }) {
  return (
    <div className="flex gap-3 border-t px-4 py-4" style={{ borderColor: C.line, background: mine ? '#fff8ef' : undefined }}>
      <div className="w-28 shrink-0 text-center">
        <div className="flex justify-center"><Avatar name={author} size={40} /></div>
        <A to={`/u/${encodeURIComponent(author)}`} go={p.go} className="mt-1 block truncate text-[12.5px] font-semibold hover:underline">{author}</A>
        <div className="text-[11px]" style={{ color: C.muted }}>{mine ? 'You' : REGULARS[author]?.title ?? 'Member'}</div>
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1 text-[11.5px]" style={{ color: C.muted }}>{when}</div>
        <div className="whitespace-pre-wrap text-[13.5px] leading-relaxed">{text}</div>
      </div>
    </div>
  );
}

function Thread({ p, g, id, seed, user }: { p: SiteProps; g: GameState; id: string; seed?: SeedThread; user: string | null }) {
  const act = useGame((s) => s.act);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const own = g.forum.threads.find((t) => t.id === id);
  const title = seed?.title ?? own?.title ?? '';
  const cat = FORUM_CATEGORIES.find((c) => c.id === (seed?.cat ?? own?.cat));
  const extra = g.forum.posts.filter((x) => x.thread === id && isVisible(g, x));
  const pending = g.forum.posts.some((x) => x.thread === id && !isVisible(g, x));
  const today = g.forum.posts.filter((x) => x.mine && x.day === g.time.day).length;
  const send = () => {
    const r = act((s) => forumReply(s, id, text), { quiet: true });
    setMsg({ ok: r.ok, text: r.message });
    sfx(r.ok ? 'good' : 'bad');
    if (r.ok) setText('');
  };
  return (
    <div>
      <div className="mb-1 text-[12.5px]" style={{ color: C.muted }}><A to="/" go={p.go} className="hover:underline">Forums</A> › {cat && <A to={`/c/${cat.id}`} go={p.go} className="hover:underline">{cat.name}</A>}</div>
      <h1 className="mb-3 text-[22px] font-bold">{title}</h1>
      <div className="overflow-hidden rounded-xl border" style={{ background: C.card, borderColor: C.line }}>
        {seed && seed.replies > seed.posts.length - 1 && <div className="px-4 py-2 text-[11.5px]" style={{ color: C.muted }}>Showing the most helpful posts of {seed.replies + 1}.</div>}
        {seed?.posts.map((x, i) => <Post key={i} p={p} author={x.author} text={x.text} when={ago(x.ago)} />)}
        {extra.map((x) => <Post key={x.id} p={p} author={x.author} text={x.text} when={x.day === g.time.day ? `today at ${String(Math.floor(x.minute / 60)).padStart(2, '0')}:${String(x.minute % 60).padStart(2, '0')}` : fmtDate(x.day)} mine={x.mine} />)}
      </div>
      {pending && <div className="mt-2 text-[12px]" style={{ color: C.muted }}>Someone is typing a reply…</div>}
      <div className="mt-4 rounded-xl border p-4" style={{ background: C.card, borderColor: C.line }}>
        {user ? (
          <>
            <textarea aria-label="Your reply" className="h-24 w-full rounded-md border px-3 py-2 text-[13.5px] outline-none" style={{ borderColor: C.line }} placeholder="Ask a question or share what worked for you" value={text} onChange={(e) => setText(e.target.value)} />
            {msg && <div className={`mt-1 text-[12.5px] ${msg.ok ? 'text-green-700' : 'text-red-600'}`}>{msg.text}</div>}
            <div className="mt-2 flex items-center justify-between"><span className="text-[11.5px]" style={{ color: C.muted }}>{FORUM_POSTS_PER_DAY - today} posts left today. Never post passwords.</span><button className="rounded-md px-3 py-2 text-[13px] font-semibold text-white" style={{ background: C.head }} onClick={send}>Post reply</button></div>
          </>
        ) : <div className="text-[13px]"><A to="/signin" go={p.go} className="font-semibold underline" style={{ color: C.accent }}>Sign in or create an account</A> to reply. Regulars usually answer questions within the hour.</div>}
      </div>
    </div>
  );
}

function Leaderboard({ g, user }: { g: GameState; user: string | null }) {
  const mine = netWorth(g);
  const hist = g.netWorthHistory;
  const weekAgo = [...hist].reverse().find((h) => h.day <= g.time.day - 7)?.value ?? hist[0]?.value ?? mine;
  const rows = [
    ...g.rivals.map((r) => ({ id: r.id, name: r.id === 'rival' ? 'jthorne' : r.name.toLowerCase().replace(/[^a-z]+/g, '_'), title: r.title, nw: r.netWorth, week: Math.round(r.growth * 7 * (1 + g.time.day / 120)), you: false })),
    { id: 'you', name: user ?? 'you', title: 'That’s you', nw: Math.round(mine), week: Math.round(mine - weekAgo), you: true },
  ].sort((a, b) => b.nw - a.nw);
  const rank = rows.findIndex((r) => r.you) + 1;
  return (
    <div>
      <h1 className="text-[22px] font-bold">Net worth leaderboard</h1>
      <div className="mb-3 text-[13px]" style={{ color: C.muted }}>Members who share their numbers. Updated daily. You are <b style={{ color: C.ink }}>#{rank}</b> of {rows.length}.</div>
      <div className="overflow-hidden rounded-xl border" style={{ background: C.card, borderColor: C.line }}>
        <table className="w-full text-[13px]">
          <thead><tr className="text-left text-[11px] uppercase tracking-wide" style={{ color: C.muted }}><th className="px-4 py-2 w-12">#</th><th>Member</th><th>Works as</th><th className="text-right">Net worth</th><th className="px-4 text-right">This week</th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id} className="border-t" style={{ borderColor: C.line, background: r.you ? '#fff4e5' : undefined }}>
                <td className="px-4 py-2 font-semibold">{i + 1}</td>
                <td className="py-2"><span className="flex items-center gap-2"><Avatar name={r.name} size={24} /><b>{r.name}</b>{r.id === 'rival' && <span className="rounded bg-red-100 px-1.5 text-[10px] font-bold text-red-700">RIVAL</span>}</span></td>
                <td style={{ color: C.muted }}>{r.title}</td>
                <td className="text-right font-semibold tabular-nums">{usd(r.nw)}</td>
                <td className="px-4 text-right tabular-nums" style={{ color: r.week >= 0 ? '#15803d' : '#b91c1c' }}>{usd(r.week, true)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 text-[11.5px]" style={{ color: C.muted }}>Your own row uses your real net worth, including any casino results. Career milestones ignore gambling winnings.</div>
    </div>
  );
}

function Member({ p, g, name, seeds }: { p: SiteProps; g: GameState; name: string; seeds: SeedThread[] }) {
  const reg = REGULARS[name];
  const isMe = forumUser(g) === name;
  const threads = seeds.filter((t) => t.posts.some((x) => x.author === name));
  const myPosts = isMe ? g.forum.posts.filter((x) => x.mine && isVisible(g, x)) : g.forum.posts.filter((x) => x.author === name && isVisible(g, x));
  if (!reg && !isMe) return <NotFound go={p.go} home="/" brand="Ladderboards" color={C.accent} />;
  return (
    <div className="rounded-xl border p-5" style={{ background: C.card, borderColor: C.line }}>
      <div className="flex items-center gap-4"><Avatar name={name} size={56} /><div><div className="text-[20px] font-bold">{name}</div><div className="text-[13px]" style={{ color: C.muted }}>{isMe ? 'Member (you)' : reg.title} · {threads.length + myPosts.length} posts</div></div></div>
      <div className="mt-4 text-[13px] font-semibold">Active in</div>
      <ul className="mt-1 space-y-1 text-[13px]">
        {threads.map((t) => <li key={t.id}><A to={`/t/${t.id}`} go={p.go} className="hover:underline">{t.title}</A></li>)}
        {[...new Set(myPosts.map((x) => x.thread))].map((tid) => {
          const t = seeds.find((x) => x.id === tid)?.title ?? g.forum.threads.find((x) => x.id === tid)?.title;
          return t ? <li key={tid}><A to={`/t/${tid}`} go={p.go} className="hover:underline">{t}</A></li> : null;
        })}
        {!threads.length && !myPosts.length && <li style={{ color: C.muted }}>No posts yet.</li>}
      </ul>
    </div>
  );
}

function Rules() {
  return (
    <div className="rounded-xl border p-6 text-[13.5px] leading-relaxed" style={{ background: C.card, borderColor: C.line }}>
      <h1 className="mb-3 text-[22px] font-bold">Forum rules</h1>
      <ol className="list-decimal space-y-2 pl-5">
        <li>Be kind. Everyone here started at the bottom of the ladder.</li>
        <li>Never post passwords, reset codes or bank details, yours or anyone else’s. Moderators will never ask for them.</li>
        <li>No selling accounts, no “guaranteed income” links, no referral spam.</li>
        <li>Talk about the casino sites in the Casinos and risk forum only, and keep it honest about the odds.</li>
        <li>Answer questions with what actually worked for you.</li>
      </ol>
      <div className="mt-4 text-[12px]" style={{ color: C.muted }}>Questions? Message mod_bea. Some old threads are archived and no longer linked from the front page.</div>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ back room

const B = { bg: '#0d0f0c', card: '#151a14', ink: '#c8f0c0', muted: '#7a9a74', line: '#25301f', accent: '#7cf05a' };

export function BackroomSite(p: SiteProps) {
  const g = useGame((s) => s.game)!;
  const act = useGame((s) => s.act);
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (p.path !== '/') return <div className="min-h-full p-10 font-mono text-[13px]" style={{ background: B.bg, color: B.ink }}>404 — nothing back here. <A to="/" go={p.go} className="underline">Return to the door</A></div>;
  if (!g.flags.foundBackroom) {
    return (
      <div className="flex min-h-full items-center justify-center font-mono" style={{ background: B.bg, color: B.ink }}>
        <div className="w-[420px] rounded-lg border p-6" style={{ borderColor: B.line, background: B.card }}>
          <div className="flex items-center gap-2 text-[15px] font-bold"><Lock size={16} /> ladderboards :: back room</div>
          <div className="mt-2 text-[12.5px]" style={{ color: B.muted }}>This board was closed years ago. Founding moderators only.</div>
          <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); const r = act((s) => backroomLogin(s, pw), { quiet: true }); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'level' : 'bad'); }}>
            <input aria-label="Back room password" type="password" className="flex-1 rounded border bg-black px-3 py-2 text-[13px] outline-none" style={{ borderColor: B.line, color: B.ink }} placeholder="password" value={pw} onChange={(e) => setPw(e.target.value)} />
            <button className="rounded px-3 text-[13px] font-bold text-black" style={{ background: B.accent }}><KeyRound size={14} /></button>
          </form>
          {msg && <div className="mt-2 text-[12px]" style={{ color: msg.ok ? B.accent : '#ff7b7b' }}>{msg.text}</div>}
        </div>
      </div>
    );
  }
  return (
    <div className="min-h-full font-mono" style={{ background: B.bg, color: B.ink }}>
      <div className="mx-auto max-w-[820px] px-6 py-8">
        <div className="text-[20px] font-bold">ladderboards :: back room</div>
        <div className="mb-6 text-[12.5px]" style={{ color: B.muted }}>You found it. Read the notes, then try the wall.</div>
        {BACKROOM_THREADS.map((t) => (
          <div key={t.title} className="mb-4 rounded-lg border" style={{ borderColor: B.line, background: B.card }}>
            <div className="flex items-center gap-2 border-b px-4 py-2 text-[13.5px] font-bold" style={{ borderColor: B.line }}><ScrollText size={14} /> {t.title}</div>
            {t.posts.map((x, i) => <div key={i} className="px-4 py-3 text-[13px] leading-relaxed"><span style={{ color: B.accent }}>{x.author}</span> <span style={{ color: B.muted }}>({ago(x.ago)})</span><div className="mt-1 whitespace-pre-wrap">{x.text}</div></div>)}
          </div>
        ))}
        <div className="mb-2 mt-8 text-[16px] font-bold">The wall</div>
        <div className="mb-3 text-[12px]" style={{ color: B.muted }}>{Object.keys(g.forum.solved).length} of {PUZZLES.length} solved.</div>
        {PUZZLES.map((pz) => <Puzzle key={pz.id} id={pz.id} />)}
      </div>
    </div>
  );
}

function Puzzle({ id }: { id: string }) {
  const g = useGame((s) => s.game)!;
  const act = useGame((s) => s.act);
  const pz = PUZZLES.find((x) => x.id === id)!;
  const [ans, setAns] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const solved = g.forum.solved[id];
  return (
    <div className="mb-4 rounded-lg border p-4" style={{ borderColor: solved ? B.accent : B.line, background: B.card }}>
      <div className="flex items-center gap-2 text-[14px] font-bold">{solved ? <CheckCircle2 size={15} style={{ color: B.accent }} /> : <Eye size={15} />} {pz.title}</div>
      <div className="mt-2 whitespace-pre-wrap text-[13px] leading-relaxed">{pz.prompt}</div>
      {id === 'cipher' && !solved && (
        <div className="mt-3 overflow-x-auto text-[12px]" aria-label="Decoder ring">
          <div className="tracking-[0.35em]" style={{ color: B.muted }}>ABCDEFGHIJKLMNOPQRSTUVWXYZ</div>
          <div className="tracking-[0.35em]">NOPQRSTUVWXYZABCDEFGHIJKLM</div>
          <div className="mt-1" style={{ color: B.muted }}>Decoder ring scratched into the wall: the top row is the coded letter.</div>
        </div>
      )}
      <div className="mt-2 text-[12px]" style={{ color: B.muted }}>Reward: {pz.reward}</div>
      {solved ? <div className="mt-2 text-[12.5px]" style={{ color: B.accent }}>Solved on {fmtDate(solved)}.</div> : (
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); const r = act((s) => solvePuzzle(s, id, ans), { quiet: true }); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'level' : 'bad'); }}>
          <input aria-label={`Answer: ${pz.title}`} className="flex-1 rounded border bg-black px-3 py-2 text-[13px] outline-none" style={{ borderColor: B.line, color: B.ink }} placeholder="answer" value={ans} onChange={(e) => setAns(e.target.value)} />
          <button className="rounded px-3 text-[13px] font-bold text-black" style={{ background: B.accent }}>Try</button>
        </form>
      )}
      {msg && !solved && <div className="mt-2 text-[12px]" style={{ color: msg.ok ? B.accent : '#ff7b7b' }}>{msg.text}</div>}
      {msg?.ok && solved && <div className="mt-1 text-[12px]" style={{ color: B.accent }}>{msg.text}</div>}
    </div>
  );
}

