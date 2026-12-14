// ladderleague.live: the scoreboard of online matches. Inside the game it shows your own match
// with chat and the ways to help other players; any match can be followed with its code.
import { useEffect, useState, type ReactNode } from 'react';
import { useGame } from '../../store/game';
import type { SiteProps } from '../types';
import { A, NotFound } from '../kit';
import { useLive } from '../../online/live';
import { callMatch, matchCode, matchToken, forgetToken, type RoomView, type ChatMsg } from '../../online/api';
import { StandingsTable, RaceChart, TeamTotals, money, ranked, ago, playerColor } from '../../online/Standings';
import { takeGift, refundGift, currentEmployer, matchOver, matchScore, GIFT_MAX, REFERRAL_DAYS } from '../../engine/online';
import { fmtDate } from '../../engine/calendar';
import { sfx } from '../../os/sound';

export const C = { bg: '#e9e7e1', ink: '#16181d', muted: '#5f6470', line: '#cfccc3', navy: '#0f1b2d', navy2: '#1d2a44', gold: '#ffd23f', red: '#d7263d', white: '#ffffff' };
export const display = { fontFamily: 'var(--site-display)', letterSpacing: '0.02em' } as const;

export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" fill={C.gold} />
      <path d="M7 26V6h3v20zM22 26V6h3v20z" fill={C.navy} />
      <path d="M10 22h12v2.4H10zM10 16.5h12v2.4H10zM10 11h12v2.4H10z" fill={C.navy} />
    </svg>
  );
}

function Bar({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between px-3 py-1 text-[15px] text-white" style={{ background: C.navy2, ...display }}>
      <span>{children}</span>
      {right && <span className="text-[12px]" style={{ fontFamily: 'var(--site-body)', letterSpacing: 0 }}>{right}</span>}
    </div>
  );
}

export function Panel({ title, right, children, className = '' }: { title: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`border bg-white ${className}`} style={{ borderColor: C.line }}>
      <Bar right={right}>{title}</Bar>
      <div className="p-3">{children}</div>
    </section>
  );
}

export function LadderLeagueSite(p: SiteProps) {
  const { path, go } = p;
  const online = useGame((s) => s.game?.online ?? null);
  const live = useLive();
  let page: ReactNode;
  if (path === '/' || path === '') page = <Home p={p} />;
  else if (path === '/match') page = online ? <MyMatch p={p} /> : <NoMatch go={go} />;
  else if (path.startsWith('/m/')) page = <Follow code={matchCode(path.slice(3))} go={go} />;
  else if (path === '/rules') page = <Rules />;
  else page = <NotFound go={go} home="/" brand="Ladder League" color={C.navy} />;

  const latest = [...live.chat].reverse().find((m) => m.kind === 'system');
  return (
    <div className="min-h-full" style={{ background: C.bg, color: C.ink, fontFamily: 'var(--site-body)' }}>
      <header style={{ background: C.navy }}>
        <div className="mx-auto flex max-w-[1080px] items-center gap-3 px-4 py-2.5 text-white">
          <A to="/" go={go} className="flex items-center gap-2"><Logo /><span className="text-[26px] leading-none" style={display}>Ladder League</span></A>
          <span className="hidden text-[11px] uppercase tracking-widest text-white/50 sm:inline">online races · play money</span>
          <nav className="ml-auto flex items-center text-[13px] font-semibold">
            {[['/match', online ? 'My match' : 'Play'], ['/rules', 'Scoring'], ['/', 'Follow a match']].map(([to, label]) => (
              <A key={to + label} to={to} go={go} className={`px-3 py-1 hover:bg-white/10 ${path === to ? 'border-b-2' : ''}`} style={{ borderColor: C.gold }}>{label}</A>
            ))}
          </nav>
        </div>
      </header>
      <div className="overflow-hidden whitespace-nowrap px-4 py-1 text-[12px] font-semibold" style={{ background: C.gold, color: C.navy }}>
        <span className="mr-2 bg-[#0f1b2d] px-1.5 text-white" style={display}>LIVE</span>
        {online && latest ? `${latest.text} (${ago(Date.now() - latest.at)})` : online ? `Match ${online.code}: ${online.roomName}` : 'Start a match from the sign-in screen: Online match. Up to 12 players, 60 to 365 days.'}
      </div>
      <main className="mx-auto max-w-[1080px] px-4 py-4">{page}</main>
      <footer className="mt-6 border-t px-4 py-4 text-[11.5px]" style={{ borderColor: C.line, color: C.muted }}>
        <div className="mx-auto flex max-w-[1080px] flex-wrap gap-x-4 gap-y-1">
          <span>© Ladder League. Scores are in-game play money.</span>
          <A to="/rules" go={go} className="underline">How scoring works</A>
          <span>Players only share a display name and in-game numbers.</span>
        </div>
      </footer>
    </div>
  );
}

function Home({ p }: { p: SiteProps }) {
  const online = useGame((s) => s.game?.online ?? null);
  const [code, setCode] = useState('');
  return (
    <div className="grid gap-4 md:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <section className="border bg-white p-5" style={{ borderColor: C.line }}>
          <div className="text-[40px] leading-[0.95]" style={display}>Who gets rich first?</div>
          <p className="mt-2 max-w-[560px] text-[14px] leading-relaxed">Ladder League runs online matches of Ladderbound. Everybody starts in the same Port Halden with $150 and a shared room. The player with the highest earned net worth at the end of the last day wins. Casino winnings don't count.</p>
          {online ? (
            <button className="mt-4 px-4 py-2 text-[14px] font-bold text-white" style={{ background: C.red }} onClick={() => p.go('/match')}>Open my match ({online.code}) →</button>
          ) : (
            <div className="mt-4 border-l-4 bg-[#fff8dc] px-3 py-2 text-[13px]" style={{ borderColor: C.gold }}>
              This life is not in a match. To play one, sign out (Start, then your name) and pick <b>Online match</b> on the sign-in screen. You can create a match or join one with a code.
            </div>
          )}
        </section>
        <section className="grid gap-px border sm:grid-cols-3" style={{ borderColor: C.line, background: C.line }}>
          {[['Same start', 'Same companies, same job listings on day one, same difficulty.'], ['Fair clock', 'Standings compare everyone on the latest day all players have reached.'], ['Teams', 'Pool scores, refer each other to jobs and send cash when rent is due.']].map(([t, d]) => (
            <div key={t} className="bg-white p-3"><div className="text-[20px]" style={display}>{t}</div><div className="mt-1 text-[12.5px]" style={{ color: C.muted }}>{d}</div></div>
          ))}
        </section>
      </div>
      <aside className="space-y-4">
        <Panel title="Follow a match">
          <div className="text-[12.5px]" style={{ color: C.muted }}>Enter a match code to see its standings.</div>
          <form className="mt-2 flex gap-1" onSubmit={(e) => { e.preventDefault(); if (code.length === 6) p.go('/m/' + code); }}>
            <input value={code} onChange={(e) => setCode(matchCode(e.target.value))} placeholder="ABC234" className="w-full border px-2 py-1.5 font-mono text-[15px] tracking-[0.25em] outline-none focus:border-[#0f1b2d]" style={{ borderColor: C.line }} />
            <button disabled={code.length !== 6} className="px-3 text-[13px] font-bold text-white disabled:opacity-40" style={{ background: C.navy }}>Go</button>
          </form>
        </Panel>
        <Panel title="Scoring in one line">
          <div className="text-[12.5px] leading-relaxed">Cash + savings + investments + home + car + business − debts, without casino winnings, inheritance or money from other players. <A to="/rules" go={p.go} className="font-semibold underline">Full rules</A></div>
        </Panel>
      </aside>
    </div>
  );
}

function NoMatch({ go }: { go: (u: string) => void }) {
  return (
    <section className="border bg-white p-6 text-[14px]" style={{ borderColor: C.line }}>
      <div className="text-[28px]" style={display}>You are not in a match</div>
      <p className="mt-2 max-w-[560px] leading-relaxed">Online matches start from the sign-in screen, so everyone begins on the same day with the same money. Sign out, choose <b>Online match</b>, then create one or join with a code a friend sends you.</p>
      <p className="mt-2" style={{ color: C.muted }}>You can still <A to="/" go={go} className="underline">follow any match</A> with its code.</p>
    </section>
  );
}

function Rules() {
  const rows: [string, string][] = [
    ['Score', 'Your net worth (cash, savings, investments, property, car, businesses, minus loans and card balances) with three things taken out: casino winnings, inheritance and money other players sent you. Casino losses still count against you.'],
    ['Fair clock', 'Some people play faster. The table ranks everyone on the latest day every player has reached, using each player’s score from that day.'],
    ['Finish', 'The race ends at the end of the match’s last day. Your score at that moment is final. You can keep playing your life afterwards; it no longer changes the result.'],
    ['Teams', 'Team score is the sum of its players. Teammates can send each other up to $10,000 at a time. A gift leaves the sender’s score as it was and does not raise the receiver’s, so it helps with rent and deposits, not with the table.'],
    ['Referrals', `Anyone with a job can refer another player to their employer. For ${REFERRAL_DAYS} days that player’s applications there count as referrals: much likelier to get an interview, a little likelier to end in an offer.`],
    ['Privacy', 'The match server stores a display name, in-game numbers and chat. Matches are deleted 45 days after the last move.'],
  ];
  return (
    <section className="border bg-white" style={{ borderColor: C.line }}>
      <Bar>Scoring and rules</Bar>
      <table className="w-full text-[13px]">
        <tbody>
          {rows.map(([k, v], i) => (
            <tr key={k} style={{ background: i % 2 ? '#f7f6f2' : undefined }}>
              <th className="w-[130px] border-b px-3 py-2.5 text-left align-top text-[17px] font-normal" style={{ borderColor: C.line, ...display }}>{k}</th>
              <td className="border-b px-3 py-2.5 leading-relaxed" style={{ borderColor: C.line }}>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function Follow({ code, go }: { code: string; go: (u: string) => void }) {
  const mine = useGame((s) => s.game?.online?.code ?? null);
  const [view, setView] = useState<RoomView | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (mine === code) { go('/match'); return; }
    let alive = true;
    const load = () => callMatch<RoomView>({ action: 'view', code }).then((v) => alive && (setView(v), setErr(null))).catch((e) => alive && setErr((e as Error).message));
    void load();
    const id = setInterval(load, 20000);
    return () => { alive = false; clearInterval(id); };
  }, [code, mine, go]);
  if (err && !view) return <section className="border bg-white p-6" style={{ borderColor: C.line }}><div className="text-[24px]" style={display}>Match {code}</div><p className="mt-2 text-[13px]">{err}</p></section>;
  if (!view) return <div className="p-6 text-[13px]" style={{ color: C.muted }}>Loading match {code}…</div>;
  return (
    <div className="space-y-4">
      <MatchHead view={view} />
      <Board view={view} />
    </div>
  );
}

export function MatchHead({ view, right }: { view: RoomView; right?: ReactNode }) {
  const leader = ranked(view)[0];
  const left = view.room.endDay - view.commonDay;
  return (
    <section className="flex flex-wrap items-end gap-x-6 gap-y-2 border bg-white px-4 py-3" style={{ borderColor: C.line }}>
      <div className="min-w-0">
        <div className="text-[11px] font-bold uppercase tracking-widest" style={{ color: C.muted }}>Match {view.room.code} · {view.room.mode === 'teams' ? 'Teams' : 'Free for all'} · {view.room.difficulty}</div>
        <div className="truncate text-[34px] leading-none" style={display}>{view.room.name}</div>
      </div>
      <div className="flex gap-5 text-[12px]">
        <div><div style={{ color: C.muted }}>Shared day</div><div className="text-[22px] leading-tight" style={display}>{view.commonDay} / {view.room.endDay}</div></div>
        <div><div style={{ color: C.muted }}>{view.finished ? 'Winner' : 'Leading'}</div><div className="text-[22px] leading-tight" style={display}>{leader ? leader.name : '—'}</div></div>
        <div><div style={{ color: C.muted }}>{view.finished ? 'Status' : 'Days left'}</div><div className="text-[22px] leading-tight" style={display}>{view.finished ? 'Final' : left}</div></div>
      </div>
      {right && <div className="ml-auto">{right}</div>}
    </section>
  );
}

export function Board({ view, meId }: { view: RoomView; meId?: string }) {
  return (
    <>
      <Panel title={view.finished ? 'Final standings' : 'Standings'} right={view.finished ? 'race over' : `ranked on day ${view.commonDay}`}>
        <StandingsTable view={view} meId={meId} font="var(--site-body)" />
      </Panel>
      <div className={`grid gap-4 ${view.room.mode === 'teams' ? 'lg:grid-cols-[1fr_300px]' : ''}`}>
        <Panel title="The race"><RaceChart view={view} meId={meId} /></Panel>
        {view.room.mode === 'teams' && <Panel title="Teams"><TeamTotals view={view} /></Panel>}
      </div>
    </>
  );
}

function MyMatch({ p }: { p: SiteProps }) {
  const o = useGame((s) => s.game!.online!);
  const day = useGame((s) => s.game!.time.day);
  const score = useGame((s) => matchScore(s.game!));
  const over = useGame((s) => matchOver(s.game!));
  const live = useLive();
  useEffect(() => { useLive.getState().markRead(); }, [live.chat.length]);
  useEffect(() => { if (!live.lastSync) void useLive.getState().sync(); }, [live.lastSync]);
  const view = live.view;

  const status = live.status === 'ok' ? `updated ${ago(Date.now() - live.lastSync)}` : live.status === 'syncing' ? 'connecting…' : live.status === 'idle' ? 'waiting' : 'not connected';
  return (
    <div className="space-y-4">
      {(live.status === 'offline' || live.status === 'lost') && (
        <div className="flex items-center gap-3 border-l-4 bg-white px-3 py-2 text-[13px]" style={{ borderColor: C.red }}>
          <span className="flex-1">{live.error}</span>
          {live.status === 'offline' && <button className="px-3 py-1 text-[12px] font-bold text-white" style={{ background: C.navy }} onClick={() => useLive.getState().sync()}>Try again</button>}
        </div>
      )}
      {view ? <MatchHead view={view} right={<CodeBox code={o.code} />} /> : (
        <section className="border bg-white px-4 py-3" style={{ borderColor: C.line }}>
          <div className="text-[11px] font-bold uppercase tracking-widest" style={{ color: C.muted }}>Match {o.code}</div>
          <div className="text-[30px]" style={display}>{o.roomName}</div>
          <div className="text-[12.5px]" style={{ color: C.muted }}>{status}</div>
        </section>
      )}
      <section className="grid gap-px border sm:grid-cols-4" style={{ borderColor: C.line, background: C.line }}>
        {[
          ['Your score', money(score)],
          ['Your day', `${day > o.endDay ? `${o.endDay} (done)` : day} of ${o.endDay}`],
          ['Race ends', fmtDate(o.endDay)],
          [o.team ? 'Team' : 'Connection', o.team ?? status],
        ].map(([k, v]) => (
          <div key={k} className="bg-white px-3 py-2"><div className="text-[11px] uppercase tracking-wider" style={{ color: C.muted }}>{k}</div><div className="text-[22px] leading-tight" style={display}>{v}</div></div>
        ))}
      </section>
      {over && <div className="border-l-4 bg-white px-3 py-2 text-[13px]" style={{ borderColor: C.gold }}>Your race is over: your score at the end of day {o.endDay} is final. You can keep playing this life; it no longer changes the result.</div>}
      {view && <Board view={view} meId={o.playerId} />}
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <Chat go={p.go} />
        {view && <Help view={view} />}
      </div>
      {view && <Leave code={o.code} id={o.playerId} />}
    </div>
  );
}

function CodeBox({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button className="border-2 border-dashed px-3 py-1 text-left" style={{ borderColor: C.navy }} title="Copy the match code" onClick={async () => { try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked: the code is on screen */ } }}>
      <div className="text-[10px] font-bold uppercase tracking-widest" style={{ color: C.muted }}>{copied ? 'Copied' : 'Invite code'}</div>
      <div className="font-mono text-[20px] font-bold tracking-[0.2em]">{code}</div>
    </button>
  );
}

const LINK_RE = /\b([a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:jobs|work|io|net|com|bank|money|coop|news|shop|homes|cars|co|market|edu|org|live|ph|bet)(?:\/[^\s]*)?)/i;

function ChatLine({ m, go, swatch }: { m: ChatMsg; go: (u: string) => void; swatch: string }) {
  if (m.kind === 'system') return <div className="py-0.5 text-[11.5px] italic" style={{ color: C.muted }}>— {m.text}</div>;
  const link = m.link;
  const parts = link ? m.text.split(link) : [m.text];
  return (
    <div className="py-0.5 text-[13px] leading-snug">
      <span className="mr-1 inline-block h-[8px] w-[8px] align-[0px]" style={{ background: swatch, borderRadius: 2 }} />
      <span className="mr-1 font-bold">{m.name}{m.team ? ` (${m.team})` : ''}:</span>
      {parts.map((t, i) => <span key={i}>{t}{i < parts.length - 1 && link && <button className="font-semibold underline" style={{ color: '#0b5cad' }} onClick={() => go(link)}>{link}</button>}</span>)}
    </div>
  );
}

function Chat({ go }: { go: (u: string) => void }) {
  const o = useGame((s) => s.game!.online!);
  const live = useLive();
  const [text, setText] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const send = async () => {
    const t = text.trim();
    if (!t) return;
    const token = matchToken(o.code, o.playerId);
    if (!token) { setErr('This browser does not hold your seat in this match.'); return; }
    setBusy(true);
    try {
      const link = t.match(LINK_RE)?.[1];
      await callMatch({ action: 'chat', code: o.code, id: o.playerId, token, text: t, ...(link ? { link } : {}) });
      setText('');
      setErr(null);
      sfx('click');
      await useLive.getState().sync();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const view = live.view;
  return (
    <Panel title="Match chat" right={(() => { const n = live.chat.filter((m) => m.kind === 'chat').length; return `${n} ${n === 1 ? 'message' : 'messages'}`; })()}>
      <div className="flex h-[260px] flex-col-reverse overflow-y-auto border px-2 py-1" style={{ borderColor: C.line, background: '#fbfaf7' }}>
        <div>
          {live.chat.length === 0 && <div className="py-6 text-center text-[12px]" style={{ color: C.muted }}>No messages yet. Say hello, or share a job link like rungs.jobs/jobs.</div>}
          {live.chat.map((m) => <ChatLine key={m.seq} m={m} go={go} swatch={view && m.from ? playerColor(view, m.from) : C.muted} />)}
        </div>
      </div>
      <form className="mt-2 flex gap-1" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <input value={text} maxLength={300} onChange={(e) => setText(e.target.value)} placeholder="Message everyone in the match" className="min-w-0 flex-1 border px-2 py-1.5 text-[13px] outline-none focus:border-[#0f1b2d]" style={{ borderColor: C.line }} />
        <button disabled={busy || !text.trim()} className="px-4 text-[13px] font-bold text-white disabled:opacity-40" style={{ background: C.navy }}>Send</button>
      </form>
      {err && <div className="mt-1 text-[12px]" style={{ color: C.red }}>{err}</div>}
      <div className="mt-1 text-[11px]" style={{ color: C.muted }}>Web addresses in a message become links for everyone. Be kind: chat is visible to all players and spectators of this match.</div>
    </Panel>
  );
}

function Help({ view }: { view: RoomView }) {
  const g = useGame((s) => s.game!);
  const o = g.online!;
  const act = useGame((s) => s.act);
  const others = view.players.filter((x) => x.id !== o.playerId);
  const mates = view.room.mode === 'teams' ? others.filter((x) => x.team === o.team) : [];
  const emp = currentEmployer(g);
  const [to, setTo] = useState(mates[0]?.id ?? '');
  const [amount, setAmount] = useState('100');
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const over = matchOver(g);

  const token = matchToken(o.code, o.playerId);
  const gift = async () => {
    const target = mates.find((m) => m.id === to);
    const a = Number(amount);
    if (!target || !token) return;
    const problem = act((s) => takeGift(s, target.name, a), { quiet: true });
    if (problem) { setMsg({ ok: false, text: problem }); return; }
    setBusy(true);
    try {
      await callMatch({ action: 'gift', code: o.code, id: o.playerId, token, to: target.id, amount: a, note });
      setMsg({ ok: true, text: `Sent ${money(a)} to ${target.name}. It reaches them the next time their game connects.` });
      setNote('');
      sfx('good');
    } catch (e) {
      act((s) => refundGift(s, target.name, a), { quiet: true });
      setMsg({ ok: false, text: `${(e as Error).message} Your money is back in your account.` });
    } finally { setBusy(false); }
  };
  const refer = async (id: string, name: string) => {
    if (!token) return;
    setBusy(true);
    try {
      await callMatch({ action: 'refer', code: o.code, id: o.playerId, token, to: id });
      setMsg({ ok: true, text: `You referred ${name} to ${emp?.name}. Their applications there count as referrals for ${REFERRAL_DAYS} days.` });
      sfx('good');
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  };

  return (
    <Panel title="Help another player">
      {!token ? <div className="text-[12.5px]">This browser does not hold your seat, so you can only watch.</div> : (
        <div className="space-y-4 text-[12.5px]">
          <div>
            <div className="text-[18px]" style={display}>Refer to your employer</div>
            {emp ? (
              <>
                <div style={{ color: C.muted }}>You work at {emp.name}. A referral makes their applications there much likelier to reach an interview.</div>
                <div className="mt-1.5 divide-y border" style={{ borderColor: C.line }}>
                  {others.length === 0 && <div className="px-2 py-1.5" style={{ color: C.muted }}>Nobody else has joined yet.</div>}
                  {others.map((x) => (
                    <div key={x.id} className="flex items-center gap-2 px-2 py-1.5" style={{ borderColor: C.line }}>
                      <span className="flex-1 truncate"><b>{x.name}</b> <span style={{ color: C.muted }}>· {x.title}</span></span>
                      <button disabled={busy || x.companyId === emp.id} className="border px-2 py-0.5 text-[12px] font-semibold disabled:opacity-40" style={{ borderColor: C.navy }} onClick={() => refer(x.id, x.name)}>{x.companyId === emp.id ? 'Colleague' : 'Refer'}</button>
                    </div>
                  ))}
                </div>
              </>
            ) : <div style={{ color: C.muted }}>Once you have a job, you can refer other players to your employer here.</div>}
          </div>
          {view.room.mode === 'teams' && (
            <div>
              <div className="text-[18px]" style={display}>Send money to a teammate</div>
              {mates.length === 0 ? <div style={{ color: C.muted }}>No teammates yet. Team {o.team} needs more players.</div> : over ? <div style={{ color: C.muted }}>The race is over for you, so transfers are closed.</div> : (
                <form className="mt-1 space-y-1.5" onSubmit={(e) => { e.preventDefault(); void gift(); }}>
                  <div className="flex gap-1">
                    <select value={to} onChange={(e) => setTo(e.target.value)} className="min-w-0 flex-1 border px-1.5 py-1" style={{ borderColor: C.line }}>
                      {mates.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.title})</option>)}
                    </select>
                    <span className="flex items-center border px-1.5" style={{ borderColor: C.line }}>$<input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} className="w-20 py-1 pl-0.5 outline-none" inputMode="decimal" /></span>
                  </div>
                  <input value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional): rent money, pay me back later" className="w-full border px-1.5 py-1" style={{ borderColor: C.line }} />
                  <div className="flex items-center gap-2">
                    <button disabled={busy || !to || !(Number(amount) >= 1)} className="px-3 py-1 font-bold text-white disabled:opacity-40" style={{ background: C.red }}>Send</button>
                    <span style={{ color: C.muted }}>From your current account. Max {money(GIFT_MAX)}. Scores don’t change.</span>
                  </div>
                </form>
              )}
            </div>
          )}
          {msg && <div className="border-l-4 px-2 py-1" style={{ borderColor: msg.ok ? '#0aac23' : C.red, background: msg.ok ? '#effaf0' : '#fdeeee' }}>{msg.text}</div>}
        </div>
      )}
    </Panel>
  );
}

function Leave({ code, id }: { code: string; id: string }) {
  const act = useGame((s) => s.act);
  const [ask, setAsk] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const leave = async () => {
    const token = matchToken(code, id);
    try {
      if (token) await callMatch({ action: 'leave', code, id, token });
    } catch (e) {
      const status = (e as { status?: number }).status;
      if (status !== 403 && status !== 404) { setErr((e as Error).message); return; }
    }
    forgetToken(code, id);
    act((s) => { delete s.online; return { ok: true, message: '' }; }, { quiet: true });
    useLive.getState().reset();
  };
  return (
    <div className="text-right text-[12px]" style={{ color: C.muted }}>
      {ask ? (
        <span>Leave the match? Your life carries on as a normal save, and your name comes off the table. <button className="ml-2 font-bold underline" style={{ color: C.red }} onClick={leave}>Leave</button> <button className="ml-2 underline" onClick={() => setAsk(false)}>Stay</button></span>
      ) : <button className="underline" onClick={() => setAsk(true)}>Leave this match</button>}
      {err && <div style={{ color: C.red }}>{err}</div>}
    </div>
  );
}
