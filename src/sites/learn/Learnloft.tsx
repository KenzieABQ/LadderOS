import { useState } from 'react';
import { GraduationCap, Search, Lock, Clock, BookOpen, Star, PlayCircle, CheckCircle2, Award, Tag } from '../iconsets/pi';
import { useGame } from '../../store/game';
import type { SiteProps } from '../types';
import type { GameState, Course, CareerPath } from '../../engine/types';
import { A, NotFound } from '../kit';
import { COURSES, COURSE_BY_ID } from '../../config/catalog';
import { SKILLS, PATH_NAMES } from '../../config/skills';
import { STAGES } from '../../config/careers';
import { enroll, courseUnlocked } from '../../engine/courses';
import { seeded } from '../../engine/rng';
import { fmtDate } from '../../engine/calendar';
import { sfx } from '../../os/sound';
import { StudySession, TOPICS, progressText } from './common';
import { Logos } from '../logos';
import { photo } from '../../assets/photos';

const C = '#7c3aed';
const LL = COURSES.filter((c) => c.platform === 'learnloft');
const LEVEL = ['', 'Starter', 'Beginner', 'Intermediate', 'Advanced', 'Expert'];
const PATHS: (CareerPath | 'general')[] = ['service', 'tech', 'finance', 'health', 'creative', 'engineering', 'general'];

const price = (g: GameState, c: Course) => (g.flags.learnloftPromo ? Math.round(c.cost * 0.8 * 100) / 100 : c.cost);
const enrolment = (g: GameState, id: string) => g.enrollments.find((e) => e.courseId === id && !e.completed);
const finished = (g: GameState, id: string) => g.enrollments.some((e) => e.courseId === id && e.completed);

/** Course thumbnails: a photo for the skill's field, tinted in one of the course's two colours. */
export const SKILL_PIC: Record<string, string> = {
  programming: 'c_code', systems: 'c_code', accounting: 'c_money', analysis: 'c_money', medicine: 'c_health', design: 'c_design', writing: 'c_design',
  engineering: 'c_build', mechanics: 'c_build', sales: 'c_talk', management: 'c_talk', communication: 'c_talk', negotiation: 'c_chess', customerService: 'c_coffee', patientCare: 'c_health',
};
function Cover({ c, h = 110 }: { c: Course; h?: number }) {
  const r = seeded('ll-cover', c.id);
  const hues = ['#7c3aed', '#2563eb', '#db2777', '#059669', '#d97706', '#0891b2'];
  const a = r.pick(hues);
  const b = r.pick(hues.filter((x) => x !== a));
  const pic = photo(SKILL_PIC[c.skill] ?? 'c_coffee');
  return (
    <div className="relative overflow-hidden rounded-t-xl" style={{ height: h, background: pic ? `linear-gradient(160deg, ${a}cc, ${b}33 70%), url(${pic}) center/cover` : `linear-gradient(135deg, ${a}, ${b})` }}>
      <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/15" />
      <div className="absolute bottom-2 left-3 right-3 text-[13px] font-bold leading-tight text-white drop-shadow">{SKILLS[c.skill].name}</div>
    </div>
  );
}

export function LearnloftSite(p: SiteProps) {
  const { path, go, query } = p;
  const g = useGame((s) => s.game!);
  const parts = path.split('/').filter(Boolean);
  const [q, setQ] = useState(query.q ?? '');
  let page;
  if (path === '/') page = <Home g={g} go={go} />;
  else if (path === '/courses') page = <Catalog g={g} go={go} query={query} />;
  else if (parts[0] === 'course' && COURSE_BY_ID[parts[1]]?.platform === 'learnloft') page = <CoursePage g={g} go={go} c={COURSE_BY_ID[parts[1]]} />;
  else if (parts[0] === 'learn' && COURSE_BY_ID[parts[1]]?.platform === 'learnloft') page = <div className="mx-auto max-w-[760px] px-5 py-6"><div className="mb-3 text-[12px] text-black/50"><A to={'/course/' + parts[1]} go={go} className="hover:underline">{COURSE_BY_ID[parts[1]].title}</A> › Study</div><StudySession courseId={parts[1]} color={C} onExit={() => go('/course/' + parts[1])} /></div>;
  else if (path === '/my') page = <My g={g} go={go} />;
  else if (path === '/about') page = <About go={go} />;
  else page = <NotFound go={go} home="/" brand="Learnloft" color={C} />;
  return (
    <div className="min-h-full bg-[#faf8ff] text-[#1e1534]" style={{ fontFamily: 'var(--site-body)' }}>
      <header className="border-b border-black/5 bg-white">
        <div className="mx-auto flex max-w-[1080px] items-center gap-5 px-5 py-3">
          <A to="/" go={go} className="flex items-center"><Logos.learnloft /></A>
          <form className="flex flex-1 items-center gap-2 rounded-full bg-[#f3effe] px-4" onSubmit={(e) => { e.preventDefault(); go('/courses?q=' + encodeURIComponent(q)); }}>
            <Search size={15} className="text-black/40" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="What do you want to learn?" className="flex-1 bg-transparent py-2 text-[13.5px] outline-none" />
          </form>
          <A to="/courses" go={go} className="text-[13.5px] font-semibold hover:underline">Courses</A>
          <A to="/my" go={go} className="rounded-full px-4 py-1.5 text-[13px] font-semibold text-white" style={{ background: C }}>My learning</A>
        </div>
      </header>
      {g.flags.learnloftPromo && <div className="bg-[#fde68a] py-1.5 text-center text-[12.5px] font-semibold"><Tag size={13} className="mr-1 inline" /> Your 20% returning-learner discount is applied to every course.</div>}
      {page}
      <footer className="mt-10 border-t border-black/5 bg-white px-5 py-6 text-center text-[12px] text-black/50">Learnloft · learn at your own pace · <A to="/about" go={go} className="underline">How it works</A> · Need a certificate? <A to="apexcert.org" go={go} className="underline">Apex Certification</A></footer>
    </div>
  );
}

function CourseCard({ c, g, go }: { c: Course; g: GameState; go: (u: string) => void }) {
  const r = seeded('ll-rating', c.id);
  const locked = !courseUnlocked(g, c);
  const e = enrolment(g, c.id);
  return (
    <A to={'/course/' + c.id} go={go} className={`block overflow-hidden rounded-xl bg-white shadow-sm transition hover:shadow-md ${locked ? 'opacity-70' : ''}`}>
      <Cover c={c} />
      <div className="p-3">
        <div className="line-clamp-2 min-h-[38px] text-[14px] font-bold leading-snug">{c.title}</div>
        <div className="mt-1 flex items-center gap-2 text-[11.5px] text-black/55"><span>{LEVEL[c.stage]}</span><span>·</span><span>{c.sessions} sessions</span><span className="flex items-center gap-0.5"><Star size={11} fill="#f59e0b" color="#f59e0b" />{(4.2 + r.float(0, 0.75)).toFixed(1)}</span></div>
        <div className="mt-1.5 flex items-center justify-between">
          <b className="text-[15px]">${price(g, c)}</b>
          {finished(g, c.id) ? <span className="text-[11px] font-bold text-[#15803d]">Completed</span> : e ? <span className="text-[11px] font-bold" style={{ color: C }}>Enrolled</span> : locked ? <span className="flex items-center gap-1 text-[11px] text-black/50"><Lock size={11} /> Stage {Math.max(2, c.stage - 1)}+</span> : null}
        </div>
      </div>
    </A>
  );
}

function Home({ g, go }: { g: GameState; go: (u: string) => void }) {
  const active = g.enrollments.filter((e) => !e.completed && COURSE_BY_ID[e.courseId].platform === 'learnloft');
  const starter = LL.filter((c) => courseUnlocked(g, c) && !finished(g, c.id)).slice(0, 4);
  return (
    <div className="mx-auto max-w-[1080px] px-5 py-7">
      <div className="grid grid-cols-[1fr_340px] items-center gap-8 rounded-3xl px-8 py-9 text-white" style={{ background: `linear-gradient(110deg, ${C} 0%, rgba(79,70,229,.9) 55%, rgba(79,70,229,.55) 100%), url(${photo('c_code')}) center/cover` }}>
        <div>
          <h1 className="display text-[38px] font-bold leading-[1.08] tracking-[-0.02em]">Skills that move you up a rung.</h1>
          <p className="mt-2 text-[15px] opacity-90">Short sessions of two hours. Every session adds skill XP; finishing a course adds a bonus and a certificate of completion for your resume.</p>
          <button onClick={() => go('/courses')} className="mt-4 rounded-full bg-white px-5 py-2 text-[14px] font-bold" style={{ color: C }}>Browse {LL.length} courses</button>
        </div>
        <div className="grid grid-cols-2 gap-2 text-[12.5px]">
          {[['2 h', 'per session'], ['20', 'energy'], ['1/day', 'per course'], ['3', 'courses at once']].map(([a, b]) => <div key={b} className="rounded-xl bg-white/15 p-3 text-center"><div className="text-[20px] font-extrabold">{a}</div>{b}</div>)}
        </div>
      </div>
      {active.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 text-[19px] font-bold">Continue learning</h2>
          <div className="grid grid-cols-3 gap-3">
            {active.map((e) => {
              const c = COURSE_BY_ID[e.courseId];
              return <A key={c.id} to={'/learn/' + c.id} go={go} className="flex items-center gap-3 rounded-xl bg-white p-4 shadow-sm hover:shadow-md"><PlayCircle size={30} color={C} /><div><div className="text-[13.5px] font-bold">{c.title}</div><div className="text-[12px] text-black/55">{progressText(g, c.id)}</div></div></A>;
            })}
          </div>
        </>
      )}
      <h2 className="mb-3 mt-8 text-[19px] font-bold">{starter.length ? 'Open to you now' : 'Courses'}</h2>
      <div className="grid grid-cols-4 gap-3">{(starter.length ? starter : LL.slice(0, 4)).map((c) => <CourseCard key={c.id} c={c} g={g} go={go} />)}</div>
      <h2 className="mb-3 mt-8 text-[19px] font-bold">Browse by field</h2>
      <div className="grid grid-cols-7 gap-2">
        {PATHS.map((pa) => <A key={pa} to={'/courses?path=' + pa} go={go} className="rounded-xl bg-white p-3 text-center text-[13px] font-semibold shadow-sm hover:shadow-md">{pa === 'general' ? 'Workplace' : PATH_NAMES[pa]}</A>)}
      </div>
    </div>
  );
}

function Catalog({ g, go, query }: { g: GameState; go: (u: string) => void; query: Record<string, string> }) {
  const path = query.path ?? '';
  const words = (query.q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  const [onlyOpen, setOnlyOpen] = useState(false);
  const items = LL.filter((c) => (!path || SKILLS[c.skill].path === path) && words.every((w) => `${c.title} ${SKILLS[c.skill].name} ${TOPICS[c.skill].join(' ')}`.toLowerCase().includes(w)) && (!onlyOpen || courseUnlocked(g, c)));
  return (
    <div className="mx-auto max-w-[1080px] px-5 py-7">
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h1 className="text-[26px] font-extrabold">{query.q ? `Courses matching “${query.q}”` : path ? `${path === 'general' ? 'Workplace' : PATH_NAMES[path as CareerPath]} courses` : 'All courses'}</h1>
          <div className="mt-1 flex flex-wrap gap-1.5 text-[12.5px]">
            <A to="/courses" go={go} className={`rounded-full px-3 py-1 ${!path ? 'text-white' : 'bg-white'}`} style={!path ? { background: C } : undefined}>All</A>
            {PATHS.map((pa) => <A key={pa} to={'/courses?path=' + pa} go={go} className={`rounded-full px-3 py-1 ${path === pa ? 'text-white' : 'bg-white'}`} style={path === pa ? { background: C } : undefined}>{pa === 'general' ? 'Workplace' : PATH_NAMES[pa]}</A>)}
          </div>
        </div>
        <label className="flex items-center gap-1.5 text-[13px]"><input type="checkbox" checked={onlyOpen} onChange={(e) => setOnlyOpen(e.target.checked)} /> Only courses open to me</label>
      </div>
      {items.length ? <div className="grid grid-cols-4 gap-3">{items.map((c) => <CourseCard key={c.id} c={c} g={g} go={go} />)}</div> : <div className="rounded-xl bg-white p-8 text-center text-[13.5px] text-black/60">No courses match.</div>}
    </div>
  );
}

function CoursePage({ g, go, c }: { g: GameState; go: (u: string) => void; c: Course }) {
  const act = useGame((s) => s.act);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const r = seeded('ll-teacher', c.id);
  const teacher = r.pick(['Dr. Amara Quist', 'Felix Oduya', 'Hanne Vestergaard', 'Marco Delacroix', 'Priya Raman', 'Sun-hee Park', 'Tomas Ilves']);
  const e = enrolment(g, c.id);
  const done = finished(g, c.id);
  const locked = !courseUnlocked(g, c);
  const topics = Array.from({ length: c.sessions }, (_, i) => TOPICS[c.skill][i % TOPICS[c.skill].length]);
  return (
    <div className="mx-auto max-w-[1080px] px-5 py-7">
      <div className="mb-3 text-[12px] text-black/50"><A to="/courses" go={go} className="hover:underline">Courses</A> › {SKILLS[c.skill].name}</div>
      <div className="grid grid-cols-[1fr_320px] gap-7">
        <div>
          <h1 className="text-[30px] font-extrabold leading-tight">{c.title}</h1>
          <div className="mt-1 text-[14px] text-black/60">with {teacher} · {LEVEL[c.stage]} · {SKILLS[c.skill].name}</div>
          <p className="mt-4 text-[14.5px]">Build real {SKILLS[c.skill].name.toLowerCase()} skill in {c.sessions} focused sessions. Each session is a short lesson and a quick check; the course completes after at least {c.minDays} days so it actually sticks.</p>
          <h2 className="mb-2 mt-6 text-[17px] font-bold">Syllabus</h2>
          <ol className="divide-y divide-black/5 rounded-xl bg-white shadow-sm">
            {topics.map((t, i) => {
              const did = done || (e && i < e.sessionsDone);
              return <li key={i} className="flex items-center gap-3 px-4 py-2.5 text-[13.5px]">{did ? <CheckCircle2 size={16} className="text-[#15803d]" /> : <BookOpen size={16} className="text-black/35" />}<span className="w-[78px] text-black/50">Session {i + 1}</span>{t}</li>;
            })}
          </ol>
        </div>
        <div className="h-fit overflow-hidden rounded-2xl bg-white shadow-sm">
          <Cover c={c} h={130} />
          <div className="p-5">
            <div className="text-[28px] font-extrabold">${price(g, c)}{g.flags.learnloftPromo && <span className="ml-2 text-[14px] font-normal text-black/40 line-through">${c.cost}</span>}</div>
            <ul className="mt-2 space-y-1 text-[13px] text-black/70">
              <li className="flex items-center gap-2"><Clock size={14} /> {c.sessions} × 2-hour sessions, {c.minDays}+ days</li>
              <li className="flex items-center gap-2"><Star size={14} /> about {Math.round((c.xpPerSession * c.sessions + c.xpPerSession * 1.5) / 100) * 100} {SKILLS[c.skill].name} XP</li>
              <li className="flex items-center gap-2"><Award size={14} /> Certificate of completion</li>
            </ul>
            {done ? <div className="mt-4 rounded-lg bg-[#dcfce7] px-3 py-2 text-[13px] font-semibold text-[#166534]">You completed this course.</div>
              : e ? (
                <>
                  <div className="mt-4 text-[12.5px] text-black/60">{progressText(g, c.id)}</div>
                  {e.sessionsDone < c.sessions && <button onClick={() => go('/learn/' + c.id)} className="mt-2 w-full rounded-full py-2.5 text-[14px] font-bold text-white" style={{ background: C }}>Study now</button>}
                </>
              ) : locked ? <div className="mt-4 flex items-center gap-2 rounded-lg bg-black/5 px-3 py-2 text-[13px]"><Lock size={14} /> Opens at career stage {Math.max(2, c.stage - 1)} ({STAGES[Math.max(2, c.stage - 1) - 1].name}).</div>
              : <button onClick={() => { const res = act((s) => enroll(s, c.id)); setMsg({ ok: res.ok, text: res.message }); sfx(res.ok ? 'good' : 'bad'); }} className="mt-4 w-full rounded-full py-2.5 text-[14px] font-bold text-white" style={{ background: C }}>Enroll</button>}
            {msg && <div className={`mt-3 rounded-lg px-3 py-2 text-[12.5px] font-semibold ${msg.ok ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fee2e2] text-[#991b1b]'}`}>{msg.text}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}

function My({ g, go }: { g: GameState; go: (u: string) => void }) {
  const mine = g.enrollments.filter((e) => COURSE_BY_ID[e.courseId].platform === 'learnloft');
  const active = mine.filter((e) => !e.completed);
  const done = mine.filter((e) => e.completed);
  return (
    <div className="mx-auto max-w-[860px] px-5 py-7">
      <h1 className="text-[26px] font-extrabold">My learning</h1>
      <div className="mt-1 text-[13px] text-black/55">{active.length} of 3 course slots in use (including Apex and Campus courses: {g.enrollments.filter((e) => !e.completed).length}).</div>
      <h2 className="mb-2 mt-5 text-[16px] font-bold">In progress</h2>
      {!active.length && <div className="rounded-xl bg-white p-6 text-center text-[13.5px] text-black/60">Nothing in progress. <A to="/courses" go={go} className="font-semibold underline" style={{ color: C }}>Find a course</A></div>}
      {active.map((e) => {
        const c = COURSE_BY_ID[e.courseId];
        const pct = Math.round((e.sessionsDone / c.sessions) * 100);
        return (
          <div key={c.id} className="mb-2 flex items-center gap-4 rounded-xl bg-white p-4 shadow-sm">
            <div className="flex-1">
              <A to={'/course/' + c.id} go={go} className="text-[14.5px] font-bold hover:underline">{c.title}</A>
              <div className="text-[12px] text-black/55">{progressText(g, c.id)} Started {fmtDate(e.startedDay)}.</div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/10"><div className="h-full" style={{ width: pct + '%', background: C }} /></div>
            </div>
            {e.sessionsDone < c.sessions && <button onClick={() => go('/learn/' + c.id)} disabled={e.lastSessionDay === g.time.day} className="rounded-full px-4 py-2 text-[13px] font-bold text-white disabled:opacity-40" style={{ background: C }}>{e.lastSessionDay === g.time.day ? 'Done today' : 'Study'}</button>}
          </div>
        );
      })}
      <h2 className="mb-2 mt-6 text-[16px] font-bold">Completed</h2>
      {!done.length && <div className="text-[13px] text-black/55">No finished courses yet. Completion certificates go to Files › Certificates.</div>}
      {done.map((e) => <div key={e.courseId} className="mb-1.5 flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-[13.5px] shadow-sm"><CheckCircle2 size={16} className="text-[#15803d]" /> {COURSE_BY_ID[e.courseId].title}</div>)}
    </div>
  );
}

function About({ go }: { go: (u: string) => void }) {
  return (
    <div className="mx-auto max-w-[760px] px-5 py-7 text-[14px] leading-relaxed">
      <h1 className="mb-3 text-[26px] font-extrabold">How Learnloft works</h1>
      <p>Courses are made of two-hour sessions. You can do one session per course per day, and take up to three courses at once. Every session gives skill XP; a quick check at the end decides how much sticks.</p>
      <p className="mt-3">Courses have a minimum length. If you finish the sessions early, the course completes on its own once that time has passed, with a bonus of XP and a certificate of completion in Files.</p>
      <p className="mt-3">Many promotions need a skill level more than a course. Professional licences (nursing, electrical, accounting…) are exams run by <A to="apexcert.org" go={go} className="font-semibold underline" style={{ color: C }}>Apex Certification</A>.</p>
    </div>
  );
}
