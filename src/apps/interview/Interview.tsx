import { useEffect, useMemo, useRef, useState } from 'react';
import { Mic, MicOff, Video as VideoIcon, VideoOff, PhoneOff, Clock, Shirt, Zap, CalendarDays, CheckCircle2 } from 'lucide-react';
import { useGame } from '../../store/game';
import { useOS, type Win } from '../../store/os';
import { interviewOpen, completeInterview, abandonInterview, titleOf, company, dressLevel } from '../../engine/jobs';
import { interviewQuestions } from '../../engine/generators/questions';
import { waitUntil } from '../../engine/time';
import { seeded } from '../../engine/rng';
import { personName } from '../../engine/generators/names';
import { fmtDate, fmtTime } from '../../engine/calendar';
import { DRESS_NAMES } from '../../config/careers';
import { ENERGY } from '../../config/economy';
import { Empty } from '../../ui/common';
import { sfx } from '../../os/sound';

/** A simple generated face that blinks and "talks". */
function Face({ seed, talking, shirt }: { seed: string; talking: boolean; shirt: string }) {
  const r = seeded(seed, 'face');
  const skin = r.pick(['#f1c7a5', '#e0a77f', '#c68863', '#9c6644', '#6f4a33', '#f6d6bd']);
  const hair = r.pick(['#2b1d14', '#5a3a22', '#a26a3a', '#d8b06a', '#1b1b1b', '#7a7a7a']);
  const style = r.int(0, 3);
  const glasses = r.chance(0.35);
  const [blink, setBlink] = useState(false);
  const [mouth, setMouth] = useState(0);
  useEffect(() => {
    const t = setInterval(() => { setBlink(true); setTimeout(() => setBlink(false), 140); }, 2600 + r.int(0, 1400));
    return () => clearInterval(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!talking) { setMouth(0); return; }
    const t = setInterval(() => setMouth((m) => (m + 1) % 4), 120);
    return () => clearInterval(t);
  }, [talking]);
  const mh = talking ? [2, 7, 4, 9][mouth] : 2;
  return (
    <svg viewBox="0 0 200 200" className="h-full w-full">
      <defs><linearGradient id={'bg' + seed} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b4252" /><stop offset="1" stopColor="#252a33" /></linearGradient></defs>
      <rect width="200" height="200" fill={`url(#bg${seed})`} />
      <rect x="18" y="20" width="44" height="60" rx="3" fill="#ffffff10" />
      <rect x="140" y="30" width="36" height="36" rx="18" fill="#ffffff0c" />
      <path d={`M40 200 C45 150 70 140 100 140 C130 140 155 150 160 200 Z`} fill={shirt} />
      <path d="M88 140 L100 158 L112 140 Z" fill="#fff" opacity="0.85" />
      <rect x="90" y="118" width="20" height="26" fill={skin} />
      <ellipse cx="100" cy="92" rx="34" ry="40" fill={skin} />
      {style === 0 && <path d="M64 88 C62 52 138 52 136 88 C134 70 120 62 100 62 C80 62 66 70 64 88Z" fill={hair} />}
      {style === 1 && <path d="M62 100 C56 50 144 50 138 100 L134 80 C126 64 74 64 66 80 Z" fill={hair} />}
      {style === 2 && <path d="M60 130 C50 50 150 50 140 130 L134 96 C132 70 68 70 66 96 Z" fill={hair} />}
      {style === 3 && <path d="M66 80 C70 58 130 58 134 80 C120 70 80 70 66 80Z" fill={hair} />}
      <ellipse cx="86" cy="92" rx="4" ry={blink ? 0.6 : 4} fill="#222" />
      <ellipse cx="114" cy="92" rx="4" ry={blink ? 0.6 : 4} fill="#222" />
      {glasses && <g fill="none" stroke="#222" strokeWidth="2"><circle cx="86" cy="92" r="9" /><circle cx="114" cy="92" r="9" /><path d="M95 92 H105" /></g>}
      <path d="M80 80 Q86 77 92 80 M108 80 Q114 77 120 80" stroke={hair} strokeWidth="2.5" fill="none" />
      <ellipse cx="100" cy="114" rx="9" ry={mh / 2 + 1} fill="#7a2f2f" />
    </svg>
  );
}

export function InterviewApp({ win }: { win: Win }) {
  const g = useGame((s) => s.game)!;
  const act = useGame((s) => s.act);
  const open = useOS((s) => s.open);
  const close = useOS((s) => s.close);
  const scheduled = g.interviews.filter((i) => i.status === 'scheduled');
  const [ivId, setIvId] = useState<string | null>(win.arg && g.interviews.some((i) => i.id === win.arg) ? win.arg : scheduled[0]?.id ?? null);
  useEffect(() => { if (win.arg && g.interviews.some((i) => i.id === win.arg)) setIvId(win.arg); }, [win.argSeq]); // eslint-disable-line react-hooks/exhaustive-deps
  const iv = g.interviews.find((i) => i.id === ivId);

  if (!iv) return <Empty icon={VideoIcon} title="No interviews scheduled" text="When a company invites you, join the call from the invite in Mail or from your Calendar." action={<button className="btn btn-primary" onClick={() => open('browser', 'rungs.jobs')}>Find jobs on Rungs</button>} />;
  return <Call key={iv.id} ivId={iv.id} onEnd={() => close(win.id)} pick={(id) => setIvId(id)} act={act} open={open} />;
}

type Phase = 'lobby' | 'connecting' | 'intro' | 'question' | 'outro' | 'done';

function Call({ ivId, onEnd, pick, act, open }: { ivId: string; onEnd: () => void; pick: (id: string) => void; act: ReturnType<typeof useGame.getState>['act']; open: (app: string, arg?: string) => string }) {
  const g = useGame((s) => s.game)!;
  const iv = g.interviews.find((i) => i.id === ivId)!;
  const l = g.listings.find((x) => x.id === iv.listingId);
  const t = l ? titleOf(l.titleId) : undefined;
  const c = l ? company(g, l.companyId) : undefined;
  const interviewer = useMemo(() => personName(seeded(ivId, 'who')), [ivId]);
  const questions = useMemo(() => (t ? interviewQuestions(t.path, t.stage, seeded(ivId, 'q')) : []), [ivId, t]);
  const secs = t ? Math.max(12, 22 - t.stage * 1.5) : 20;
  const [phase, setPhase] = useState<Phase>(iv.status === 'done' ? 'done' : 'lobby');
  const [qi, setQi] = useState(0);
  const [scores, setScores] = useState<number[]>([]);
  const [left, setLeft] = useState(secs);
  const [chosen, setChosen] = useState<number | null>(null);
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(true);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const chk = interviewOpen(g, ivId);
  const others = g.interviews.filter((i) => i.status === 'scheduled' && i.id !== ivId);

  // question timer
  useEffect(() => {
    if (phase !== 'question' || chosen !== null) return;
    setLeft(secs);
    const start = Date.now();
    timer.current = setInterval(() => {
      const rem = secs - (Date.now() - start) / 1000;
      setLeft(Math.max(0, rem));
      if (rem <= 0) { clearInterval(timer.current!); answer(-1); }
    }, 100);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [phase, qi, chosen]); // eslint-disable-line react-hooks/exhaustive-deps

  // closing the window mid-call is walking out: the company rejects you
  const live = useRef(phase);
  live.current = phase;
  useEffect(() => () => {
    if (live.current === 'intro' || live.current === 'question') useGame.getState().act((s) => abandonInterview(s, ivId));
  }, [ivId]);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const leaveNow = () => {
    live.current = 'done';
    if (timer.current) clearInterval(timer.current);
    act((s) => abandonInterview(s, ivId));
    onEnd();
  };

  // scripted transitions
  useEffect(() => {
    if (phase === 'connecting') { sfx('notify'); const x = setTimeout(() => setPhase('intro'), 1600); return () => clearTimeout(x); }
    if (phase === 'intro') { const x = setTimeout(() => setPhase('question'), 3200); return () => clearTimeout(x); }
  }, [phase]);

  if (!l || !t || !c) return <Empty icon={VideoIcon} title="This interview is no longer available" text="The listing was removed." />;

  const answer = (idx: number) => {
    if (chosen !== null) return;
    if (timer.current) clearInterval(timer.current);
    const sc = idx >= 0 ? questions[qi].options[idx].score : 0;
    setChosen(idx);
    sfx(idx < 0 ? 'bad' : 'click');
    const next = [...scores, sc];
    setScores(next);
    setTimeout(() => {
      setChosen(null);
      if (qi + 1 < questions.length) setQi(qi + 1);
      else finish(next);
    }, 1100);
  };

  const finish = (all: number[]) => {
    setPhase('outro');
    const raw = all.reduce((a, b) => a + b, 0) / Math.max(1, all.length);
    const r = act((s) => completeInterview(s, ivId, raw));
    setResult({ ok: r.ok, text: r.message });
  };

  const join = () => {
    if (!chk.ok) return;
    setPhase('connecting');
  };

  const dressNeed = t.dress;
  const dressHave = dressLevel(g);

  // lobby
  if (phase === 'lobby' || phase === 'done') {
    const done = iv.status === 'done' || iv.status === 'left' || phase === 'done';
    const sameDayEarly = iv.day === g.time.day && g.time.minute < iv.minute - 30;
    return (
      <div className="flex h-full flex-col bg-[#14161b] text-white">
        <div className="flex flex-1 items-center justify-center gap-8 p-6">
          <div className="aspect-video w-[46%] overflow-hidden rounded-2xl bg-[#262a33] shadow-xl">
            {cam ? <Face seed={g.character.name + 'me'} talking={false} shirt="#4b5563" /> : <div className="flex h-full items-center justify-center text-white/50"><VideoOff size={36} /></div>}
          </div>
          <div className="w-[300px]">
            <div className="text-[12px] uppercase tracking-wider text-white/50">Video interview</div>
            <div className="mt-1 text-[22px] font-semibold leading-tight">{t.title}</div>
            <div className="text-[14px] text-white/70">{c.name} · with {interviewer}</div>
            <div className="mt-4 space-y-2 text-[13px]">
              <div className="flex items-center gap-2"><Clock size={15} className="text-white/60" /> {fmtDate(iv.day)} at {fmtTime(iv.minute)}{iv.day === g.time.day ? ' (today)' : ''}</div>
              <div className="flex items-center gap-2"><Zap size={15} className="text-white/60" /> Needs {ENERGY.interview} energy · you have {g.energy}</div>
              <div className={`flex items-center gap-2 ${dressHave < dressNeed ? 'text-[#ffb35c]' : ''}`}><Shirt size={15} className="text-white/60" /> Dress: {DRESS_NAMES[dressNeed]}{dressHave < dressNeed ? ` (you have ${DRESS_NAMES[dressHave].toLowerCase()}: costs points)` : ' ✓'}</div>
            </div>
            {done ? (
              iv.status === 'left' ? (
              <div className="mt-5 rounded-lg bg-[#ef4444]/15 px-3 py-2.5 text-[13px] text-[#fca5a5]">You left this interview early. {c.name} rejected the application.</div>
            ) : (
              <div className="mt-5 flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2.5 text-[13px]"><CheckCircle2 size={16} className="text-[#4ade80]" /> Interview finished{iv.score !== undefined ? ` (score ${Math.round(iv.score * 100)})` : ''}. The reply comes by mail.</div>
            )
            ) : chk.ok ? (
              <button className="mt-5 w-full rounded-full bg-[#2f80ff] py-2.5 text-[14px] font-semibold hover:bg-[#4a90ff]" onClick={join}>Join now</button>
            ) : (
              <div className="mt-5 space-y-2">
                <div className="rounded-lg bg-white/10 px-3 py-2.5 text-[13px]">{chk.message}</div>
                {sameDayEarly && <button className="w-full rounded-full bg-white/15 py-2 text-[13px] font-semibold hover:bg-white/25" onClick={() => act((s) => waitUntil(s, iv.minute - 30))}>Wait until {fmtTime(iv.minute - 30)}</button>}
                {iv.day > g.time.day && <button className="flex w-full items-center justify-center gap-1.5 rounded-full bg-white/15 py-2 text-[13px] font-semibold hover:bg-white/25" onClick={() => open('calendar')}><CalendarDays size={14} /> Open Calendar</button>}
              </div>
            )}
            {others.length > 0 && <div className="mt-4 text-[12px] text-white/50">Other interviews: {others.map((o) => <button key={o.id} className="mr-2 underline hover:text-white" onClick={() => pick(o.id)}>{fmtDate(o.day)} {fmtTime(o.minute)}</button>)}</div>}
            <div className="mt-4 text-[11.5px] leading-relaxed text-white/45">Tip: questions are timed. Pick the answer that is specific, calm and honest.</div>
          </div>
        </div>
        <Controls mic={mic} cam={cam} setMic={setMic} setCam={setCam} onLeave={onEnd} />
      </div>
    );
  }

  const q = questions[qi];
  const talking = phase === 'intro' || (phase === 'question' && left > secs - 2.2 && chosen === null) || phase === 'outro';
  const caption = phase === 'connecting' ? 'Connecting…' : phase === 'intro' ? `Hi ${g.character.name.split(' ')[0]}, I'm ${interviewer.split(' ')[0]} from ${c.name}. Thanks for joining! I have ${questions.length} questions for you.` : phase === 'question' ? q.q : result?.ok ? `Thanks, that's everything from me. We'll be in touch soon!` : result ? result.text : 'One moment…';
  return (
    <div className="relative flex h-full flex-col bg-[#14161b] text-white">
      <div className="relative min-h-0 flex-1 p-4">
        <div className="relative h-full overflow-hidden rounded-2xl bg-[#262a33]">
          {phase === 'connecting' ? <div className="flex h-full flex-col items-center justify-center gap-3 text-white/70"><div className="h-10 w-10 animate-spin rounded-full border-2 border-white/20 border-t-white" />Connecting to {c.name}…</div> : <Face seed={ivId} talking={talking} shirt={c.color} />}
          <div className="absolute left-3 top-3 rounded-md bg-black/50 px-2 py-0.5 text-[12px]">{interviewer} · {c.name}</div>
          {phase === 'question' && <div className="absolute right-3 top-3 rounded-md bg-black/50 px-2 py-0.5 text-[12px]">Question {qi + 1} of {questions.length}</div>}
          <div className="absolute bottom-3 right-3 aspect-video w-[22%] overflow-hidden rounded-xl border border-white/20 bg-[#333] shadow-lg">
            {cam ? <Face seed={g.character.name + 'me'} talking={chosen !== null && chosen >= 0} shirt="#4b5563" /> : <div className="flex h-full items-center justify-center text-white/50"><VideoOff size={20} /></div>}
          </div>
          <div className="absolute inset-x-0 bottom-0 flex justify-center p-4 pr-[26%]">
            <div className="max-w-[640px] rounded-xl bg-black/65 px-4 py-2.5 text-center text-[14.5px] leading-snug backdrop-blur">{caption}</div>
          </div>
        </div>
      </div>
      {phase === 'question' && (
        <div className="px-4 pb-2">
          <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full transition-[width] duration-100" style={{ width: `${(left / secs) * 100}%`, background: left < 5 ? '#ef4444' : '#2f80ff' }} /></div>
          <div className="grid grid-cols-3 gap-2">
            {q.options.map((o, i) => (
              <button key={i} disabled={chosen !== null} onClick={() => answer(i)} className={`rounded-xl border px-3 py-2.5 text-left text-[13px] leading-snug transition ${chosen === i ? 'border-[#2f80ff] bg-[#2f80ff]/30' : 'border-white/15 bg-white/[0.06] hover:bg-white/[0.12]'} ${chosen !== null && chosen !== i ? 'opacity-40' : ''}`}>{o.text}</button>
            ))}
          </div>
          {chosen === -1 && <div className="mt-1.5 text-center text-[12px] text-[#ff8080]">Time's up. You hesitated too long.</div>}
        </div>
      )}
      {phase === 'outro' && (
        <div className="flex items-center justify-center gap-3 px-4 pb-2 text-[13px]">
          {result && !result.ok && <span className="text-[#ffb35c]">{result.text}</span>}
          <button className="rounded-full bg-[#ef4444] px-5 py-2 font-semibold hover:bg-[#f05252]" onClick={onEnd}>End call</button>
        </div>
      )}
      {confirmLeave && (phase === 'intro' || phase === 'question') && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/60">
          <div className="w-[360px] border border-white/15 bg-[#1f232b] p-5 shadow-2xl" style={{ borderRadius: 6 }}>
            <div className="text-[15px] font-semibold">Leave the interview?</div>
            <div className="mt-2 text-[13px] leading-relaxed text-white/70">If you hang up now, {c.name} will treat it as walking out. Your application will be rejected and it costs a little reputation.</div>
            <div className="mt-4 flex justify-end gap-2">
              <button className="px-4 py-1.5 text-[13px] bg-white/10 hover:bg-white/20" style={{ borderRadius: 4 }} onClick={() => setConfirmLeave(false)}>Stay in the call</button>
              <button className="px-4 py-1.5 text-[13px] font-semibold bg-[#ef4444] hover:bg-[#f05252]" style={{ borderRadius: 4 }} onClick={leaveNow}>Leave</button>
            </div>
          </div>
        </div>
      )}
      <Controls mic={mic} cam={cam} setMic={setMic} setCam={setCam} onLeave={phase === 'outro' ? onEnd : phase === 'intro' || phase === 'question' ? () => setConfirmLeave(true) : undefined} />
    </div>
  );
}

function Controls({ mic, cam, setMic, setCam, onLeave }: { mic: boolean; cam: boolean; setMic: (v: boolean) => void; setCam: (v: boolean) => void; onLeave?: () => void }) {
  return (
    <div className="flex items-center justify-center gap-3 border-t border-white/10 py-3">
      <button className={`flex h-10 w-10 items-center justify-center rounded-full ${mic ? 'bg-white/10 hover:bg-white/20' : 'bg-[#ef4444]'}`} onClick={() => setMic(!mic)} aria-label={mic ? 'Mute' : 'Unmute'}>{mic ? <Mic size={18} /> : <MicOff size={18} />}</button>
      <button className={`flex h-10 w-10 items-center justify-center rounded-full ${cam ? 'bg-white/10 hover:bg-white/20' : 'bg-[#ef4444]'}`} onClick={() => setCam(!cam)} aria-label={cam ? 'Camera off' : 'Camera on'}>{cam ? <VideoIcon size={18} /> : <VideoOff size={18} />}</button>
      <button className="flex h-10 w-14 items-center justify-center rounded-full bg-[#ef4444] hover:bg-[#f05252] disabled:opacity-40" onClick={onLeave} disabled={!onLeave} aria-label="Leave call" title={onLeave ? 'Leave' : 'Finish the interview first'}><PhoneOff size={18} /></button>
    </div>
  );
}
