// Shared course pieces: lesson topics, a study session (lesson + quick check) and a timed exam.
import { useEffect, useMemo, useState } from 'react';
import { Check, X, Clock, BookOpen, Zap } from '../iconsets/pi';
import { useGame } from '../../store/game';
import type { GameState, Course, SkillId } from '../../engine/types';
import { COURSE_BY_ID } from '../../config/catalog';
import { SKILLS } from '../../config/skills';
import { ENERGY, TIME } from '../../config/economy';
import { canStudy, studySession, examReady, takeExam, examQuestions, lessonCheck } from '../../engine/courses';
import type { TestQuestion } from '../../engine/generators/tests';
import { fmtDate } from '../../engine/calendar';
import { sfx } from '../../os/sound';

export const TOPICS: Record<SkillId, string[]> = {
  customerService: ['The first ten seconds', 'Listening before fixing', 'Handling complaints', 'Speed without rushing', 'Remembering regulars', 'Upselling honestly', 'Closing the loop', 'Busy-hour routines'],
  communication: ['Clear beats clever', 'Structuring a short update', 'Active listening', 'Asking good questions', 'Presenting to a room', 'Writing emails people read', 'Difficult conversations', 'Body language on video'],
  programming: ['Variables and types', 'Control flow', 'Functions', 'Data structures', 'Debugging methodically', 'Testing your code', 'Reading other people’s code', 'Version control', 'APIs and HTTP', 'Performance basics', 'Security habits', 'Shipping a project'],
  systems: ['How networks work', 'DNS and IP addresses', 'User accounts and permissions', 'Backups that actually restore', 'Ticket triage', 'Hardware troubleshooting', 'Cloud basics', 'Monitoring and alerts'],
  accounting: ['Double-entry basics', 'The chart of accounts', 'Invoices and receivables', 'Bills and payables', 'Bank reconciliation', 'Month-end close', 'Payroll basics', 'Reading a balance sheet'],
  analysis: ['Spreadsheet hygiene', 'Growth rates and averages', 'Building a simple model', 'Scenarios and sensitivity', 'Discounting cash flows', 'Comparable companies', 'Charts that tell the truth', 'Presenting a recommendation'],
  patientCare: ['Infection control', 'Vital signs', 'Moving patients safely', 'Dignity and consent', 'Observation charts', 'Escalating concerns', 'Nutrition and hydration', 'End-of-shift handover'],
  medicine: ['Body systems overview', 'The heart and circulation', 'Breathing and lungs', 'Medication safety', 'Dose calculations', 'Common conditions', 'Assessment frameworks', 'Emergency response'],
  design: ['Hierarchy and contrast', 'Type pairing', 'Colour with purpose', 'Grids and alignment', 'White space', 'Designing for screens', 'Feedback and iteration', 'Building a portfolio piece'],
  writing: ['Know your reader', 'Headlines that work', 'Short sentences', 'Editing your own work', 'Calls to action', 'Tone of voice', 'Storytelling structure', 'Writing to a brief'],
  engineering: ['Units and estimation', 'Forces and loads', 'Electrical basics', 'Reading drawings', 'Materials', 'Tolerances', 'Safety systems', 'Root-cause analysis'],
  mechanics: ['Tool safety', 'Measuring accurately', 'Circuits and isolation', 'Fault finding', 'Maintenance schedules', 'Plumbing basics', 'Working at height', 'Signing off work'],
  sales: ['Who is the buyer?', 'Discovery questions', 'Handling objections', 'Pricing conversations', 'Following up', 'Pipelines', 'Closing without pressure', 'Keeping customers'],
  negotiation: ['Know your walk-away', 'Anchoring', 'Trading, not conceding', 'Reading the other side', 'Silence as a tool', 'Salary negotiations', 'Multi-party deals', 'Closing and writing it down'],
  management: ['From doing to leading', 'One-to-ones', 'Setting clear goals', 'Delegation', 'Feedback that lands', 'Hiring well', 'Budgets and headcount', 'Leading through change'],
};

export function topicFor(c: Course, session: number) {
  const list = TOPICS[c.skill];
  return list[session % list.length];
}

export function keyPoints(c: Course, session: number): string[] {
  const t = topicFor(c, session);
  const skill = SKILLS[c.skill].name.toLowerCase();
  return [
    `${t}: what it is and why it matters in everyday ${skill} work.`,
    `A worked example from a real Port Halden workplace, step by step.`,
    `Common mistakes with ${t.toLowerCase()} and how professionals avoid them.`,
  ];
}

type Phase = 'intro' | 'lesson' | 'check' | 'done';

/** One study session: read the lesson, answer three quick questions, focus decides the XP. */
export function StudySession({ courseId, color, onExit }: { courseId: string; color: string; onExit: () => void }) {
  const act = useGame((s) => s.act);
  const g = useGame((s) => s.game!);
  const c = COURSE_BY_ID[courseId];
  const e = g.enrollments.find((x) => x.courseId === courseId && !x.completed);
  const [phase, setPhase] = useState<Phase>('intro');
  const [qs, setQs] = useState<TestQuestion[]>([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [right, setRight] = useState(0);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [sessionNo, setSessionNo] = useState(e?.sessionsDone ?? 0);
  const chk = canStudy(g, courseId);
  if (!e && phase !== 'done') return <div className="rounded-xl bg-white p-6 text-[14px] shadow-sm">You are not enrolled in this course.</div>;
  const start = () => {
    setSessionNo(e!.sessionsDone);
    setQs(lessonCheck(g, courseId));
    setPhase('lesson');
    sfx('open');
  };
  const finish = (focus: number) => {
    const r = act((s) => studySession(s, courseId, focus));
    setResult({ ok: r.ok, text: r.message });
    setPhase('done');
    sfx(r.ok ? 'level' : 'bad');
  };
  const answer = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    const good = i === qs[idx].correct;
    if (good) setRight((x) => x + 1);
    sfx(good ? 'good' : 'bad');
    setTimeout(() => {
      if (idx + 1 >= qs.length) finish(0.4 + 0.2 * (right + (good ? 1 : 0)));
      else { setIdx(idx + 1); setPicked(null); }
    }, 700);
  };
  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm">
      {phase === 'intro' && (
        <>
          <div className="text-[12px] font-bold uppercase tracking-wider" style={{ color }}>Session {(e?.sessionsDone ?? 0) + 1} of {c.sessions}</div>
          <h2 className="mt-1 text-[22px] font-bold">{topicFor(c, e?.sessionsDone ?? 0)}</h2>
          <div className="mt-2 flex gap-4 text-[13px] text-black/60"><span className="flex items-center gap-1"><Clock size={14} /> {TIME.durations.course / 60} hours</span><span className="flex items-center gap-1"><Zap size={14} /> {ENERGY.course} energy</span><span className="flex items-center gap-1"><BookOpen size={14} /> {SKILLS[c.skill].name} XP</span></div>
          <p className="mt-3 text-[13.5px] text-black/65">Read the lesson, then answer three quick questions. The more you get right, the more the session sticks (more XP). One session per course per day.</p>
          {chk.ok ? <button onClick={start} className="mt-4 rounded-lg px-5 py-2.5 text-[14px] font-semibold text-white" style={{ background: color }}>Start session</button> : <div className="mt-4 rounded-lg bg-black/5 px-4 py-3 text-[13.5px]">{chk.message}</div>}
        </>
      )}
      {phase === 'lesson' && (
        <>
          <div className="text-[12px] font-bold uppercase tracking-wider" style={{ color }}>Lesson · {topicFor(c, sessionNo)}</div>
          <ol className="mt-3 space-y-3">{keyPoints(c, sessionNo).map((k, i) => <li key={i} className="flex gap-3 rounded-xl bg-black/[0.03] p-4 text-[14px]"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold text-white" style={{ background: color }}>{i + 1}</span>{k}</li>)}</ol>
          <div className="mt-4 flex gap-2">
            <button onClick={() => setPhase('check')} className="rounded-lg px-5 py-2.5 text-[14px] font-semibold text-white" style={{ background: color }}>Quick check</button>
            <button onClick={() => finish(0.5)} className="rounded-lg px-4 py-2.5 text-[13.5px] text-black/60 hover:bg-black/5">Skip the check (less XP)</button>
          </div>
        </>
      )}
      {phase === 'check' && qs[idx] && (
        <>
          <div className="text-[12px] font-bold uppercase tracking-wider" style={{ color }}>Quick check {idx + 1} / {qs.length}</div>
          <div className="mt-2 text-[16px] font-semibold">{qs[idx].q}</div>
          <div className="mt-3 grid gap-2">
            {qs[idx].options.map((o, i) => {
              const show = picked !== null && (i === qs[idx].correct || i === picked);
              return <button key={i} onClick={() => answer(i)} className={`flex items-center justify-between rounded-lg border px-4 py-2.5 text-left text-[14px] ${show ? (i === qs[idx].correct ? 'border-[#16a34a] bg-[#dcfce7]' : 'border-[#dc2626] bg-[#fee2e2]') : 'border-black/10 hover:bg-black/[0.03]'}`}>{o}{show && (i === qs[idx].correct ? <Check size={16} /> : <X size={16} />)}</button>;
            })}
          </div>
        </>
      )}
      {phase === 'done' && result && (
        <>
          <div className={`text-[18px] font-bold ${result.ok ? '' : 'text-[#b91c1c]'}`}>{result.ok ? 'Session complete' : 'Could not finish the session'}</div>
          <p className="mt-1 text-[14px] text-black/65">{result.text}{result.ok && qs.length ? ` You got ${right} of ${qs.length} right.` : ''}</p>
          <button onClick={onExit} className="mt-4 rounded-lg px-5 py-2.5 text-[14px] font-semibold text-white" style={{ background: color }}>Back to the course</button>
        </>
      )}
    </div>
  );
}

const EXAM_SECONDS = 30;

/** A timed multiple-choice exam. Pass mark 60%. */
export function ExamRunner({ courseId, color, onExit }: { courseId: string; color: string; onExit: () => void }) {
  const act = useGame((s) => s.act);
  const g = useGame((s) => s.game!);
  const c = COURSE_BY_ID[courseId];
  const [qs, setQs] = useState<TestQuestion[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [left, setLeft] = useState(EXAM_SECONDS);
  const [result, setResult] = useState<{ ok: boolean; text: string; score: number } | null>(null);
  const ready = examReady(g, courseId);
  const begin = () => { setQs(examQuestions(g, courseId)); setIdx(0); setAnswers([]); setLeft(EXAM_SECONDS); sfx('open'); };
  const submit = (all: number[]) => {
    const score = all.filter((a, i) => a === qs![i].correct).length / qs!.length;
    const r = act((s) => takeExam(s, courseId, score));
    setResult({ ok: r.ok, text: r.message, score });
    sfx(r.ok ? 'win' : 'lose');
  };
  const pick = (i: number) => {
    const all = [...answers, i];
    setAnswers(all);
    if (all.length >= qs!.length) submit(all);
    else { setIdx(idx + 1); setLeft(EXAM_SECONDS); }
  };
  useEffect(() => {
    if (!qs || result) return;
    const t = setInterval(() => setLeft((x) => x - 1), 1000);
    return () => clearInterval(t);
  }, [qs, result, idx]);
  useEffect(() => {
    if (qs && !result && left <= 0) pick(-1);
  }, [left]); // eslint-disable-line react-hooks/exhaustive-deps
  const passMark = useMemo(() => 60, []);
  if (result) {
    return (
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <div className="text-[12px] font-bold uppercase tracking-wider" style={{ color }}>Exam result</div>
        <div className={`mt-1 text-[40px] font-black ${result.ok ? 'text-[#15803d]' : 'text-[#b91c1c]'}`}>{Math.round(result.score * 100)}%</div>
        <p className="text-[14px]">{result.text}</p>
        <button onClick={onExit} className="mt-4 rounded-lg px-5 py-2.5 text-[14px] font-semibold text-white" style={{ background: color }}>Continue</button>
      </div>
    );
  }
  if (!qs) {
    return (
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <div className="text-[12px] font-bold uppercase tracking-wider" style={{ color }}>Final exam</div>
        <h2 className="mt-1 text-[22px] font-bold">{c.title}</h2>
        <ul className="mt-3 space-y-1 text-[13.5px] text-black/70">
          <li>• 8 multiple-choice questions, {EXAM_SECONDS} seconds each</li>
          <li>• Pass mark {passMark}%. Fail, and you review two sessions before retaking (no extra fee).</li>
          <li>• Takes 90 minutes and {ENERGY.course} energy</li>
        </ul>
        {ready.ok ? <button onClick={begin} className="mt-4 rounded-lg px-5 py-2.5 text-[14px] font-semibold text-white" style={{ background: color }}>Start the exam</button> : <div className="mt-4 rounded-lg bg-black/5 px-4 py-3 text-[13.5px]">{ready.message}</div>}
      </div>
    );
  }
  const q = qs[idx];
  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between text-[12.5px] font-bold">
        <span style={{ color }}>Question {idx + 1} of {qs.length}</span>
        <span className={`flex items-center gap-1 ${left <= 8 ? 'text-[#b91c1c]' : ''}`}><Clock size={14} /> {left}s</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/10"><div className="h-full transition-all" style={{ width: `${(left / EXAM_SECONDS) * 100}%`, background: color }} /></div>
      <div className="mt-4 text-[16.5px] font-semibold">{q.q}</div>
      <div className="mt-3 grid gap-2">{q.options.map((o, i) => <button key={i} onClick={() => pick(i)} className="rounded-lg border border-black/10 px-4 py-2.5 text-left text-[14px] hover:bg-black/[0.03]">{o}</button>)}</div>
    </div>
  );
}

/** Progress line used on course pages. */
export function progressText(g: GameState, courseId: string) {
  const c = COURSE_BY_ID[courseId];
  const e = g.enrollments.find((x) => x.courseId === courseId && !x.completed);
  if (!e) return '';
  const earliest = e.startedDay + c.minDays;
  if (e.sessionsDone >= c.sessions) return c.exam ? (g.time.day >= earliest ? 'All sessions done: the exam is open.' : `All sessions done. The exam opens ${fmtDate(earliest)}.`) : `All sessions done. Completes ${fmtDate(earliest)}.`;
  return `${e.sessionsDone} of ${c.sessions} sessions done${e.lastSessionDay === g.time.day ? ' (studied today)' : ''}.`;
}
