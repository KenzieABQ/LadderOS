// Pieces shared by the job sites: match badge, requirements, the application flow and the applications list.
import { useMemo, useState } from 'react';
import { Check, X, FileUser, Clock, Zap, Video, Mail as MailIcon, AlertTriangle, ChevronRight } from '../iconsets/tb';
import { useGame } from '../../store/game';
import { useOS } from '../../store/os';
import { STAGES, JOB_BY_ID } from '../../config/careers';
import { SKILLS, PATH_NAMES } from '../../config/skills';
import { ENERGY, TIME } from '../../config/economy';
import type { Application, GameState, JobListing, JobTitle, Company } from '../../engine/types';
import { apply, requirements, skillMatch, tailoring, titleOf, company, withdraw, interviewOpen } from '../../engine/jobs';
import { SCREEN_BY_ID } from '../../engine/generators/questions';
import { skillsTest } from '../../engine/generators/tests';
import { seeded } from '../../engine/rng';
import { fmtDate, fmtTime } from '../../engine/calendar';
import { A } from '../kit';
import { sfx } from '../../os/sound';

export type FormStyle = 'quick' | 'standard' | 'full';

export const ago = (g: GameState, day: number) => {
  const d = g.time.day - day;
  return d <= 0 ? 'Today' : d === 1 ? 'Yesterday' : `${d} days ago`;
};

export function match(g: GameState, t: JobTitle) {
  const req = requirements(g, t);
  const hardMiss = req.filter((r) => r.hard && !r.met);
  const m = skillMatch(g, t);
  const level: 'strong' | 'fair' | 'low' | 'blocked' = hardMiss.length ? 'blocked' : m >= 0.92 ? 'strong' : m >= 0.7 ? 'fair' : 'low';
  return { req, hardMiss, m, level };
}

export function MatchBadge({ g, t }: { g: GameState; t: JobTitle }) {
  const { level } = match(g, t);
  const st = { strong: ['#e3f6ea', '#16723f', 'Strong match'], fair: ['#fff4dc', '#8a5a00', 'Fair match'], low: ['#fde8e8', '#a32727', 'Stretch'], blocked: ['#eceef2', '#555', 'Missing requirement'] }[level];
  return <span className="inline-flex h-[20px] items-center rounded-full px-2 text-[11px] font-semibold" style={{ background: st[0], color: st[1] }}>{st[2]}</span>;
}

export function Requirements({ g, t }: { g: GameState; t: JobTitle }) {
  const req = requirements(g, t);
  if (!req.length) return <div className="text-[13px] opacity-70">No experience needed. Training on the job.</div>;
  return (
    <ul className="space-y-1.5">
      {req.map((r) => (
        <li key={r.label} className="flex items-start gap-2 text-[13px]">
          <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${r.met ? 'bg-[#1d9a55] text-white' : r.hard ? 'bg-[#c73a3a] text-white' : 'bg-[#e0a21b] text-white'}`}>{r.met ? <Check size={11} /> : <X size={11} />}</span>
          <span><b className="font-semibold">{r.label}</b> <span className="opacity-60">· you: {r.have}{!r.met && !r.hard ? ' (preferred)' : ''}</span></span>
        </li>
      ))}
    </ul>
  );
}

const DUTIES: Record<string, string[]> = {
  service: ['Serve customers quickly and kindly', 'Handle payments and keep the till accurate', 'Keep stock tidy and rotated', 'Work as part of a busy team'],
  tech: ['Troubleshoot and resolve tickets', 'Write and review small pieces of code', 'Document fixes for the team', 'Keep systems secure and up to date'],
  finance: ['Reconcile accounts and flag differences', 'Prepare weekly and monthly reports', 'Process invoices and payments', 'Support audits and compliance checks'],
  health: ['Support patients with daily care', 'Record vitals and notes accurately', 'Follow hygiene and safety protocols', 'Communicate clearly with nurses and families'],
  creative: ['Turn briefs into layouts, copy or video', 'Present ideas and take feedback well', 'Keep brand guidelines consistent', 'Deliver on deadlines'],
  engineering: ['Inspect, maintain and repair equipment', 'Read drawings and follow safety rules', 'Log work orders and measurements', 'Help plan and commission projects'],
};

export function jobDescription(t: JobTitle, c: Company) {
  const st = STAGES[t.stage - 1];
  const duties = DUTIES[t.path].slice();
  if (t.stage >= 3) duties.push('Mentor newer colleagues');
  if (t.stage >= 4) duties.push('Own projects end to end and report to leadership');
  if (t.stage >= 5) duties.push('Lead a team and manage a budget');
  return {
    intro: `${c.name} (${c.sector}, ${c.city}) is hiring a ${t.title}. ${c.tagline}`,
    duties,
    level: `${st.name} level · ${t.partTime ? 'Part-time, ' + t.shiftsPerWeek + ' shifts a week' : 'Full-time, ' + t.shiftsPerWeek + ' days a week'}`,
  };
}

/** The application flow. `style`: quick = resume only; standard = + screening questions; full = + skills test + cover letter. */
export function ApplyFlow({ listing, style, color, go, appsUrl, brand }: { listing: JobListing; style: FormStyle; color: string; go: (u: string) => void; appsUrl: string; brand: string }) {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  const open = useOS((s) => s.open);
  const t = titleOf(listing.titleId);
  const c = company(g, listing.companyId);
  const withQuestions = style !== 'quick';
  const withTest = style === 'full' || !!listing.test;
  const withCover = style !== 'quick';
  const steps = ['resume', ...(withQuestions ? ['questions'] : []), ...(withTest ? ['test'] : []), 'review'] as const;
  const [step, setStep] = useState(0);
  const [resumeId, setResumeId] = useState(g.resumes[0]?.id ?? '');
  const [answers, setAnswers] = useState<number[]>(() => listing.questions.map(() => -1));
  const test = useMemo(() => skillsTest(t.path, seeded(listing.id, 'test')), [listing.id, t.path]);
  const [testAns, setTestAns] = useState<number[]>(() => test.map(() => -1));
  const [cover, setCover] = useState(false);
  const [refCode, setRefCode] = useState('');
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const already = g.applications.find((a) => a.listingId === listing.id);
  const cur = steps[step];
  const mins = TIME.durations.apply + (cover ? 25 : 0);

  if (already && !result) return <div className="rounded-lg border border-black/10 bg-white p-6 text-[14px]">You applied for this job on {fmtDate(already.day)}. <A to={appsUrl} go={go} className="font-semibold underline" >See your applications</A></div>;
  if (result?.ok) {
    return (
      <div className="rounded-xl border border-black/10 bg-white p-8 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full text-white" style={{ background: color }}><Check size={26} /></div>
        <div className="text-[19px] font-bold">Application sent</div>
        <div className="mx-auto mt-1 max-w-md text-[13.5px] opacity-75">{result.text}</div>
        <div className="mt-5 flex justify-center gap-2">
          <button className="rounded-lg px-4 py-2 text-[13px] font-semibold text-white" style={{ background: color }} onClick={() => go(appsUrl)}>My applications</button>
          <button className="rounded-lg border border-black/15 px-4 py-2 text-[13px] font-semibold" onClick={() => go('/')}>Keep browsing {brand}</button>
        </div>
      </div>
    );
  }

  const submit = () => {
    const testScore = withTest ? testAns.filter((a, i) => a === test[i].correct).length / test.length : undefined;
    const r = act((s) => apply(s, listing.id, { resumeId, coverLetter: cover, testScore, answers: withQuestions ? answers : [], referralCode: refCode }));
    setResult({ ok: r.ok, text: r.message });
    sfx(r.ok ? 'good' : 'bad');
  };
  const canNext = cur === 'resume' ? !!resumeId : cur === 'questions' ? answers.every((a) => a >= 0) : cur === 'test' ? testAns.every((a) => a >= 0) : true;
  const res = g.resumes.find((r) => r.id === resumeId);

  return (
    <div className="rounded-xl border border-black/10 bg-white">
      <div className="flex items-center gap-2 border-b border-black/10 px-5 py-3 text-[12.5px]">
        {steps.map((s, i) => (
          <span key={s} className="flex items-center gap-2">
            <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${i <= step ? 'text-white' : 'bg-black/10'}`} style={i <= step ? { background: color } : undefined}>{i + 1}</span>
            <span className={i === step ? 'font-semibold' : 'opacity-60'}>{{ resume: 'Resume', questions: 'Questions', test: 'Skills test', review: 'Review' }[s]}</span>
            {i < steps.length - 1 && <ChevronRight size={13} className="opacity-40" />}
          </span>
        ))}
      </div>
      <div className="p-5">
        {cur === 'resume' && (
          <div>
            <div className="mb-2 text-[15px] font-semibold">Choose a resume</div>
            {!g.resumes.length ? (
              <div className="rounded-lg border border-dashed border-black/20 p-5 text-center text-[13px]">
                You don't have a resume yet.
                <div className="mt-3"><button className="rounded-lg px-3 py-2 font-semibold text-white" style={{ background: color }} onClick={() => open('resume')}><FileUser size={14} className="mr-1 inline" />Open Resume Builder</button></div>
              </div>
            ) : (
              <div className="space-y-2">
                {g.resumes.map((r) => {
                  const tail = tailoring(g, listing, r.id, false);
                  const hits = listing.keywords.filter((k) => r.keywords.includes(k));
                  return (
                    <label key={r.id} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${resumeId === r.id ? 'border-2' : 'border-black/12'}`} style={resumeId === r.id ? { borderColor: color } : undefined}>
                      <input type="radio" className="mt-1" checked={resumeId === r.id} onChange={() => setResumeId(r.id)} />
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold">{r.name}</div>
                        <div className="text-[12px] opacity-70">Keywords matched: {hits.length} of {listing.keywords.length}{hits.length ? ` (${hits.join(', ')})` : ''}</div>
                        <div className="mt-1.5 h-1.5 w-40 overflow-hidden rounded-full bg-black/10"><div className="h-full rounded-full" style={{ width: `${tail * 100}%`, background: tail >= 0.5 ? '#1d9a55' : tail >= 0.25 ? '#e0a21b' : '#c73a3a' }} /></div>
                      </div>
                    </label>
                  );
                })}
                <div className="text-[12px] opacity-70">This ad looks for: <b>{listing.keywords.join(', ')}</b>. <button className="underline" onClick={() => open('resume', res?.id)}>Edit resume</button></div>
              </div>
            )}
          </div>
        )}
        {cur === 'questions' && (
          <div className="space-y-4">
            <div className="text-[15px] font-semibold">A few questions from {c.name}</div>
            {listing.questions.map((qid, i) => {
              const q = SCREEN_BY_ID[qid];
              if (!q) return null;
              return (
                <div key={qid}>
                  <div className="mb-1.5 text-[13.5px] font-medium">{q.q}</div>
                  <div className="flex flex-wrap gap-2">
                    {q.answers.map((a, j) => (
                      <button key={j} onClick={() => setAnswers((x) => x.map((v, k) => (k === i ? j : v)))} className={`rounded-full border px-3 py-1.5 text-[12.5px] ${answers[i] === j ? 'text-white' : 'border-black/15 hover:bg-black/[0.04]'}`} style={answers[i] === j ? { background: color, borderColor: color } : undefined}>{a}</button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {cur === 'test' && (
          <div className="space-y-4">
            <div className="text-[15px] font-semibold">Skills test: {PATH_NAMES[t.path]}</div>
            <div className="text-[12.5px] opacity-70">Your score goes to the hiring team. No calculator needed, but the Calculator app is allowed.</div>
            {test.map((q, i) => (
              <div key={i}>
                <div className="mb-1.5 text-[13.5px] font-medium">{i + 1}. {q.q}</div>
                <div className="grid grid-cols-2 gap-2">
                  {q.options.map((o, j) => (
                    <button key={j} onClick={() => setTestAns((x) => x.map((v, k) => (k === i ? j : v)))} className={`rounded-lg border px-3 py-2 text-left text-[12.5px] ${testAns[i] === j ? 'text-white' : 'border-black/15 hover:bg-black/[0.04]'}`} style={testAns[i] === j ? { background: color, borderColor: color } : undefined}>{o}</button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        {cur === 'review' && (
          <div className="space-y-3 text-[13.5px]">
            <div className="text-[15px] font-semibold">Review and send</div>
            <div className="rounded-lg bg-black/[0.035] p-3">
              <div><b>{t.title}</b> at {c.name} · ${listing.pay}/day</div>
              <div className="mt-1 text-[12.5px] opacity-75">Resume: {res?.name}{withQuestions ? ` · ${answers.length} answers` : ''}{withTest ? ` · test answered` : ''}</div>
            </div>
            {withCover && (
              <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-black/12 p-3">
                <input type="checkbox" className="mt-1" checked={cover} onChange={(e) => setCover(e.target.checked)} />
                <span><b>Write a cover letter</b> <span className="opacity-70">(+25 minutes). Recruiters notice the effort.</span>
                  {cover && <span className="mt-2 block rounded bg-black/[0.03] p-2 font-serif text-[12px] italic opacity-80">Dear {c.name} team, I'm applying for the {t.title} role. My strongest skills are {res?.skills.map((k) => SKILLS[k].name.toLowerCase()).join(' and ')}, and I'd bring the same care to {c.sector.toLowerCase()}…</span>}
                </span>
              </label>
            )}
            <label className="block text-[12.5px]"><span className="opacity-70">Referral code (optional)</span>
              <input className="mt-1 block w-56 rounded-md border border-black/15 px-2.5 py-1.5 uppercase tracking-wide outline-none" value={refCode} onChange={(e) => setRefCode(e.target.value)} placeholder="e.g. from a former manager" />
            </label>
            <div className="flex items-center gap-4 text-[12.5px] opacity-75">
              <span className="flex items-center gap-1"><Zap size={13} /> {ENERGY.apply} energy (you have {g.energy})</span>
              <span className="flex items-center gap-1"><Clock size={13} /> {mins} minutes</span>
            </div>
            {result && !result.ok && <div className="rounded-md bg-[#fdeaea] px-3 py-2 text-[12.5px] text-[#a12a2a]">{result.text}</div>}
          </div>
        )}
      </div>
      <div className="flex justify-between border-t border-black/10 px-5 py-3">
        <button className="rounded-lg border border-black/15 px-4 py-2 text-[13px] font-semibold disabled:opacity-40" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
        {cur === 'review' ? (
          <button className="rounded-lg px-5 py-2 text-[13px] font-semibold text-white" style={{ background: color }} onClick={submit}>Send application</button>
        ) : (
          <button className="rounded-lg px-5 py-2 text-[13px] font-semibold text-white disabled:opacity-40" style={{ background: color }} disabled={!canNext} onClick={() => setStep(step + 1)}>Continue</button>
        )}
      </div>
    </div>
  );
}

const STATUS: Record<Application['status'], [string, string, string]> = {
  pending: ['#eef2ff', '#3b4cc0', 'Waiting for reply'],
  interview: ['#e6f6ec', '#17663a', 'Interview'],
  offer: ['#fff4dc', '#8a5a00', 'Offer'],
  hired: ['#e6f6ec', '#17663a', 'Hired'],
  rejected: ['#fdeaea', '#a12a2a', 'Not selected'],
  ghosted: ['#eceef2', '#555', 'No reply'],
  declined: ['#eceef2', '#555', 'You declined'],
  withdrawn: ['#eceef2', '#555', 'Withdrawn'],
};

export function ApplicationsList({ go, color, jobUrl }: { go: (u: string) => void; color: string; jobUrl: (id: string) => string }) {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  const open = useOS((s) => s.open);
  const [filter, setFilter] = useState<'open' | 'all'>('open');
  const apps = [...g.applications].reverse().filter((a) => filter === 'all' || ['pending', 'interview', 'offer'].includes(a.status));
  const counts = { open: g.applications.filter((a) => ['pending', 'interview', 'offer'].includes(a.status)).length, all: g.applications.length };
  return (
    <div>
      <div className="mb-3 flex items-center gap-2 text-[13px]">
        {(['open', 'all'] as const).map((f) => <button key={f} onClick={() => setFilter(f)} className={`rounded-full px-3 py-1 font-semibold ${filter === f ? 'text-white' : 'bg-black/[0.05]'}`} style={filter === f ? { background: color } : undefined}>{f === 'open' ? 'Active' : 'All'} ({counts[f]})</button>)}
        <span className="ml-auto text-[12px] opacity-60">{g.stats.applications} sent · {g.stats.interviews} interviews · {g.stats.offers} offers</span>
      </div>
      {!apps.length && <div className="rounded-lg border border-dashed border-black/20 p-8 text-center text-[13px] opacity-70">{filter === 'open' ? 'No active applications. Companies usually reply within 1 to 5 days.' : 'You have not applied anywhere yet.'}</div>}
      <div className="space-y-2">
        {apps.map((a) => {
          const l = g.listings.find((x) => x.id === a.listingId);
          const t = l ? titleOf(l.titleId) : undefined;
          const c = l ? company(g, l.companyId) : undefined;
          const iv = g.interviews.find((i) => i.applicationId === a.id && i.status === 'scheduled');
          const offer = g.offers.find((o) => o.applicationId === a.id && o.status === 'open');
          const st = STATUS[a.status];
          const canJoin = iv ? interviewOpen(g, iv.id).ok : false;
          return (
            <div key={a.id} className="rounded-lg border border-black/10 bg-white p-3.5">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[14px] font-bold text-white" style={{ background: c?.color ?? '#888' }}>{c?.name[0] ?? '?'}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {l ? <A to={jobUrl(l.id)} go={go} className="font-semibold hover:underline">{t?.title}</A> : <span className="font-semibold">Closed listing</span>}
                    <span className="inline-flex h-[20px] items-center rounded-full px-2 text-[11px] font-semibold" style={{ background: st[0], color: st[1] }}>{st[2]}</span>
                  </div>
                  <div className="text-[12.5px] opacity-70">{c?.name} · applied {fmtDate(a.day)}{a.coverLetter ? ' · with cover letter' : ''}{a.testScore !== undefined ? ` · test ${Math.round(a.testScore * 100)}%` : ''}</div>
                  {a.status === 'pending' && <div className="mt-1 text-[12px] opacity-70">Replies usually take 1 to 5 days. Some companies never reply.</div>}
                  {a.status === 'ghosted' && <div className="mt-1 text-[12px] opacity-70">No answer. That happens a lot; it says nothing about you.</div>}
                  {a.status === 'rejected' && a.reason && <div className="mt-1 flex items-start gap-1.5 text-[12px] text-[#8a2a2a]"><AlertTriangle size={13} className="mt-0.5 shrink-0" /> {a.reason}</div>}
                  {iv && <div className="mt-1.5 flex items-center gap-2 text-[12.5px]"><Video size={13} /> Video interview {fmtDate(iv.day)} at {fmtTime(iv.minute)}</div>}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  {iv && <button className="rounded-md px-3 py-1.5 text-[12px] font-semibold text-white disabled:opacity-40" style={{ background: color }} disabled={!canJoin} title={canJoin ? '' : interviewOpen(g, iv.id).message} onClick={() => open('interview', iv.id)}>Join interview</button>}
                  {offer && <button className="rounded-md px-3 py-1.5 text-[12px] font-semibold text-white" style={{ background: color }} onClick={() => open('mail', g.mail.find((m) => m.meta?.offerId === offer.id)?.id)}><MailIcon size={12} className="mr-1 inline" />View offer</button>}
                  {['pending', 'interview'].includes(a.status) && <button className="text-[11.5px] underline opacity-60 hover:opacity-100" onClick={() => act((s) => withdraw(s, a.id))}>Withdraw</button>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function payLabel(l: JobListing) {
  const t = JOB_BY_ID[l.titleId];
  return `$${l.pay}/day · ~$${(l.pay * t.shiftsPerWeek).toLocaleString()}/week`;
}
