import { useEffect, useMemo, useState } from 'react';
import {
  Inbox, Star, Briefcase, Receipt, Send, Archive, ShieldAlert, Trash2, Search, PenSquare, Reply, MailOpen, Paperclip,
  FileText, Download, AlertTriangle, ChevronLeft, X, Mail as MailIcon, ShieldCheck, FolderOpen,
} from 'lucide-react';
import type { Win } from '../../store/os';
import { useOS } from '../../store/os';
import { useGame } from '../../store/game';
import type { GameState, Mail, MailAction, MailFolder } from '../../engine/types';
import { fmtDate, fmtTime } from '../../engine/calendar';
import { saveAttachment, mailReply, composeMail, contactAddresses } from '../../engine/mail';
import { acceptOffer, declineOffer, negotiate } from '../../engine/jobs';
import { chooseReply } from '../../engine/story';
import { NEGOTIATION } from '../../config/careers';
import { Avatar, Dialog, Empty, Glyph } from '../../ui/common';
import { sfx } from '../../os/sound';
import { openFileById } from '../files/openFile';

type View = MailFolder | 'starred';
const FOLDERS: { id: View; name: string; icon: typeof Inbox }[] = [
  { id: 'inbox', name: 'Inbox', icon: Inbox },
  { id: 'starred', name: 'Starred', icon: Star },
  { id: 'work', name: 'Work', icon: Briefcase },
  { id: 'bills', name: 'Bills', icon: Receipt },
  { id: 'sent', name: 'Sent', icon: Send },
  { id: 'archive', name: 'Archive', icon: Archive },
  { id: 'spam', name: 'Spam', icon: ShieldAlert },
  { id: 'trash', name: 'Trash', icon: Trash2 },
];

const CANNED: Record<string, string[]> = {
  social: ['Thanks! Talk soon.', 'Sounds good, see you then.', 'Haha, will do!'],
  job: ['Thank you for the update.', 'Thanks, I appreciate the feedback.', 'Looking forward to hearing from you.'],
  default: ['Thanks for letting me know.', 'Received, thank you.'],
};

function inFolder(m: Mail, v: View) {
  if (v === 'starred') return m.starred && m.folder !== 'trash';
  return m.folder === v;
}

const color = (s: string) => {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `hsl(${h % 360} 55% 52%)`;
};

export function MailApp({ win }: { win: Win }) {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  const [view, setView] = useState<View>('inbox');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const [compose, setCompose] = useState<{ to: string; subject: string; body: string } | null>(null);
  const narrow = win.w < 820 && !win.max;

  // open a specific mail from a notification
  useEffect(() => {
    if (!win.arg) return;
    const m = g.mail.find((x) => x.id === win.arg);
    if (m) {
      setView(m.folder);
      setSel(m.id);
    }
  }, [win.arg, win.argSeq]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return g.mail
      .filter((m) => (ql ? m.folder !== 'trash' && (m.subject + m.body + m.fromName + m.from).toLowerCase().includes(ql) : inFolder(m, view)))
      .sort((a, b) => b.day - a.day || b.minute - a.minute);
  }, [g.mail, view, q]);
  const current = g.mail.find((m) => m.id === sel) ?? null;

  useEffect(() => {
    if (current && !current.read) act((s) => { const m = s.mail.find((x) => x.id === current.id); if (m) m.read = true; }, { quiet: true });
  }, [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const counts = (v: View) => g.mail.filter((m) => inFolder(m, v) && !m.read).length;
  const move = (id: string, folder: MailFolder) => {
    act((s) => { const m = s.mail.find((x) => x.id === id); if (m) m.folder = folder; }, { quiet: true });
    if (sel === id) {
      const idx = list.findIndex((m) => m.id === id);
      setSel(list[idx + 1]?.id ?? list[idx - 1]?.id ?? null);
    }
  };

  return (
    <div className="flex h-full bg-base">
      {/* folders */}
      <div className={`${narrow ? 'w-[52px]' : 'w-[190px]'} flex shrink-0 flex-col border-r border-line bg-surface/50 p-2`}>
        <button className={`btn btn-primary mb-3 ${narrow ? '!px-0' : ''}`} onClick={() => setCompose({ to: '', subject: '', body: '' })} title="Compose">
          <PenSquare size={15} /> {!narrow && 'Compose'}
        </button>
        {FOLDERS.map((f) => {
          const n = counts(f.id);
          return (
            <button key={f.id} title={f.name} className={`side-item w-full ${view === f.id && !q ? 'active' : ''}`} onClick={() => { setView(f.id); setQ(''); setSel(null); }}>
              <Glyph icon={f.icon} />
              {!narrow && <span className="flex-1">{f.name}</span>}
              {!narrow && n > 0 && f.id !== 'sent' && <span className="text-[11.5px] font-semibold tnum">{n}</span>}
            </button>
          );
        })}
        {!narrow && (
          <div className="mt-auto rounded-lg p-2 text-[11px] text-muted">
            <div className="flex items-center gap-1.5 font-medium"><ShieldCheck size={12} /> Spam filter: {g.flags.spamStrict ? 'strict' : 'standard'}</div>
            <div>Reporting scams makes it stricter.</div>
          </div>
        )}
      </div>

      {/* list */}
      <div className={`${current && narrow ? 'hidden' : 'flex'} w-[320px] min-w-[240px] shrink flex-col border-r border-line ${narrow ? 'flex-1' : ''}`}>
        <div className="border-b border-line p-2">
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
            <input className="input h-8 w-full pl-8 text-[12.5px]" placeholder="Search all mail" value={q} onChange={(e) => setQ(e.target.value)} />
            {q && <button className="absolute right-2 top-1/2 -translate-y-1/2 text-muted" onClick={() => setQ('')}><X size={13} /></button>}
          </div>
        </div>
        <div className="flex items-center justify-between px-3 py-1.5 text-[11.5px] text-muted">
          <span className="font-semibold">{q ? `Results for “${q}”` : FOLDERS.find((f) => f.id === view)?.name}</span>
          <span>{list.length}</span>
        </div>
        {view === 'trash' && !q && list.length > 0 && (
          <button className="mx-2 mb-1 rounded-lg bg-surface px-2 py-1 text-[11.5px] text-muted hover:bg-hover" onClick={() => { act((s) => { s.mail = s.mail.filter((m) => m.folder !== 'trash'); }, { quiet: true }); setSel(null); }}>Empty trash now</button>
        )}
        <div className="flex-1 overflow-y-auto">
          {list.map((m) => (
            <button key={m.id} onClick={() => setSel(m.id)} className={`group relative flex w-full gap-2.5 border-b border-line/60 px-3 py-2.5 text-left ${sel === m.id ? 'bg-accentsoft' : 'hover:bg-hover'}`}>
              {!m.read && <span className="absolute left-1 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-accent" />}
              <Avatar name={m.from === 'me' ? 'Me' : m.fromName} color={color(m.from)} size={32} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className={`flex-1 truncate text-[13px] ${m.read ? '' : 'font-semibold'}`}>{m.from === 'me' ? `To: ${m.meta?.to ?? m.subject.replace(/^RE: /, '')}` : m.fromName}</span>
                  <span className="shrink-0 text-[10.5px] text-muted">{m.day === g.time.day ? fmtTime(m.minute, g.settings.clock24) : fmtDate(m.day).replace(/^\w+ /, '')}</span>
                </div>
                <div className={`truncate text-[12.5px] ${m.read ? 'text-muted' : ''}`}>{m.subject}</div>
                <div className="flex items-center gap-1.5 truncate text-[11.5px] text-muted">
                  {m.attachments?.length ? <Paperclip size={11} className="shrink-0" /> : null}
                  {m.actions?.some((a) => ['accept_offer', 'join_interview'].includes(a.kind)) && <span className="rounded bg-accentsoft px-1 text-[10px] font-semibold text-accent">Action</span>}
                  <span className="truncate">{m.body.replace(/\s+/g, ' ').slice(0, 80)}</span>
                </div>
              </div>
              <span
                role="button"
                className={`absolute right-2 bottom-2 ${m.starred ? 'text-[#f0a33a]' : 'hidden text-muted group-hover:block'}`}
                onClick={(e) => { e.stopPropagation(); act((s) => { const x = s.mail.find((y) => y.id === m.id); if (x) x.starred = !x.starred; }, { quiet: true }); }}
              >
                <Star size={13} fill={m.starred ? 'currentColor' : 'none'} />
              </span>
            </button>
          ))}
          {!list.length && <div className="px-4 py-16 text-center text-[12.5px] text-muted">{q ? 'No mail matches your search.' : view === 'spam' ? 'No spam. Nice.' : 'Nothing here.'}</div>}
        </div>
      </div>

      {/* reading pane */}
      <div className={`${!current && narrow ? 'hidden' : 'flex'} min-w-0 flex-1 flex-col`}>
        {current ? (
          <Reader key={current.id} m={current} g={g} narrow={narrow} onBack={() => setSel(null)} onMove={move} onReply={(body) => setCompose({ to: current.from, subject: 'RE: ' + current.subject.replace(/^RE: /, ''), body })} />
        ) : (
          <Empty icon={MailIcon} title="No message selected" text={`${counts('inbox')} unread in your inbox.`} />
        )}
      </div>

      {compose && <Composer init={compose} g={g} onClose={() => setCompose(null)} />}
    </div>
  );
}

function Reader({ m, g, narrow, onBack, onMove, onReply }: { m: Mail; g: GameState; narrow: boolean; onBack: () => void; onMove: (id: string, f: MailFolder) => void; onReply: (body: string) => void }) {
  const act = useGame((s) => s.act);
  const open = useOS((s) => s.open);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [negotiating, setNegotiating] = useState<string | null>(null);
  const [replyMenu, setReplyMenu] = useState(false);
  const offer = m.meta?.offerId ? g.offers.find((o) => o.id === m.meta!.offerId) : null;
  const canReply = m.from !== 'me' && !/no-?reply|mailer-daemon|alerts@|notifications@/.test(m.from);

  const run = (a: MailAction) => {
    sfx('click');
    switch (a.kind) {
      case 'open_url':
        open('browser', a.payload);
        return;
      case 'open_app':
        open(a.payload ?? 'files');
        return;
      case 'join_interview':
        open('interview', a.payload);
        return;
      case 'negotiate':
        setNegotiating(a.payload ?? null);
        return;
      case 'accept_offer': {
        const r = act((s) => acceptOffer(s, a.payload!));
        setResult({ ok: r.ok, text: r.message });
        sfx(r.ok ? 'level' : 'bad');
        return;
      }
      case 'decline_offer': {
        const r = act((s) => declineOffer(s, a.payload!));
        setResult({ ok: r.ok, text: r.message });
        return;
      }
      case 'story': {
        const [npc, choice] = (a.payload ?? '').split(':');
        act((s) => { chooseReply(s, npc, choice); const x = s.mail.find((y) => y.id === m.id); if (x) x.meta = { ...(x.meta ?? {}), done: a.id }; });
        setResult({ ok: true, text: 'Reply sent.' });
        return;
      }
      case 'reply': {
        const r = act((s) => mailReply(s, m.id, a.payload ?? ''));
        setResult({ ok: r.ok, text: r.message });
        sfx(r.ok ? 'good' : 'bad');
      }
    }
  };

  const offerClosed = offer && offer.status !== 'open';
  const done = m.meta?.done;
  const actionDisabled = (a: MailAction) => {
    if (['accept_offer', 'decline_offer', 'negotiate'].includes(a.kind)) return !!offerClosed || (a.kind === 'negotiate' && !!offer?.negotiated);
    if (a.kind === 'join_interview') {
      const iv = g.interviews.find((i) => i.id === a.payload);
      return !iv || iv.status !== 'scheduled';
    }
    if (a.kind === 'reply' || a.kind === 'story') return !!done;
    return false;
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1 border-b border-line px-3 py-1.5">
        {narrow && <button className="btn btn-ghost btn-sm" onClick={onBack}><ChevronLeft size={15} /></button>}
        {canReply && (
          <div className="relative">
            <button className="btn btn-ghost btn-sm" onClick={() => setReplyMenu(!replyMenu)}><Reply size={14} /> Reply</button>
            {replyMenu && (
              <div className="anim-pop absolute left-0 top-9 z-20 w-64 rounded-xl border border-line bg-surface p-1 shadow-xl">
                {(CANNED[m.category ?? ''] ?? CANNED.default).map((c) => (
                  <button key={c} className="block w-full rounded-lg px-3 py-1.5 text-left text-[12.5px] hover:bg-hover" onClick={() => { const r = act((s) => mailReply(s, m.id, c), { quiet: true }); setResult({ ok: r.ok, text: r.message }); setReplyMenu(false); }}>“{c}”</button>
                ))}
                <button className="block w-full rounded-lg px-3 py-1.5 text-left text-[12.5px] font-medium text-accent hover:bg-hover" onClick={() => { setReplyMenu(false); onReply(''); }}>Write a reply…</button>
              </div>
            )}
          </div>
        )}
        <div className="flex-1" />
        {m.folder !== 'archive' && m.folder !== 'sent' && <button className="btn btn-ghost btn-sm" title="Archive" onClick={() => onMove(m.id, 'archive')}><Archive size={14} /></button>}
        {m.folder === 'spam' ? (
          <button className="btn btn-ghost btn-sm" onClick={() => onMove(m.id, 'inbox')}>Not spam</button>
        ) : m.folder !== 'sent' && (
          <button className="btn btn-ghost btn-sm" title="Move to spam" onClick={() => onMove(m.id, 'spam')}><ShieldAlert size={14} /></button>
        )}
        <button className="btn btn-ghost btn-sm" title="Mark unread" onClick={() => act((s) => { const x = s.mail.find((y) => y.id === m.id); if (x) x.read = false; }, { quiet: true })}><MailOpen size={14} /></button>
        <button className="btn btn-ghost btn-sm" title="Star" onClick={() => act((s) => { const x = s.mail.find((y) => y.id === m.id); if (x) x.starred = !x.starred; }, { quiet: true })}><Star size={14} fill={m.starred ? '#f0a33a' : 'none'} color={m.starred ? '#f0a33a' : 'currentColor'} /></button>
        {m.folder === 'trash' ? (
          <button className="btn btn-ghost btn-sm" onClick={() => onMove(m.id, 'inbox')}>Restore</button>
        ) : (
          <button className="btn btn-ghost btn-sm" title="Delete" onClick={() => onMove(m.id, 'trash')}><Trash2 size={14} /></button>
        )}
      </div>
      <div className="selectable flex-1 overflow-y-auto px-6 py-5">
        <h2 className="mb-3 text-[19px] font-semibold leading-snug">{m.subject}</h2>
        <div className="mb-4 flex items-center gap-3">
          <Avatar name={m.from === 'me' ? 'Me' : m.fromName} color={color(m.from)} size={38} />
          <div className="min-w-0 flex-1">
            <div className="text-[13.5px] font-semibold">{m.from === 'me' ? 'Me' : m.fromName} <span className="font-normal text-muted">&lt;{m.from === 'me' ? 'me@windoesmail.com' : m.from}&gt;</span></div>
            <div className="text-[12px] text-muted">{m.from === 'me' ? `to ${m.meta?.to ?? 'recipient'}` : 'to me'} · {fmtDate(m.day, true)}, {fmtTime(m.minute, g.settings.clock24)}</div>
          </div>
        </div>
        {m.folder === 'spam' && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-[#f0a33a55] bg-[#f0a33a14] p-3 text-[12.5px]">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[#f0a33a]" />
            <div>{m.scam ? 'This message looks like a scam. Check the sender address carefully: real banks never ask you to verify your account through a link or to pay fees by direct transfer.' : 'This message was marked as spam.'}</div>
          </div>
        )}
        <div className="whitespace-pre-wrap text-[13.5px] leading-relaxed">{m.body}</div>
        {!!m.attachments?.length && (
          <div className="mt-5 flex flex-wrap gap-2">
            {m.attachments.map((a, i) => (
              <div key={i} className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2">
                <FileText size={18} className="text-accent" />
                <div className="mr-2">
                  <div className="text-[12.5px] font-medium">{a.name}</div>
                  <div className="text-[11px] text-muted">{a.saved ? 'Saved' : a.kind.toUpperCase()}</div>
                </div>
                <button className="btn btn-sm" title="Open" onClick={() => { const r = act((s) => saveAttachment(s, m.id, i), { quiet: true }); if (r.data?.fileId) openFileById(String(r.data.fileId)); }}><FolderOpen size={13} /> Open</button>
                {!a.saved && <button className="btn btn-sm" title="Save" onClick={() => { const r = act((s) => saveAttachment(s, m.id, i), { quiet: true }); setResult({ ok: r.ok, text: r.message }); }}><Download size={13} /></button>}
              </div>
            ))}
          </div>
        )}
        {!!m.actions?.length && (
          <div className="mt-5 flex flex-wrap gap-2">
            {m.actions.map((a) => (
              <button key={a.id} disabled={actionDisabled(a)} className={`btn ${a.tone === 'primary' ? 'btn-primary' : a.tone === 'danger' ? 'btn-danger' : ''}`} onClick={() => run(a)}>{a.label}</button>
            ))}
          </div>
        )}
        {offer && offer.status !== 'open' && <div className="mt-3 text-[12.5px] text-muted">This offer is {offer.status}.</div>}
        {offer && offer.status === 'open' && <div className="mt-3 text-[12.5px] text-muted">Current offer: <b className="text-fg">${offer.pay}/day</b> · expires {fmtDate(offer.expiresDay)}{offer.negotiated ? ' · already negotiated' : ''}</div>}
        {result && <div className={`mt-3 rounded-lg px-3 py-2 text-[12.5px] ${result.ok ? 'bg-[#2fb87318] text-[#2fb873]' : 'bg-[#ef4f5f18] text-[#ef4f5f]'}`}>{result.text}</div>}
        {m.repliedWith && <div className="mt-4 border-l-2 border-accent pl-3 text-[12.5px] text-muted">You replied: “{m.repliedWith}”</div>}
      </div>
      {negotiating && offer && <NegotiateDialog offerPay={offer.pay} onClose={() => setNegotiating(null)} onSubmit={(pct) => { const r = act((s) => negotiate(s, negotiating, pct)); setResult({ ok: r.ok, text: r.message }); setNegotiating(null); sfx(r.ok ? 'good' : 'bad'); }} negotiationLevel={g.skills.negotiation.level} />}
    </div>
  );
}

function NegotiateDialog({ offerPay, onClose, onSubmit, negotiationLevel }: { offerPay: number; onClose: () => void; onSubmit: (pct: number) => void; negotiationLevel: number }) {
  const [pct, setPct] = useState(5);
  const risk = Math.max(0, Math.min(0.85, NEGOTIATION.baseLossRisk + (pct / 100) * NEGOTIATION.riskPerPct - negotiationLevel / 250));
  return (
    <Dialog title="Negotiate your pay" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={() => onSubmit(pct / 100)}>Send counter-offer</button></>}>
      <div className="text-[13px] text-muted">Ask for more. The company may agree, meet you halfway, or withdraw the offer entirely. You can only negotiate once.</div>
      <div className="mt-4 flex items-baseline justify-between">
        <span className="text-[13px]">Ask for +{pct}%</span>
        <span className="text-[18px] font-semibold tnum">${Math.round(offerPay * (1 + pct / 100))}/day</span>
      </div>
      <input type="range" min={1} max={Math.round(NEGOTIATION.maxRaise * 100)} value={pct} onChange={(e) => setPct(Number(e.target.value))} className="mt-2 w-full accent-[var(--accent)]" />
      <div className={`mt-2 text-[12.5px] ${risk > 0.3 ? 'text-[#ef4f5f]' : risk > 0.15 ? 'text-[#f0a33a]' : 'text-muted'}`}>Estimated risk of losing the offer: {Math.round(risk * 100)}%. Higher Negotiation skill lowers it.</div>
    </Dialog>
  );
}

function Composer({ init, g, onClose }: { init: { to: string; subject: string; body: string }; g: GameState; onClose: () => void }) {
  const act = useGame((s) => s.act);
  const [to, setTo] = useState(init.to);
  const [subject, setSubject] = useState(init.subject);
  const [body, setBody] = useState(init.body);
  const [err, setErr] = useState('');
  const contacts = contactAddresses(g);
  const suggestions = to && !to.includes('@') ? contacts.filter((c) => (c.name + c.address).toLowerCase().includes(to.toLowerCase())) : [];
  return (
    <div className="anim-pop absolute bottom-3 right-3 z-30 flex w-[460px] max-w-[calc(100%-24px)] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl">
      <div className="flex items-center justify-between bg-surface2 px-4 py-2 text-[13px] font-semibold">New message<button onClick={onClose} className="rounded p-0.5 hover:bg-hover"><X size={14} /></button></div>
      <div className="relative border-b border-line px-4 py-1.5">
        <input className="w-full bg-transparent py-1 text-[13px] outline-none" placeholder="To" value={to} onChange={(e) => setTo(e.target.value)} list="mail-contacts" />
        <datalist id="mail-contacts">{contacts.map((c) => <option key={c.address} value={c.address}>{c.name}</option>)}</datalist>
        {suggestions.length > 0 && (
          <div className="absolute left-2 right-2 top-full z-10 rounded-lg border border-line bg-surface p-1 shadow-lg">
            {suggestions.map((c) => <button key={c.address} className="block w-full rounded px-2 py-1 text-left text-[12.5px] hover:bg-hover" onClick={() => setTo(c.address)}>{c.name} <span className="text-muted">&lt;{c.address}&gt;</span></button>)}
          </div>
        )}
      </div>
      <input className="border-b border-line bg-transparent px-4 py-2 text-[13px] outline-none" placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
      <textarea className="h-44 resize-none bg-transparent px-4 py-2 text-[13px] outline-none" placeholder="Write your message" value={body} onChange={(e) => setBody(e.target.value)} autoFocus={!!init.to} />
      <div className="flex items-center gap-2 border-t border-line px-3 py-2">
        <button className="btn btn-primary btn-sm" onClick={() => { const r = act((s) => composeMail(s, to, subject, body), { quiet: true }); if (r.ok) { sfx('mail'); onClose(); } else setErr(r.message); }}><Send size={13} /> Send</button>
        {err && <span className="text-[12px] text-[#ef4f5f]">{err}</span>}
      </div>
    </div>
  );
}
