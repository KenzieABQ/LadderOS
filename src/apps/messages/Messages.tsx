import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, Search } from 'lucide-react';
import { useGame } from '../../store/game';
import type { Win } from '../../store/os';
import { chooseReply, sendChat } from '../../engine/story';
import { fmtDate, fmtTime } from '../../engine/calendar';
import { Avatar, Empty } from '../../ui/common';
import { sfx } from '../../os/sound';

const ROLE: Record<string, string> = { friend: 'Friend', boss: 'Manager', mentor: 'Mentor', rival: 'Old classmate', landlord: 'Landlord', recruiter: 'Recruiter', support: 'Support' };

export function MessagesApp({ win }: { win: Win }) {
  const g = useGame((s) => s.game)!;
  const act = useGame((s) => s.act);
  const threads = g.threads.filter((t) => t.messages.length).slice().sort((a, b) => {
    const la = a.messages[a.messages.length - 1], lb = b.messages[b.messages.length - 1];
    return lb.day * 2000 + lb.minute - (la.day * 2000 + la.minute);
  });
  const [sel, setSel] = useState<string | null>(win.arg && g.threads.some((t) => t.npcId === win.arg) ? win.arg : threads[0]?.npcId ?? null);
  const [q, setQ] = useState('');
  const [draft, setDraft] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const t = g.threads.find((x) => x.npcId === sel);
  const npc = g.npcs.find((n) => n.id === sel);

  useEffect(() => { if (win.arg && g.threads.some((x) => x.npcId === win.arg)) setSel(win.arg); }, [win.argSeq]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (t && t.unread > 0) act((s) => { const x = s.threads.find((y) => y.npcId === t.npcId); if (x) x.unread = 0; }, { quiet: true });
  }, [sel, t?.unread]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [sel, t?.messages.length]);

  const shown = threads.filter((x) => {
    if (!q) return true;
    const n = g.npcs.find((y) => y.id === x.npcId);
    return (n?.name ?? '').toLowerCase().includes(q.toLowerCase()) || x.messages.some((m) => m.text.toLowerCase().includes(q.toLowerCase()));
  });
  const pending = t?.messages.slice().reverse().find((m) => m.choices && !m.chosen);
  const send = () => {
    if (!draft.trim() || !sel) return;
    act((s) => sendChat(s, sel, draft.trim().slice(0, 300)), { quiet: true });
    setDraft('');
    sfx('click');
  };

  if (!threads.length) return <Empty icon={MessageCircle} title="No messages yet" text="Friends, your manager and other people will message you here." />;
  return (
    <div className="flex h-full bg-base text-fg">
      <div className="flex w-[250px] shrink-0 flex-col border-r border-line bg-surface/50">
        <div className="p-2">
          <div className="relative"><Search size={13} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted" /><input className="input h-8 w-full pl-7 text-[12.5px]" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        </div>
        <div className="flex-1 overflow-auto px-1.5">
          {shown.map((x) => {
            const n = g.npcs.find((y) => y.id === x.npcId);
            const last = x.messages[x.messages.length - 1];
            if (!n) return null;
            return (
              <button key={x.npcId} onClick={() => setSel(x.npcId)} className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left ${sel === x.npcId ? 'bg-accentsoft' : 'hover:bg-hover'}`}>
                <Avatar name={n.name} color={n.avatar} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between"><span className={`truncate text-[13px] ${x.unread ? 'font-bold' : 'font-medium'}`}>{n.name}</span><span className="text-[10.5px] text-muted">{last.day === g.time.day ? fmtTime(last.minute) : fmtDate(last.day)}</span></div>
                  <div className={`truncate text-[12px] ${x.unread ? 'text-fg' : 'text-muted'}`}>{last.from === 'me' ? 'You: ' : ''}{last.text}</div>
                </div>
                {x.unread > 0 && <span className="h-2 w-2 shrink-0 rounded-full bg-accent" />}
              </button>
            );
          })}
        </div>
      </div>
      {t && npc ? (
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-2.5 border-b border-line px-4 py-2.5">
            <Avatar name={npc.name} color={npc.avatar} size={32} />
            <div><div className="text-[14px] font-semibold">{npc.name}</div><div className="text-[11.5px] text-muted">{ROLE[npc.role]}{npc.role === 'friend' || npc.role === 'mentor' ? ` · relationship ${npc.relationship > 60 ? 'close' : npc.relationship > 20 ? 'good' : npc.relationship > -10 ? 'neutral' : 'strained'}` : ''}</div></div>
          </div>
          <div className="flex-1 space-y-1.5 overflow-auto px-4 py-3">
            {t.messages.map((m, i) => {
              const mine = m.from === 'me';
              const prev = t.messages[i - 1];
              const newDay = !prev || prev.day !== m.day;
              return (
                <div key={i}>
                  {newDay && <div className="my-2 text-center text-[11px] text-muted">{fmtDate(m.day)}</div>}
                  <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[70%] rounded-2xl px-3.5 py-2 text-[13.5px] leading-snug ${mine ? 'rounded-br-md bg-accent text-accentfg' : 'rounded-bl-md bg-surface2'}`}>{m.text}</div>
                  </div>
                </div>
              );
            })}
            <div ref={end} />
          </div>
          {pending?.choices ? (
            <div className="border-t border-line p-3">
              <div className="mb-1.5 text-[11.5px] text-muted">Choose a reply</div>
              <div className="flex flex-col gap-1.5">
                {pending.choices.map((c) => <button key={c.id} className="rounded-xl border border-accent/40 bg-accentsoft px-3 py-2 text-left text-[13px] text-fg hover:bg-accent hover:text-accentfg" onClick={() => { act((s) => chooseReply(s, npc.id, c.id)); sfx('click'); }}>{c.label}</button>)}
              </div>
            </div>
          ) : (
            <form className="flex gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
              <input className="input h-9 flex-1" placeholder={`Message ${npc.name.split(' ')[0]}`} value={draft} onChange={(e) => setDraft(e.target.value)} />
              <button className="btn btn-primary h-9" disabled={!draft.trim()} aria-label="Send"><Send size={15} /></button>
            </form>
          )}
        </div>
      ) : (
        <Empty icon={MessageCircle} title="Pick a conversation" />
      )}
    </div>
  );
}
