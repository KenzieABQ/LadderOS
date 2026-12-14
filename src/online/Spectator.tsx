// The public standings page: /?league=CODE on the hosted game. Anyone with the code can follow a
// match here without playing, for example on a phone or a second screen.
import { useEffect, useState } from 'react';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-700.css';
import '@fontsource/bebas-neue/latin-400.css';
import { API_URL, matchCode, type ChatMsg, type RoomView } from './api';
import { ago } from './Standings';
import { Board, C, Logo, MatchHead, Panel, display } from '../sites/league/LadderLeague';

const vars = { '--site-body': "'Barlow', 'Helvetica Neue', Arial, sans-serif", '--site-display': "'Bebas Neue', 'Arial Narrow', sans-serif" } as React.CSSProperties;

async function fetchView(code: string): Promise<RoomView> {
  const r = await fetch(`${API_URL}?code=${encodeURIComponent(code)}`, { headers: { Accept: 'application/json' } });
  const j = (await r.json().catch(() => null)) as (RoomView & { error?: string }) | null;
  if (!j) throw new Error(r.status === 404 ? 'This copy of the game has no match server.' : 'The match server sent an answer this page could not read.');
  if (!r.ok || j.error) throw new Error(j.error ?? `The match server answered ${r.status}.`);
  return j;
}

export default function Spectator({ code: initial }: { code: string }) {
  const [code, setCode] = useState(matchCode(initial));
  const [input, setInput] = useState(code);
  const [view, setView] = useState<RoomView | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [updated, setUpdated] = useState(0);
  const [, tick] = useState(0);

  useEffect(() => {
    document.title = code ? `Match ${code} · Ladder League` : 'Ladder League';
    if (code.length !== 6) return;
    let alive = true;
    const load = () => fetchView(code)
      .then((v) => { if (alive) { setView(v); setErr(null); setUpdated(Date.now()); } })
      .catch((e) => alive && setErr((e as Error).message));
    setView(null);
    void load();
    const id = setInterval(() => { if (document.visibilityState === 'visible') void load(); tick((n) => n + 1); }, 20000);
    return () => { alive = false; clearInterval(id); };
  }, [code]);

  const open = (c: string) => {
    const next = matchCode(c);
    setCode(next);
    const u = new URL(location.href);
    u.searchParams.set('league', next);
    history.replaceState(null, '', u.toString());
  };
  const chat: ChatMsg[] = view ? [...view.chat].reverse().slice(0, 30) : [];

  return (
    <div className="fixed inset-0 overflow-y-auto" style={{ ...vars, background: C.bg, color: C.ink, fontFamily: 'var(--site-body)' }}>
      <header style={{ background: C.navy }}>
        <div className="mx-auto flex max-w-[1080px] flex-wrap items-center gap-3 px-4 py-2.5 text-white">
          <a href="?league" className="flex items-center gap-2"><Logo /><span className="text-[26px] leading-none" style={display}>Ladder League</span></a>
          <span className="hidden text-[11px] uppercase tracking-widest text-white/50 sm:inline">public standings</span>
          <form className="ml-auto flex gap-1" onSubmit={(e) => { e.preventDefault(); if (input.length === 6) open(input); }}>
            <input value={input} onChange={(e) => setInput(matchCode(e.target.value))} placeholder="Match code" aria-label="Match code" className="w-32 bg-white/10 px-2 py-1 font-mono text-[14px] tracking-[0.2em] text-white outline-none placeholder:text-white/40 focus:bg-white/20" />
            <button disabled={input.length !== 6} className="px-3 text-[13px] font-bold disabled:opacity-40" style={{ background: C.gold, color: C.navy }}>Follow</button>
          </form>
          <a href="./" className="px-2 text-[13px] font-semibold text-white/80 hover:text-white">Play Ladderbound</a>
        </div>
      </header>
      <main className="mx-auto max-w-[1080px] space-y-4 px-4 py-4">
        {code.length !== 6 ? (
          <section className="border bg-white p-6" style={{ borderColor: C.line }}>
            <div className="text-[38px] leading-none" style={display}>Follow a Ladderbound race</div>
            <p className="mt-2 max-w-[600px] text-[14px] leading-relaxed">Every online match has a six-character code. Type it above to see live standings, the race chart and the match chat. No sign-in needed. To play in a match, open the game and pick <b>Online match</b> on the sign-in screen.</p>
          </section>
        ) : err && !view ? (
          <section className="border bg-white p-6" style={{ borderColor: C.line }}>
            <div className="text-[30px]" style={display}>Match {code}</div>
            <p className="mt-2 text-[14px]">{err}</p>
          </section>
        ) : !view ? (
          <div className="py-10 text-center text-[13px]" style={{ color: C.muted }}>Loading match {code}…</div>
        ) : (
          <>
            <MatchHead view={view} right={<div className="text-right text-[11.5px]" style={{ color: C.muted }}>Updated {ago(Date.now() - updated)}<br />refreshes every 20 seconds</div>} />
            <Board view={view} />
            <Panel title="Match chat" right="read only">
              {chat.length === 0 ? <div className="text-[12.5px]" style={{ color: C.muted }}>No messages yet.</div> : (
                <div className="space-y-0.5">
                  {chat.map((m) => m.kind === 'system'
                    ? <div key={m.seq} className="text-[12px] italic" style={{ color: C.muted }}>— {m.text}</div>
                    : <div key={m.seq} className="text-[13px]"><b>{m.name}{m.team ? ` (${m.team})` : ''}:</b> {m.text}</div>)}
                </div>
              )}
            </Panel>
          </>
        )}
      </main>
      <footer className="mx-auto max-w-[1080px] px-4 pb-6 text-[11.5px]" style={{ color: C.muted }}>
        Ladderbound is a game. Every score here is in-game play money: no real money, prizes or bets.
      </footer>
    </div>
  );
}
