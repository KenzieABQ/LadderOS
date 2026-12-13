import { COURSE_BY_ID, COURSES, CERTS } from '../config';
import { ENERGY, TIME } from '../config/economy';
import type { GameState, ActionResult, Course } from './types';
import { ok, fail } from './types';
import { round2, notify, log, clamp } from './util';
import { spend } from './bank';
import { spendTime } from './clock';
import { addXp } from './skills';
import { addFile } from './files';
import { sendMail } from './mail';
import { playerStage, currentStage } from './jobs';
import { fmtDate } from './calendar';
import { SKILLS } from '../config/skills';
import { examTest } from './generators/tests';
import { Rng, hashSeed } from './rng';

export function courseUnlocked(s: GameState, c: Course): boolean {
  const st = Math.max(playerStage(s), currentStage(s));
  if (c.stage <= 1) return true;
  return st >= Math.max(2, c.stage - 1);
}

export function availableCourses(s: GameState, platform?: Course['platform']) {
  return COURSES.filter((c) => (!platform || c.platform === platform));
}

export function enroll(s: GameState, courseId: string): ActionResult {
  const c = COURSE_BY_ID[courseId];
  if (!c) return fail('Unknown course.');
  if (!courseUnlocked(s, c)) return fail(c.stage <= 2 ? 'Courses unlock at career stage 2 (Entry).' : `This course is for stage ${c.stage - 1}+ learners.`);
  if (s.enrollments.some((e) => e.courseId === courseId && !e.completed)) return fail('You are already enrolled.');
  if (c.cert && s.certificates.includes(c.cert)) return fail('You already hold this certificate.');
  if (s.enrollments.filter((e) => !e.completed).length >= 3) return fail('You can take at most three courses at a time.');
  const price = s.flags.learnloftPromo && c.platform === 'learnloft' ? round2(c.cost * 0.8) : c.cost;
  if (!spend(s, price, `${c.platform === 'apex' ? 'Apex Certification' : c.platform === 'campus' ? 'Campus Online' : 'Learnloft'}: ${c.title}`, 'education')) return fail(`You need $${price}.`);
  s.enrollments.push({ courseId, startedDay: s.time.day, sessionsDone: 0, lastSessionDay: 0, completed: false });
  addFile(s, `Receipt - ${c.title}.pdf`, 'documents', 'receipt', `Receipt\n${c.title}\nPaid: $${price}\nDate: ${fmtDate(s.time.day, true)}`);
  return ok(`Enrolled in ${c.title}. ${c.sessions} sessions, at least ${c.minDays} days.`);
}

export function canStudy(s: GameState, courseId: string): ActionResult {
  const e = s.enrollments.find((x) => x.courseId === courseId && !x.completed);
  const c = COURSE_BY_ID[courseId];
  if (!e || !c) return fail('Not enrolled.');
  if (e.sessionsDone >= c.sessions) return fail(c.exam ? 'All sessions done: take the final exam.' : 'All sessions done.');
  if (e.lastSessionDay === s.time.day) return fail('One session per course per day. Let it sink in.');
  if (s.energy < ENERGY.course) return fail('Not enough energy to study (needs 20).');
  return ok('ready');
}

export function studySession(s: GameState, courseId: string, focus = 0.7): ActionResult {
  const chk = canStudy(s, courseId);
  if (!chk.ok) return chk;
  const t = spendTime(s, TIME.durations.course);
  if (!t.ok) return t;
  const e = s.enrollments.find((x) => x.courseId === courseId && !x.completed)!;
  const c = COURSE_BY_ID[courseId];
  s.energy -= ENERGY.course;
  e.sessionsDone++;
  e.lastSessionDay = s.time.day;
  s.flags.sessionsTotal = ((s.flags.sessionsTotal as number) || 0) + 1;
  const shelf = s.items.some((i) => i.catalogId === 'dc_shelf') ? 1.02 : 1;
  addXp(s, c.skill, c.xpPerSession * (0.75 + 0.5 * clamp(focus, 0, 1)) * shelf);
  if (e.sessionsDone >= c.sessions && !c.exam) return finishCourse(s, courseId);
  return ok(`Session ${e.sessionsDone}/${c.sessions} complete.`);
}

export function examReady(s: GameState, courseId: string): ActionResult {
  const e = s.enrollments.find((x) => x.courseId === courseId && !x.completed);
  const c = COURSE_BY_ID[courseId];
  if (!e || !c?.exam) return fail('No exam for this course.');
  if (e.sessionsDone < c.sessions) return fail(`Finish all ${c.sessions} sessions first.`);
  const earliest = e.startedDay + c.minDays;
  if (s.time.day < earliest) return fail(`The exam opens on ${fmtDate(earliest)} (minimum course length ${c.minDays} days).`);
  if (s.energy < ENERGY.course) return fail('Not enough energy for the exam.');
  return ok('ready');
}

export function takeExam(s: GameState, courseId: string, score: number): ActionResult {
  const chk = examReady(s, courseId);
  if (!chk.ok) return chk;
  const t = spendTime(s, 90);
  if (!t.ok) return t;
  s.energy -= ENERGY.course;
  const e = s.enrollments.find((x) => x.courseId === courseId && !x.completed)!;
  const c = COURSE_BY_ID[courseId];
  e.examScore = round2(score);
  s.flags['exam_' + courseId] = Number(s.flags['exam_' + courseId] || 0) + 1;
  if (score < 0.6) {
    e.sessionsDone = Math.max(0, c.sessions - 2);
    return fail(`Exam failed (${Math.round(score * 100)}%, pass mark 60%). Review two more sessions and retake.`);
  }
  return finishCourse(s, courseId);
}

function finishCourse(s: GameState, courseId: string): ActionResult {
  const e = s.enrollments.find((x) => x.courseId === courseId && !x.completed)!;
  const c = COURSE_BY_ID[courseId];
  if (!c.exam && s.time.day < e.startedDay + c.minDays) {
    // sessions done early: completes automatically when the minimum length passes (dailyCourses)
    e.sessionsDone = c.sessions;
    return ok(`All sessions done. The course completes on ${fmtDate(e.startedDay + c.minDays)}.`);
  }
  e.completed = true;
  s.stats.coursesDone++;
  addXp(s, c.skill, c.xpPerSession * 1.5);
  if (c.cert) {
    s.certificates.push(c.cert);
    const cert = CERTS[c.cert];
    const content = `CERTIFICATE\n\n${cert.name}\n\nawarded to ${s.character.name}\nby ${cert.issuer}\non ${fmtDate(s.time.day, true)}${e.examScore ? `\n\nExam score: ${Math.round(e.examScore * 100)}%` : ''}`;
    addFile(s, `${cert.name}.pdf`, 'certificates', 'cert', content);
    sendMail(s, { from: 'certs@apexcert.org', fromName: cert.issuer, subject: `Congratulations: ${cert.name}`, body: `${content}\n\nA copy has been saved to Files › Certificates.`, category: 'system' });
    s.character.reputation = clamp(s.character.reputation + 0.03, 0, 1);
    log(s, `Earned ${cert.name}.`, 'level');
    notify(s, 'Certificate earned', cert.name, 'level', 'files', 'certificates');
    return ok(`You earned the ${cert.name}!`);
  }
  addFile(s, `${c.title} - completion.pdf`, 'certificates', 'cert', `Certificate of completion\n${c.title}\n${s.character.name}\n${fmtDate(s.time.day, true)}`);
  return ok(`Course complete: ${c.title}.`);
}

export function dailyCourses(s: GameState) {
  for (const e of s.enrollments) {
    const c = COURSE_BY_ID[e.courseId];
    if (!e.completed && !c.exam && e.sessionsDone >= c.sessions && s.time.day >= e.startedDay + c.minDays) {
      finishCourse(s, e.courseId);
      notify(s, 'Course complete', c.title, 'level');
    }
  }
}

/** Exam paper: generated from the course's field, different for every attempt. */
export function examQuestions(s: GameState, courseId: string, n = 8) {
  const c = COURSE_BY_ID[courseId];
  const e = s.enrollments.find((x) => x.courseId === courseId && !x.completed);
  const attempt = Number(s.flags['exam_' + courseId] || 0);
  const path = c.path ?? SKILLS[c.skill].path;
  return examTest(path, new Rng(hashSeed(s.seed, 'exam', courseId, attempt, e?.startedDay ?? 0)), n);
}

/** Three quick check questions at the end of a study session. */
export function lessonCheck(s: GameState, courseId: string) {
  const c = COURSE_BY_ID[courseId];
  const e = s.enrollments.find((x) => x.courseId === courseId && !x.completed);
  const path = c.path ?? SKILLS[c.skill].path;
  return examTest(path, new Rng(hashSeed(s.seed, 'lesson', courseId, e?.sessionsDone ?? 0, s.time.day)), 3);
}
