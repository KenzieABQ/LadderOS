// Apex Certification Institute (licences and certificates by exam) and Campus Online (Executive MBA).
import { useState } from 'react';
import { BadgeCheck, Lock, ClipboardCheck, Search, Briefcase, GraduationCap, Landmark, Users, CalendarDays, CheckCircle2 } from '../iconsets/fa';
import { useGame } from '../../store/game';
import type { SiteProps } from '../types';
import type { GameState, Course, CareerPath } from '../../engine/types';
import { A, NotFound } from '../kit';
import { COURSES, COURSE_BY_ID } from '../../config/catalog';
import { CERTS, JOB_TITLES, STAGES } from '../../config/careers';
import { PATH_NAMES, SKILLS } from '../../config/skills';
import { enroll, courseUnlocked } from '../../engine/courses';
import { fmtDate } from '../../engine/calendar';
import { sfx } from '../../os/sound';
import { StudySession, ExamRunner, progressText, TOPICS } from './common';
import { Logos } from '../logos';
import { photo } from '../../assets/photos';

type Msg = { ok: boolean; text: string } | null;
const enrolment = (g: GameState, id: string) => g.enrollments.find((e) => e.courseId === id && !e.completed);

// ================================================================ Apex
const X = '#0c4a6e';
const XG = '#ca8a04';
const APEX = COURSES.filter((c) => c.platform === 'apex');

export function ApexSite(p: SiteProps) {
  const { path, go } = p;
  const g = useGame((s) => s.game!);
  const parts = path.split('/').filter(Boolean);
  const isApex = (id: string) => COURSE_BY_ID[id]?.platform === 'apex';
  let page;
  if (path === '/') page = <ApexHome g={g} go={go} />;
  else if (parts[0] === 'cert' && isApex(parts[1])) page = <CertPage g={g} go={go} c={COURSE_BY_ID[parts[1]]} />;
  else if (parts[0] === 'prep' && isApex(parts[1])) page = <Wrap go={go} c={COURSE_BY_ID[parts[1]]} label="Prep session"><StudySession courseId={parts[1]} color={X} onExit={() => go('/cert/' + parts[1])} /></Wrap>;
  else if (parts[0] === 'exam' && isApex(parts[1])) page = <Wrap go={go} c={COURSE_BY_ID[parts[1]]} label="Exam room"><ExamRunner courseId={parts[1]} color={X} onExit={() => go('/my')} /></Wrap>;
  else if (path === '/my') page = <ApexMy g={g} go={go} />;
  else if (path === '/verify') page = <Verify g={g} />;
  else page = <NotFound go={go} home="/" brand="Apex Certification" color={X} />;
  return (
    <div className="min-h-full bg-[#f4f6f8] text-[#0b1b2b]" style={{ fontFamily: 'var(--site-body)' }}>
      <header style={{ background: X }} className="text-white">
        <div className="mx-auto flex max-w-[1040px] items-center gap-6 px-5 py-3.5">
          <A to="/" go={go} className="flex items-center"><Logos.apex /></A>
          <nav className="ml-auto flex gap-5 font-sans text-[13px]"><A to="/" go={go} className="hover:underline">Certifications</A><A to="/my" go={go} className="hover:underline">My candidacy</A><A to="/verify" go={go} className="hover:underline">Verify a credential</A></nav>
        </div>
      </header>
      {page}
      <footer className="mt-10 border-t border-black/10 px-5 py-6 text-center font-sans text-[11.5px] text-black/50">Apex Certification Institute · recognised by employers across Port Halden · exams are proctored online · Skill courses: <A to="learnloft.edu" go={go} className="underline">Learnloft</A></footer>
    </div>
  );
}

function Wrap({ c, go, label, children }: { c: Course; go: (u: string) => void; label: string; children: React.ReactNode }) {
  return <div className="mx-auto max-w-[760px] px-5 py-6"><div className="mb-3 font-sans text-[12px] text-black/50"><A to={'/cert/' + c.id} go={go} className="hover:underline">{c.title}</A> › {label}</div>{children}</div>;
}

function rolesFor(cert?: string) {
  return cert ? JOB_TITLES.filter((t) => t.cert === cert) : [];
}

function ApexHome({ g, go }: { g: GameState; go: (u: string) => void }) {
  const byPath = new Map<CareerPath, Course[]>();
  for (const c of APEX) byPath.set(c.path!, [...(byPath.get(c.path!) ?? []), c]);
  return (
    <div className="mx-auto max-w-[1040px] px-5 py-8">
      <h1 className="display text-[34px] font-bold tracking-wide">Credentials employers trust.</h1>
      <p className="mt-2 max-w-[680px] font-sans text-[14.5px] text-black/65">Some roles legally require a licence: you cannot be promoted into them without it. Prepare with our sessions, then sit a timed exam. Pass with 60% or more.</p>
      <div className="mt-6 space-y-6">
        {[...byPath.entries()].map(([pa, list]) => (
          <div key={pa}>
            <h2 className="display mb-2 border-b pb-1 text-[17px] font-bold uppercase tracking-[0.12em]" style={{ borderColor: XG, color: X }}>{PATH_NAMES[pa]}</h2>
            <div className="grid grid-cols-3 gap-3 font-sans">
              {list.map((c) => {
                const has = c.cert && g.certificates.includes(c.cert);
                const e = enrolment(g, c.id);
                const locked = !courseUnlocked(g, c);
                return (
                  <A key={c.id} to={'/cert/' + c.id} go={go} className="block rounded-lg border border-black/10 bg-white p-4 hover:shadow-md">
                    <div className="flex items-start justify-between"><ClipboardCheck size={22} color={X} />{has ? <span className="rounded bg-[#dcfce7] px-2 py-0.5 text-[11px] font-bold text-[#166534]">Held</span> : e ? <span className="rounded bg-[#e0f2fe] px-2 py-0.5 text-[11px] font-bold text-[#075985]">In progress</span> : locked ? <Lock size={14} className="text-black/40" /> : null}</div>
                    <div className="mt-2 text-[14.5px] font-bold">{c.title}</div>
                    <div className="text-[12px] text-black/55">${c.cost.toLocaleString()} · {c.sessions} prep sessions · exam after {c.minDays} days</div>
                    {rolesFor(c.cert).length > 0 && <div className="mt-1.5 text-[11.5px] text-black/60">Required for: {rolesFor(c.cert).map((t) => t.title).slice(0, 3).join(', ')}</div>}
                  </A>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CertPage({ g, go, c }: { g: GameState; go: (u: string) => void; c: Course }) {
  const act = useGame((s) => s.act);
  const [msg, setMsg] = useState<Msg>(null);
  const has = !!c.cert && g.certificates.includes(c.cert);
  const e = enrolment(g, c.id);
  const locked = !courseUnlocked(g, c);
  const roles = rolesFor(c.cert);
  const earliest = e ? e.startedDay + c.minDays : 0;
  return (
    <div className="mx-auto max-w-[1040px] px-5 py-8">
      <div className="mb-2 font-sans text-[12px] text-black/50"><A to="/" go={go} className="hover:underline">Certifications</A> › {PATH_NAMES[c.path!]}</div>
      <div className="grid grid-cols-[1fr_320px] gap-7">
        <div>
          <h1 className="text-[30px] font-bold">{c.title}</h1>
          <div className="font-sans text-[13.5px] text-black/60">Issued by {c.cert ? CERTS[c.cert].issuer : 'Apex Certification Institute'} · {SKILLS[c.skill].name}</div>
          <div className="mt-5 grid grid-cols-3 gap-3 font-sans text-[13px]">
            <div className="rounded-lg bg-white p-3 shadow-sm"><div className="text-black/50">Preparation</div><b>{c.sessions} sessions</b></div>
            <div className="rounded-lg bg-white p-3 shadow-sm"><div className="text-black/50">Minimum length</div><b>{c.minDays} days</b></div>
            <div className="rounded-lg bg-white p-3 shadow-sm"><div className="text-black/50">Exam</div><b>8 questions, 60% to pass</b></div>
          </div>
          <h2 className="mb-2 mt-6 text-[18px] font-bold">What the exam covers</h2>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-1 font-sans text-[13.5px]">{TOPICS[c.skill].map((t) => <li key={t}>• {t}</li>)}</ul>
          {roles.length > 0 && (
            <>
              <h2 className="mb-2 mt-6 text-[18px] font-bold">Roles that require it</h2>
              <div className="flex flex-wrap gap-2 font-sans">{roles.map((t) => <span key={t.id} className="flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[12.5px] shadow-sm"><Briefcase size={12} /> {t.title} · stage {t.stage}</span>)}</div>
            </>
          )}
        </div>
        <div className="h-fit rounded-lg border-t-4 bg-white p-5 font-sans shadow-sm" style={{ borderColor: XG }}>
          <div className="text-[26px] font-bold">${c.cost.toLocaleString()}</div>
          <div className="text-[12px] text-black/55">Includes prep sessions and two exam attempts per review cycle</div>
          {has ? <div className="mt-4 flex items-center gap-2 rounded-md bg-[#dcfce7] px-3 py-2 text-[13px] font-semibold text-[#166534]"><CheckCircle2 size={16} /> You hold this credential.</div>
            : e ? (
              <div className="mt-4 space-y-2">
                <div className="text-[12.5px] text-black/65">{progressText(g, c.id)}</div>
                {e.sessionsDone < c.sessions ? <button onClick={() => go('/prep/' + c.id)} className="w-full rounded-md py-2.5 text-[14px] font-bold text-white" style={{ background: X }}>Prep session</button>
                  : <button onClick={() => go('/exam/' + c.id)} className="w-full rounded-md py-2.5 text-[14px] font-bold text-white" style={{ background: XG }}>{g.time.day >= earliest ? 'Sit the exam' : `Exam opens ${fmtDate(earliest)}`}</button>}
                {e.examScore !== undefined && <div className="text-[12px] text-black/55">Last attempt: {Math.round(e.examScore * 100)}%</div>}
              </div>
            ) : locked ? <div className="mt-4 flex items-center gap-2 rounded-md bg-black/5 px-3 py-2 text-[13px]"><Lock size={14} /> Candidates must be at career stage {Math.max(2, c.stage - 1)} ({STAGES[Math.max(2, c.stage - 1) - 1].name}) or above.</div>
            : <button onClick={() => { const r = act((s) => enroll(s, c.id)); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'good' : 'bad'); }} className="mt-4 w-full rounded-md py-2.5 text-[14px] font-bold text-white" style={{ background: X }}>Register as a candidate</button>}
          {msg && <div className={`mt-3 rounded-md px-3 py-2 text-[12.5px] font-semibold ${msg.ok ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fee2e2] text-[#991b1b]'}`}>{msg.text}</div>}
        </div>
      </div>
    </div>
  );
}

function ApexMy({ g, go }: { g: GameState; go: (u: string) => void }) {
  const mine = g.enrollments.filter((e) => COURSE_BY_ID[e.courseId].platform === 'apex' && !e.completed);
  return (
    <div className="mx-auto max-w-[860px] px-5 py-8 font-sans">
      <h1 className="font-serif text-[28px] font-bold">My candidacy</h1>
      <h2 className="mb-2 mt-4 text-[15px] font-bold">Credentials held</h2>
      {!g.certificates.length && <div className="text-[13px] text-black/55">None yet.</div>}
      <div className="flex flex-wrap gap-2">{g.certificates.map((id) => <span key={id} className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[13px] shadow-sm"><BadgeCheck size={15} color={XG} /> {CERTS[id]?.name ?? id}</span>)}</div>
      <h2 className="mb-2 mt-6 text-[15px] font-bold">In preparation</h2>
      {!mine.length && <div className="rounded-lg bg-white p-6 text-center text-[13.5px] text-black/60">Not registered for anything. <A to="/" go={go} className="font-semibold underline" style={{ color: X }}>Browse certifications</A></div>}
      {mine.map((e) => {
        const c = COURSE_BY_ID[e.courseId];
        return <A key={c.id} to={'/cert/' + c.id} go={go} className="mb-2 block rounded-lg bg-white p-4 shadow-sm hover:shadow-md"><div className="text-[14.5px] font-bold">{c.title}</div><div className="text-[12.5px] text-black/60">{progressText(g, c.id)}</div></A>;
      })}
    </div>
  );
}

function Verify({ g }: { g: GameState }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<string | null>(null);
  const check = () => {
    const name = q.trim().toLowerCase();
    if (!name) return;
    if (name === g.character.name.toLowerCase()) setRes(g.certificates.length ? `${g.character.name} holds: ${g.certificates.map((c) => CERTS[c]?.name ?? c).join(', ')}.` : `${g.character.name} holds no Apex credentials yet.`);
    else setRes(`No credentials on record for “${q.trim()}”. Employers use this page to check claims on resumes.`);
  };
  return (
    <div className="mx-auto max-w-[620px] px-5 py-10 font-sans">
      <h1 className="font-serif text-[28px] font-bold">Verify a credential</h1>
      <p className="mt-1 text-[13.5px] text-black/60">Search by full name, as written on the certificate.</p>
      <div className="mt-4 flex gap-2"><input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && check()} placeholder="Full name" className="flex-1 rounded-md border border-black/15 bg-white px-3 py-2 text-[14px]" /><button onClick={check} className="flex items-center gap-1.5 rounded-md px-4 text-[14px] font-bold text-white" style={{ background: X }}><Search size={15} /> Verify</button></div>
      {res && <div className="mt-4 rounded-md bg-white p-4 text-[14px] shadow-sm">{res}</div>}
    </div>
  );
}

// ================================================================ Campus Online
const K = '#7f1d1d';
const MBA = COURSE_BY_ID.cp_mba;
const MODULES = ['Strategy and competitive advantage', 'Corporate finance for leaders', 'Leading people and culture', 'Operations at scale', 'Marketing and brand', 'Negotiation and deal-making', 'Data-driven decisions', 'Ethics and governance', 'Entrepreneurship', 'Capstone: a board-level plan'];

export function CampusSite(p: SiteProps) {
  const { path, go } = p;
  const g = useGame((s) => s.game!);
  let page;
  if (path === '/') page = <MbaHome g={g} go={go} />;
  else if (path === '/curriculum') page = <Curriculum go={go} />;
  else if (path === '/faculty') page = <Faculty />;
  else if (path === '/admissions') page = <Admissions g={g} go={go} />;
  else if (path === '/study') page = <div className="mx-auto max-w-[760px] px-5 py-6"><StudySession courseId="cp_mba" color={K} onExit={() => go('/admissions')} /></div>;
  else if (path === '/capstone') page = <div className="mx-auto max-w-[760px] px-5 py-6"><ExamRunner courseId="cp_mba" color={K} onExit={() => go('/admissions')} /></div>;
  else page = <NotFound go={go} home="/" brand="Campus Online" color={K} />;
  return (
    <div className="min-h-full bg-[#fbf9f6] text-[#1c1410]" style={{ fontFamily: 'var(--site-body)' }}>
      <header className="border-b-2 bg-white" style={{ borderColor: K }}>
        <div className="mx-auto flex max-w-[1000px] items-center gap-6 px-5 py-4">
          <A to="/" go={go} className="flex items-center"><Logos.campus /></A>
          <nav className="ml-auto flex gap-5 font-sans text-[13px]"><A to="/curriculum" go={go} className="hover:underline">Curriculum</A><A to="/faculty" go={go} className="hover:underline">Faculty</A><A to="/admissions" go={go} className="font-semibold hover:underline" style={{ color: K }}>Admissions</A></nav>
        </div>
      </header>
      {page}
      <footer className="mt-10 px-5 py-6 text-center font-sans text-[11.5px] text-black/50">Campus Online School of Business · Executive education for Port Halden’s leaders</footer>
    </div>
  );
}

function MbaHome({ g, go }: { g: GameState; go: (u: string) => void }) {
  return (
    <div className="mx-auto max-w-[1000px] px-5 py-10">
      <div className="grid grid-cols-[1.25fr_1fr] items-center gap-10">
      <div>
      <div className="text-[13px] font-sans font-bold uppercase tracking-[0.2em]" style={{ color: K }}>Executive MBA</div>
      <h1 className="display mt-2 max-w-[700px] text-[46px] font-semibold italic leading-[1.05]">For leaders ready for the corner office.</h1>
      <p className="mt-3 max-w-[640px] font-sans text-[15px] text-black/65">Twenty-four sessions over at least forty days, a capstone exam, and a credential boards recognise. Open to senior professionals (career stage 4 and above).</p>
      <div className="mt-6 flex gap-3 font-sans">
        <button onClick={() => go('/admissions')} className="rounded px-5 py-2.5 text-[14px] font-semibold text-white" style={{ background: K }}>{enrolment(g, 'cp_mba') ? 'Continue your studies' : 'Apply now'}</button>
        <button onClick={() => go('/curriculum')} className="rounded border px-5 py-2.5 text-[14px]" style={{ borderColor: K, color: K }}>See the curriculum</button>
      </div>
      </div>
      <figure className="relative">
        <img src={photo('c_chess')} alt="" className="h-[320px] w-full rounded-sm object-cover shadow-[12px_12px_0_#7f1d1d]" />
        <figcaption className="mt-4 font-sans text-[11px] text-black/45">Strategy seminar, Halden Hall</figcaption>
      </figure>
      </div>
      <div className="mt-10 grid grid-cols-3 gap-4 font-sans text-[13.5px]">
        {[[GraduationCap, `$${MBA.cost.toLocaleString()}`, 'tuition, all-inclusive'], [CalendarDays, `${MBA.minDays}+ days`, `${MBA.sessions} sessions and a capstone`], [Users, 'Stage 4+', 'senior professionals only']].map(([I, a, b]) => {
          const Icon = I as typeof Users;
          return <div key={b as string} className="rounded-lg bg-white p-5 shadow-sm"><Icon size={22} color={K} /><div className="mt-2 text-[20px] font-bold">{a as string}</div><div className="text-black/60">{b as string}</div></div>;
        })}
      </div>
    </div>
  );
}

function Curriculum({ go }: { go: (u: string) => void }) {
  return (
    <div className="mx-auto max-w-[760px] px-5 py-10">
      <h1 className="display text-[36px] font-semibold">Curriculum</h1>
      <ol className="mt-4 divide-y divide-black/10 rounded-lg bg-white font-sans shadow-sm">{MODULES.map((m, i) => <li key={m} className="flex gap-4 px-5 py-3 text-[14px]"><span className="w-6 font-bold" style={{ color: K }}>{i + 1}</span>{m}</li>)}</ol>
      <p className="mt-4 font-sans text-[13.5px]">Ready? <A to="/admissions" go={go} className="font-semibold underline" style={{ color: K }}>Start your application</A></p>
    </div>
  );
}

function Faculty() {
  const people = [['Prof. Ingrid Malmqvist', 'Strategy'], ['Dr. Kofi Asante', 'Corporate finance'], ['Prof. Elena Duarte', 'Leadership'], ['Dr. Rafael Kim', 'Operations'], ['Prof. Ayesha Bello', 'Negotiation'], ['Dr. Lars Hoffmann', 'Entrepreneurship']];
  return (
    <div className="mx-auto max-w-[860px] px-5 py-10">
      <h1 className="text-[32px] font-bold">Faculty</h1>
      <div className="mt-4 grid grid-cols-3 gap-3 font-sans">{people.map(([n, t]) => <div key={n} className="rounded-lg bg-white p-4 shadow-sm"><div className="flex h-12 w-12 items-center justify-center rounded-full text-[17px] font-bold text-white" style={{ background: K }}>{n.split(' ').slice(-1)[0][0]}</div><div className="mt-2 text-[14px] font-bold">{n}</div><div className="text-[12.5px] text-black/55">{t}</div></div>)}</div>
    </div>
  );
}

function Admissions({ g, go }: { g: GameState; go: (u: string) => void }) {
  const act = useGame((s) => s.act);
  const [msg, setMsg] = useState<Msg>(null);
  const e = enrolment(g, 'cp_mba');
  const has = g.certificates.includes('cert_exec');
  const open = courseUnlocked(g, MBA);
  return (
    <div className="mx-auto max-w-[680px] px-5 py-10 font-sans">
      <h1 className="font-serif text-[32px] font-bold">Admissions</h1>
      <div className="mt-4 rounded-lg bg-white p-6 shadow-sm">
        {has ? <div className="flex items-center gap-2 text-[14.5px] font-semibold text-[#166534]"><CheckCircle2 size={18} /> You are a graduate of the Executive MBA.</div>
          : e ? (
            <>
              <div className="text-[15px] font-bold">You are enrolled</div>
              <div className="mt-1 text-[13.5px] text-black/65">{progressText(g, 'cp_mba')}</div>
              <div className="mt-4 flex gap-2">
                {e.sessionsDone < MBA.sessions ? <button onClick={() => go('/study')} className="rounded px-5 py-2.5 text-[14px] font-semibold text-white" style={{ background: K }}>Attend a session</button> : <button onClick={() => go('/capstone')} className="rounded px-5 py-2.5 text-[14px] font-semibold text-white" style={{ background: K }}>Capstone exam</button>}
              </div>
            </>
          ) : !open ? <div className="flex items-start gap-2 text-[14px]"><Lock size={16} className="mt-0.5" /> Applicants must be at career stage 4 (Senior) or above. Come back when your career gets there.</div>
          : (
            <>
              <div className="text-[15px] font-bold">Application</div>
              <p className="mt-1 text-[13.5px] text-black/65">Tuition is ${MBA.cost.toLocaleString()}, paid on enrolment from your main account. Sessions use a course slot like any other course.</p>
              <button onClick={() => { const r = act((s) => enroll(s, 'cp_mba')); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'level' : 'bad'); }} className="mt-4 rounded px-5 py-2.5 text-[14px] font-semibold text-white" style={{ background: K }}>Enrol for ${MBA.cost.toLocaleString()}</button>
            </>
          )}
        {msg && <div className={`mt-3 rounded px-3 py-2 text-[13px] font-semibold ${msg.ok ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fee2e2] text-[#991b1b]'}`}>{msg.text}</div>}
      </div>
    </div>
  );
}
