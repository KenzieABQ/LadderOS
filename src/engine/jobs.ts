import { JOB_BY_ID, JOB_TITLES, STAGES, NEGOTIATION, CERTS, DRESS_NAMES } from '../config/careers';
import { ENERGY, TIME, DIFFICULTY } from '../config/economy';
import { SKILLS, PATH_NAMES } from '../config/skills';
import type { Application, GameState, JobListing, JobTitle, Offer, ActionResult, Company, BoardId } from './types';
import { ok, fail } from './types';
import { clamp, round2, uid, useRng, notify, log } from './util';
import { sendMail, deliverReply } from './mail';
import { fmtDate, fmtTime } from './calendar';
import { spendTime } from './clock';
import { personName } from './generators/names';
import { questionsFor } from './generators/questions';
import { playerReferral } from './online';

export const company = (s: GameState, id: string) => s.companies.find((c) => c.id === id)!;
export const listing = (s: GameState, id: string) => s.listings.find((l) => l.id === id);
export const titleOf = (id: string) => JOB_BY_ID[id];

/** Highest stage the player has reached in their career so far. */
export function playerStage(s: GameState): number {
  let st = 1;
  for (const k of Object.keys(s.stageReached)) st = Math.max(st, Number(k));
  return st;
}

export function currentStage(s: GameState): number {
  if (s.businesses.length >= 2 || (s.businesses.length && s.flags.empire)) return 7;
  if (s.businesses.length) return 6;
  return s.job ? JOB_BY_ID[s.job.titleId].stage : 1;
}

export function dressLevel(s: GameState): number {
  return s.items.filter((i) => i.category === 'clothing').reduce((m, i) => Math.max(m, i.tier), 0);
}

export function computerTier(s: GameState): number {
  return s.items.filter((i) => i.category === 'computer').reduce((m, i) => Math.max(m, i.tier), 0);
}

/** Experience days that count toward a job of `stage`. */
export function experienceFor(s: GameState, stage: number): number {
  let d = 0;
  for (const [k, v] of Object.entries(s.stageDays)) if (Number(k) >= stage - 1) d += v;
  return d;
}

export interface Requirement {
  label: string;
  met: boolean;
  hard: boolean;
  have: string;
}

export function requirements(s: GameState, t: JobTitle): Requirement[] {
  const st = STAGES[t.stage - 1];
  const req: Requirement[] = [];
  const main = s.skills[t.main].level;
  const sec = s.skills[t.secondary].level;
  if (t.mainReq > 0) req.push({ label: `${SKILLS[t.main].name} level ${t.mainReq}`, met: main >= t.mainReq, hard: false, have: `level ${main}` });
  if (t.secondaryReq > 0) req.push({ label: `${SKILLS[t.secondary].name} level ${t.secondaryReq}`, met: sec >= t.secondaryReq, hard: false, have: `level ${sec}` });
  if (st.expDays > 0) {
    const exp = experienceFor(s, t.stage);
    req.push({ label: `${st.expDays} days of experience at stage ${t.stage - 1}+`, met: exp >= st.expDays, hard: true, have: `${exp} days` });
  }
  if (t.cert) req.push({ label: CERTS[t.cert].name, met: s.certificates.includes(t.cert), hard: true, have: s.certificates.includes(t.cert) ? 'yes' : 'missing' });
  if (t.project) req.push({ label: 'A completed portfolio project', met: s.projects > 0, hard: true, have: `${s.projects} projects` });
  if (t.computer) req.push({ label: `Computer tier ${t.computer}`, met: computerTier(s) >= t.computer, hard: true, have: `tier ${computerTier(s)}` });
  if (t.vehicle) req.push({ label: 'Own vehicle', met: !!s.vehicle, hard: true, have: s.vehicle ? 'yes' : 'no' });
  if (t.dress > 0) req.push({ label: `${DRESS_NAMES[t.dress]} clothes`, met: dressLevel(s) >= t.dress, hard: false, have: DRESS_NAMES[dressLevel(s)] });
  return req;
}

/** m in the hiring formula. */
export function skillMatch(s: GameState, t: JobTitle): number {
  const r1 = t.mainReq > 0 ? clamp(s.skills[t.main].level / t.mainReq, 0, 1) : 1;
  const r2 = t.secondaryReq > 0 ? clamp(s.skills[t.secondary].level / t.secondaryReq, 0, 1) : 1;
  return round2(Math.pow(r1, 1.6) * 0.7 + Math.pow(r2, 1.4) * 0.3);
}

/** t in the hiring formula: resume keywords vs listing keywords, plus a cover letter. */
export function tailoring(s: GameState, l: JobListing, resumeId: string, cover: boolean): number {
  const res = s.resumes.find((r) => r.id === resumeId);
  if (!res) return 0;
  const t = titleOf(l.titleId);
  const kwHit = l.keywords.filter((k) => res.keywords.includes(k)).length / Math.max(1, l.keywords.length);
  const skillHit = (res.skills.includes(t.main) ? 0.6 : 0) + (res.skills.includes(t.secondary) ? 0.4 : 0);
  return round2(clamp(kwHit * 0.6 + skillHit * 0.25 + (cover ? 0.15 : 0), 0, 1));
}

export function competition(s: GameState, l: JobListing): number {
  const t = titleOf(l.titleId);
  const boom = s.boom[t.path];
  const c = l.competition + (1 - boom) * 0.25 + (s.scenario === 'recession' && s.time.day < 360 ? 0.06 : 0);
  return round2(clamp(c, 0, 0.5));
}

/** P = min(0.90, max(0.05, b + 0.35m + 0.25i + 0.10t + 0.10r − c)). */
export function offerChance(b: number, m: number, i: number, t: number, r: number, c: number): number {
  return Math.min(0.9, Math.max(0.05, b + 0.35 * m + 0.25 * i + 0.1 * t + 0.1 * r - c));
}

export function interviewChance(s: GameState, l: JobListing, app: Pick<Application, 'tailoring' | 'testScore'>): number {
  const t = titleOf(l.titleId);
  const st = STAGES[t.stage - 1];
  const m = skillMatch(s, t);
  const p = st.interviewRate + 0.45 * (m - 0.75) + 0.22 * app.tailoring + 0.12 * s.character.reputation - 0.5 * competition(s, l) + (l.referral || playerReferral(s, l.companyId) ? 0.22 : 0) + (l.headhunter ? 0.5 : 0) + (app.testScore !== undefined ? (app.testScore - 0.5) * 0.2 : 0) + (Number(s.flags.rungsBoostUntil || 0) >= s.time.day ? 0.05 : 0);
  return round2(clamp(p, 0.03, 0.92));
}

// ---------------------------------------------------------------- listings
function boardFor(t: JobTitle, c: Company, r: { chance(p: number): boolean }): BoardId {
  if (t.stage <= 2 && (t.partTime || t.path === 'service') && r.chance(0.5)) return 'quickshift';
  if (t.stage >= 3 && r.chance(0.25)) return 'linkwell';
  if (c.size !== 'small' && r.chance(0.22)) return 'company';
  return 'rungs';
}

export function makeListing(s: GameState, t: JobTitle, c: Company, opts: Partial<JobListing> = {}): JobListing {
  return useRng(s, (r) => {
    const pay = Math.round(t.pay * c.payMult * s.boom[t.path] * r.float(0.94, 1.08) * DIFFICULTY[s.difficulty].payMult * (1 + s.legacyBonus));
    const kws = r.sample(t.keywords, Math.min(4, t.keywords.length));
    const l: JobListing = {
      id: r.id('jl'),
      titleId: t.id,
      companyId: c.id,
      pay,
      postedDay: s.time.day,
      expiresDay: s.time.day + r.int(6, 16),
      board: boardFor(t, c, r),
      competition: round2(r.float(0.04, 0.2) + (c.reputation - 0.5) * 0.12 + (t.stage >= 4 ? 0.05 : 0)),
      keywords: kws,
      questions: questionsFor(t.path, t.stage, r),
      test: c.formStyle === 'full' || (t.stage >= 3 && r.chance(0.4)),
      ...opts,
    };
    return l;
  });
}

/** Refresh the job market: drop expired listings and post new ones, biased toward the player's level. */
export function refreshListings(s: GameState, count?: number) {
  s.listings = s.listings.filter((l) => l.expiresDay >= s.time.day || s.applications.some((a) => a.listingId === l.id && ['pending', 'interview', 'offer'].includes(a.status)));
  const stage = Math.max(currentStage(s), playerStage(s));
  const target = count ?? 70;
  const open = s.listings.filter((l) => l.expiresDay >= s.time.day).length;
  const toAdd = Math.max(0, target - open);
  for (let i = 0; i < toAdd; i++) {
    const t = useRng(s, (r) => {
      const pool = JOB_TITLES.filter((x) => !x.legacy || x.legacy <= s.generation);
      return r.pickWeighted(pool, (x) => {
        const d = Math.abs(x.stage - stage - 0.4);
        return (d < 1 ? 5 : d < 2 ? 3 : d < 3 ? 1 : 0.35) * s.boom[x.path] * (x.stage === 1 ? 1.4 : 1);
      });
    });
    const c = useRng(s, (r) => r.pick(s.companies.filter((x) => x.path === t.path || (t.path === 'service' ? r.chance(0.15) : false)).concat(s.companies.filter((x) => x.path === t.path))));
    s.listings.push(makeListing(s, t, c));
  }
  if (s.listings.length > 220) s.listings.splice(0, s.listings.length - 220);
}

export function openListings(s: GameState, board?: BoardId) {
  return s.listings.filter((l) => l.expiresDay >= s.time.day && (!board || l.board === board || (board === 'rungs' && l.board === 'quickshift')) && !s.applications.some((a) => a.listingId === l.id));
}

// ---------------------------------------------------------------- applying
export interface ApplyOptions {
  resumeId: string;
  coverLetter?: boolean;
  testScore?: number;
  answers?: number[]; // indices chosen for screening questions
  referralCode?: string;
}

/** Referral codes found in the world (e.g. the old CV in the trash). */
export function referralCodeValid(s: GameState, l: JobListing, code: string): string | null {
  const c = code.trim().toUpperCase();
  if (!c) return null;
  if (c === 'OKAFOR-22') {
    if (s.flags.okaforUsed) return 'Mrs. Okafor’s referral was already used.';
    if (titleOf(l.titleId).stage > 2) return 'Mrs. Okafor can only vouch for entry-level jobs.';
    return '';
  }
  return 'That referral code is not recognised.';
}

export function apply(s: GameState, listingId: string, o: ApplyOptions): ActionResult {
  const l = listing(s, listingId);
  if (!l || l.expiresDay < s.time.day) return fail('This listing has closed.');
  if (s.applications.some((a) => a.listingId === listingId)) return fail('You already applied here.');
  if (!s.resumes.some((r) => r.id === o.resumeId)) return fail('Attach a resume first. Build one in Resume Builder.');
  if (s.job && s.job.listingId === listingId) return fail('You already work here.');
  if (s.energy < ENERGY.apply) return fail('Too tired to write another application. Sleep first.');
  const t = spendTime(s, TIME.durations.apply + (o.coverLetter ? 25 : 0));
  if (!t.ok) return t;
  s.energy -= ENERGY.apply;
  let refNote = '';
  if (o.referralCode?.trim()) {
    const problem = referralCodeValid(s, l, o.referralCode);
    if (problem) refNote = ` (${problem})`;
    else {
      l.referral = true;
      s.flags.okaforUsed = true;
      refNote = ' Your referral from Mrs. Okafor was attached.';
    }
  }
  const tail = tailoring(s, l, o.resumeId, !!o.coverLetter);
  // screening answers: each question has one weak answer (index 2) that hurts a little
  const penalty = (o.answers ?? []).filter((a) => a === 2).length * 0.04;
  const app: Application = {
    id: uid(s, 'ap'),
    listingId,
    day: s.time.day,
    resumeId: o.resumeId,
    coverLetter: !!o.coverLetter,
    tailoring: round2(clamp(tail - penalty, 0, 1)),
    testScore: o.testScore,
    status: 'pending',
    replyDay: s.time.day + (s.tutorial.active ? 0 : useRng(s, (r) => r.int(1, 5))),
  };
  s.applications.push(app);
  s.stats.applications++;
  const c = company(s, l.companyId);
  if (s.tutorial.active && l.tutorial) resolveApplication(s, app);
  return ok(`Application sent to ${c.name}.${refNote} ${s.tutorial.active ? '' : 'Replies usually take 1 to 5 days.'}`, { id: app.id });
}

export function withdraw(s: GameState, appId: string): ActionResult {
  const a = s.applications.find((x) => x.id === appId);
  if (!a || !['pending', 'interview', 'offer'].includes(a.status)) return fail('Nothing to withdraw.');
  a.status = 'withdrawn';
  s.interviews.filter((i) => i.applicationId === appId && i.status === 'scheduled').forEach((i) => (i.status = 'missed'));
  s.offers.filter((o) => o.applicationId === appId && o.status === 'open').forEach((o) => (o.status = 'withdrawn'));
  return ok('Application withdrawn.');
}

function hardMissing(s: GameState, t: JobTitle): string[] {
  return requirements(s, t).filter((r) => r.hard && !r.met).map((r) => r.label);
}

function rejectReason(s: GameState, l: JobListing, app: Application, phase: 'screen' | 'interview', score?: number): string {
  const t = titleOf(l.titleId);
  const miss = hardMissing(s, t);
  if (miss.length) return `The role requires: ${miss.join(', ')}.`;
  const m = skillMatch(s, t);
  if (m < 0.85) return `We chose a candidate with stronger ${SKILLS[t.main].name} (we look for level ${t.mainReq}+).`;
  if (phase === 'interview' && score !== undefined && score < 0.55) return 'Other candidates gave more convincing interview answers.';
  if (t.dress > dressLevel(s)) return `Honest feedback: you didn't look the part. This role expects ${DRESS_NAMES[t.dress].toLowerCase()} attire.`;
  if (app.tailoring < 0.4) return `Your resume didn't speak to what we asked for (${l.keywords.slice(0, 3).join(', ')}).`;
  return `We had ${120 + Math.round(competition(s, l) * 900)} applicants for this role.`;
}

/** Decide what happens to an application on its reply day. */
export function resolveApplication(s: GameState, app: Application) {
  const l = listing(s, app.listingId);
  if (!l) {
    app.status = 'ghosted';
    return;
  }
  const t = titleOf(l.titleId);
  const c = company(s, l.companyId);
  let outcome: 'ghost' | 'reject' | 'invite';
  if (s.tutorial.active && l.tutorial) outcome = l.tutorial === 'ghost' ? 'ghost' : l.tutorial === 'reject' ? 'reject' : 'invite';
  else if (hardMissing(s, t).length) outcome = useRng(s, (r) => (r.chance(0.25) ? 'ghost' : 'reject'));
  else {
    const p = interviewChance(s, l, app);
    outcome = useRng(s, (r) => (r.chance(p) ? 'invite' : r.chance(0.3) ? 'ghost' : 'reject'));
  }
  if (outcome === 'ghost') {
    app.status = 'ghosted';
    return;
  }
  if (outcome === 'reject') {
    app.status = 'rejected';
    s.stats.rejections++;
    const explain = useRng(s, (r) => r.chance(0.6)) || s.tutorial.active;
    app.reason = rejectReason(s, l, app, 'screen');
    sendMail(s, {
      from: `careers@${c.domain}`,
      fromName: `${c.name} Recruiting`,
      subject: `Your application: ${t.title}`,
      body: `Hi ${s.character.name.split(' ')[0]},\n\nThank you for your interest in the ${t.title} position at ${c.name}. After careful review we have decided not to move forward with your application.\n\n${explain ? `Feedback from the hiring team: ${app.reason}\n\n` : ''}We wish you the best in your search.\n\n${c.name} Talent Team`,
      category: 'job',
      meta: { applicationId: app.id },
    });
    return;
  }
  // invite
  inviteToInterview(s, app, l);
}

/** Send an interview invitation for an application. */
function inviteToInterview(s: GameState, app: Application, l: JobListing, late = false) {
  const t = titleOf(l.titleId);
  const c = company(s, l.companyId);
  app.status = 'interview';
  const day = s.tutorial.active ? s.time.day : s.time.day + useRng(s, (r) => r.int(1, 3));
  const minute = s.tutorial.active ? Math.min(s.time.minute + 30, 22 * 60) : useRng(s, (r) => r.int(9, 16) * 60 + r.pick([0, 30]));
  const iv = { id: uid(s, 'iv'), applicationId: app.id, listingId: l.id, day, minute, status: 'scheduled' as const };
  s.interviews.push(iv);
  const interviewer = useRng(s, (r) => personName(r));
  sendMail(s, {
    from: `talent@${c.domain}`,
    fromName: `${interviewer} (${c.name})`,
    subject: `Interview invitation: ${t.title}`,
    body: `Hi ${s.character.name.split(' ')[0]},\n\n${late ? `Sorry for the slow reply, it's been a busy week here. ` : ''}Thanks for applying for the ${t.title} role. We'd love to talk!\n\nWhen: ${fmtDate(day)} at ${fmtTime(minute)}${day === s.time.day ? ' (today)' : ''}\nWhere: video call (click Join from this mail or your Calendar at the time)\nLength: about 15 minutes, a few timed questions.\n\nTip: ${t.dress > 0 ? `this is a ${DRESS_NAMES[t.dress].toLowerCase()} environment, dress accordingly.` : 'be yourself and be specific.'}\n\nBest,\n${interviewer}\n${c.name}`,
    category: 'job',
    actions: [{ id: 'join', label: 'Join interview', kind: 'join_interview', payload: iv.id, tone: 'primary' }],
    meta: { interviewId: iv.id },
  });
  s.stats.interviews++;
}

/**
 * The player left the video call before the interview was over. Real
 * companies treat that as a walk-out: the application is rejected, it costs
 * a little reputation, and no answer given so far counts.
 */
export function abandonInterview(s: GameState, ivId: string): ActionResult {
  const iv = s.interviews.find((i) => i.id === ivId);
  if (!iv || iv.status !== 'scheduled') return fail('This interview is not running.');
  const l = listing(s, iv.listingId);
  const app = s.applications.find((a) => a.id === iv.applicationId);
  iv.status = 'left';
  iv.score = 0;
  spendTime(s, Math.round(TIME.durations.interview / 3));
  s.energy = Math.max(0, s.energy - Math.round(ENERGY.interview / 2));
  s.character.reputation = clamp(s.character.reputation - 0.02, 0, 1);
  if (!l || !app) return ok('You left the call.');
  const t = titleOf(l.titleId);
  const c = company(s, l.companyId);
  app.status = 'rejected';
  app.reason = 'You left the video interview before it was finished.';
  s.stats.rejections++;
  sendMail(s, {
    from: `talent@${c.domain}`,
    fromName: `${c.name} Recruiting`,
    subject: `Your ${t.title} interview`,
    body: `Hi ${s.character.name.split(' ')[0]},\n\nIt looks like you left our call before we'd finished. We need people who see things through, so we won't be moving forward with your application for the ${t.title} role.\n\nWe won't be able to reconsider this application.\n\n${c.name} Recruiting`,
    category: 'job',
    meta: { applicationId: app.id },
  });
  log(s, `Walked out of the ${t.title} interview at ${c.name}. Application rejected.`, 'job');
  // In the tutorial the company that never replied gets back in touch, so the
  // walkthrough can't get stuck.
  if (s.tutorial.active) {
    const late = s.applications.find((a) => a.status === 'ghosted' && listing(s, a.listingId)?.tutorial);
    if (late) inviteToInterview(s, late, listing(s, late.listingId)!, true);
  }
  return ok(`You left the call. ${c.name} has rejected your application.`);
}

/** Can the player join this interview right now? */
export function interviewOpen(s: GameState, ivId: string): ActionResult {
  const iv = s.interviews.find((i) => i.id === ivId);
  if (!iv || iv.status !== 'scheduled') return fail('This interview is not available.');
  if (s.time.day < iv.day || (s.time.day === iv.day && s.time.minute < iv.minute - 30)) return fail(`The call opens 30 minutes before ${fmtTime(iv.minute)} on ${fmtDate(iv.day)}.`);
  if (s.time.day > iv.day || s.time.minute > iv.minute + 120) return fail('You missed this interview.');
  if (s.energy < ENERGY.interview) return fail('You are too exhausted for an interview. (needs 15 energy)');
  return ok('ready');
}

/** Finish an interview with a score 0..1 from the interview app (or the bot). */
export function completeInterview(s: GameState, ivId: string, rawScore: number): ActionResult {
  const chk = interviewOpen(s, ivId);
  if (!chk.ok) return chk;
  const iv = s.interviews.find((i) => i.id === ivId)!;
  const l = listing(s, iv.listingId)!;
  const app = s.applications.find((a) => a.id === iv.applicationId)!;
  const t = titleOf(l.titleId);
  const c = company(s, l.companyId);
  const st = spendTime(s, TIME.durations.interview);
  if (!st.ok) return st;
  s.energy -= ENERGY.interview;
  let score = rawScore;
  if (s.character.strength === 'people') score += 0.05;
  if (s.items.some((i) => i.catalogId === 'eq_headset')) score += 0.03;
  if (s.items.some((i) => i.catalogId === 'eq_webcam')) score += 0.03;
  if (t.dress > dressLevel(s)) score -= 0.12 * (t.dress - dressLevel(s));
  score += (s.skills.communication.level - 10) / 400;
  score = round2(clamp(score, 0, 1));
  iv.status = 'done';
  iv.score = score;
  const b = STAGES[t.stage - 1].baseRate;
  const m = skillMatch(s, t);
  const p = offerChance(b, m, score, app.tailoring, s.character.reputation, competition(s, l)) + (l.referral || playerReferral(s, l.companyId) ? 0.05 : 0);
  const success = s.tutorial.active && l.tutorial ? true : hardMissing(s, t).length ? false : useRng(s, (r) => r.chance(p));
  const delay = s.tutorial.active ? 0 : useRng(s, (r) => r.int(1, 2));
  schedule(s, s.time.day + delay, s.tutorial.active ? s.time.minute : useRng(s, (r) => r.int(9, 18) * 60), success ? 'offer' : 'interview_reject', { applicationId: app.id, score: Math.round(score * 100) });
  if (delay === 0) processScheduled(s);
  log(s, `Interviewed for ${t.title} at ${c.name} (score ${Math.round(score * 100)}).`, 'job');
  return ok(`Interview done. ${delay ? `${c.name} will reply within ${delay === 1 ? 'a day' : 'two days'}.` : ''}`, { score, chance: round2(p) });
}

export function makeOffer(s: GameState, appId: string) {
  const app = s.applications.find((a) => a.id === appId);
  if (!app || app.status !== 'interview') return;
  const l = listing(s, app.listingId)!;
  const t = titleOf(l.titleId);
  const c = company(s, l.companyId);
  app.status = 'offer';
  const offer: Offer = { id: uid(s, 'of'), applicationId: app.id, listingId: l.id, pay: l.pay, expiresDay: s.time.day + 3, negotiated: false, status: 'open' };
  s.offers.push(offer);
  s.stats.offers++;
  sendMail(s, {
    from: `offers@${c.domain}`,
    fromName: `${c.name} People Team`,
    subject: `Offer: ${t.title} at ${c.name}`,
    body: `Dear ${s.character.name},\n\nWe are delighted to offer you the position of ${t.title} at ${c.name}.\n\nPay: $${offer.pay} per working day (${t.shiftsPerWeek} shifts per week)\nStart: the day after you accept\nPaid: every 7 days, by bank transfer\n\nThis offer is valid until ${fmtDate(offer.expiresDay)}. You may accept, decline, or try to negotiate.\n\nWarm regards,\n${c.ceo}, CEO\n${c.name}`,
    category: 'job',
    attachments: [{ name: `Offer letter - ${c.name}.pdf`, kind: 'pdf', content: `OFFER OF EMPLOYMENT\n\n${c.name}\nPosition: ${t.title}\nPath: ${PATH_NAMES[t.path]}\nPay: $${offer.pay}/day\nValid until: ${fmtDate(offer.expiresDay)}` }],
    actions: [
      { id: 'acc', label: 'Accept offer', kind: 'accept_offer', payload: offer.id, tone: 'primary' },
      { id: 'neg', label: 'Negotiate', kind: 'negotiate', payload: offer.id },
      { id: 'dec', label: 'Decline', kind: 'decline_offer', payload: offer.id, tone: 'danger' },
    ],
    meta: { offerId: offer.id },
  });
}

export function rejectAfterInterview(s: GameState, appId: string, score: number) {
  const app = s.applications.find((a) => a.id === appId);
  if (!app || app.status !== 'interview') return;
  const l = listing(s, app.listingId)!;
  const t = titleOf(l.titleId);
  const c = company(s, l.companyId);
  app.status = 'rejected';
  s.stats.rejections++;
  app.reason = rejectReason(s, l, app, 'interview', score / 100);
  const explain = useRng(s, (r) => r.chance(0.65));
  sendMail(s, {
    from: `talent@${c.domain}`,
    fromName: `${c.name} Recruiting`,
    subject: `Update on your ${t.title} interview`,
    body: `Hi ${s.character.name.split(' ')[0]},\n\nThank you for taking the time to interview with us. It was a close decision, but we've decided to move forward with another candidate.\n\n${explain ? `Feedback: ${app.reason}\n\n` : ''}We'll keep your details on file.\n\nKind regards,\n${c.name}`,
    category: 'job',
  });
}

export function negotiate(s: GameState, offerId: string, pct: number): ActionResult {
  const o = s.offers.find((x) => x.id === offerId);
  if (!o || o.status !== 'open') return fail('This offer is no longer open.');
  if (o.negotiated) return fail('You already negotiated this offer.');
  pct = clamp(pct, 0.01, NEGOTIATION.maxRaise);
  o.negotiated = true;
  const neg = s.skills.negotiation.level;
  const risk = clamp(NEGOTIATION.baseLossRisk + pct * NEGOTIATION.riskPerPct - neg / 250 - (s.tutorial.active ? 1 : 0), 0, 0.85);
  const l = listing(s, o.listingId)!;
  const c = company(s, l.companyId);
  const lost = useRng(s, (r) => r.chance(risk));
  const r2 = useRng(s, (r) => r.next());
  s.skills.negotiation.xp += 120;
  if (lost) {
    o.status = 'withdrawn';
    const app = s.applications.find((a) => a.id === o.applicationId);
    if (app) app.status = 'rejected';
    log(s, `Negotiation backfired: ${c.name} withdrew the offer.`, 'bad');
    return fail(`${c.name} withdrew the offer. "We can't meet those expectations."`);
  }
  const granted = r2 < 0.55 ? pct : round2(pct / 2);
  o.pay = Math.round(o.pay * (1 + granted));
  return ok(granted === pct ? `${c.name} agreed: $${o.pay}/day.` : `${c.name} met you halfway: $${o.pay}/day.`, { pay: o.pay });
}

export function declineOffer(s: GameState, offerId: string): ActionResult {
  const o = s.offers.find((x) => x.id === offerId);
  if (!o || o.status !== 'open') return fail('This offer is no longer open.');
  o.status = 'declined';
  const app = s.applications.find((a) => a.id === o.applicationId);
  if (app) app.status = 'declined';
  return ok('Offer declined.');
}

export function acceptOffer(s: GameState, offerId: string): ActionResult {
  const o = s.offers.find((x) => x.id === offerId);
  if (!o || o.status !== 'open') return fail('This offer is no longer open.');
  if (o.expiresDay < s.time.day) {
    o.status = 'expired';
    return fail('This offer has expired.');
  }
  const l = listing(s, o.listingId)!;
  const t = titleOf(l.titleId);
  const c = company(s, l.companyId);
  if (s.job) endJob(s, 'Resigned for a new role');
  o.status = 'accepted';
  const app = s.applications.find((a) => a.id === o.applicationId);
  if (app) app.status = 'hired';
  const boss = useRng(s, (r) => personName(r));
  s.job = {
    listingId: l.id,
    titleId: t.id,
    companyId: c.id,
    pay: o.pay,
    startDay: s.time.day,
    performance: 0.6,
    shiftsThisWeek: 0,
    scoresThisWeek: [],
    earnedThisWeek: 0,
    reviews: [],
    stageStartDay: s.time.day,
    warnings: 0,
    boss,
  };
  const bossNpc = s.npcs.find((n) => n.role === 'boss');
  if (bossNpc) {
    bossNpc.name = boss;
    bossNpc.relationship = 0;
    bossNpc.story = 0;
    bossNpc.nextBeatDay = s.time.day + 5;
  }
  reachStage(s, t.stage);
  // other open offers lapse
  s.offers.filter((x) => x.status === 'open' && x.id !== o.id).forEach((x) => (x.status = 'declined'));
  s.character.reputation = clamp(s.character.reputation + 0.01, 0, 1);
  s.character.contacts += 2;
  log(s, `Started as ${t.title} at ${c.name} ($${o.pay}/day).`, 'job');
  notify(s, 'New job!', `You are now ${t.title} at ${c.name}. Open Work to start your first shift.`, 'good', 'work');
  return ok(`You accepted! You're now ${t.title} at ${c.name}.`);
}

export function reachStage(s: GameState, stage: number) {
  for (let k = 1; k <= stage; k++) if (s.stageReached[k] === undefined) {
    s.stageReached[k] = s.time.day;
    if (k > 1) {
      log(s, `Career stage ${k}: ${STAGES[k - 1].name}.`, 'level');
      notify(s, `Stage ${k}: ${STAGES[k - 1].name}`, 'New things unlocked. Check Goals to see what changed.', 'level', 'goals');
    }
  }
}

export function endJob(s: GameState, reason: string) {
  if (!s.job) return;
  const j = s.job;
  // final partial pay goes out with the next payday via pendingPay
  s.flags.pendingPay = ((s.flags.pendingPay as number) || 0) + j.earnedThisWeek;
  s.career.push({ titleId: j.titleId, companyId: j.companyId, startDay: j.startDay, endDay: s.time.day, reason, pay: j.pay });
  s.job = null;
}

export function quitJob(s: GameState): ActionResult {
  if (!s.job) return fail('You have no job to quit.');
  const t = titleOf(s.job.titleId);
  endJob(s, 'Resigned');
  log(s, `Quit as ${t.title}.`, 'job');
  return ok('You handed in your notice. Your final pay arrives on payday.');
}

// ---------------------------------------------------------------- scheduling
export function schedule(s: GameState, day: number, minute: number, type: string, payload: Record<string, string | number>) {
  s.scheduled.push({ id: uid(s, 'ev'), day, minute, type, payload });
}

/** Run every scheduled event that is due. Handlers live in time.ts via the registry. */
export const scheduledHandlers: Record<string, (s: GameState, p: Record<string, string | number>) => void> = {
  offer: (s, p) => makeOffer(s, String(p.applicationId)),
  interview_reject: (s, p) => rejectAfterInterview(s, String(p.applicationId), Number(p.score)),
  mail_reply: (s, p) => deliverReply(s, p),
};

export function processScheduled(s: GameState) {
  const due = s.scheduled.filter((e) => e.day < s.time.day || (e.day === s.time.day && e.minute <= s.time.minute));
  if (!due.length) return;
  s.scheduled = s.scheduled.filter((e) => !due.includes(e));
  for (const e of due.sort((a, b) => a.day - b.day || a.minute - b.minute)) scheduledHandlers[e.type]?.(s, e.payload);
}

/** Daily job-market housekeeping. */
export function dailyJobs(s: GameState) {
  for (const a of s.applications) if (a.status === 'pending' && a.replyDay <= s.time.day) resolveApplication(s, a);
  for (const iv of s.interviews) {
    if (iv.status === 'scheduled' && iv.day < s.time.day) {
      iv.status = 'missed';
      const app = s.applications.find((a) => a.id === iv.applicationId);
      if (app) app.status = 'rejected';
      s.character.reputation = clamp(s.character.reputation - 0.02, 0, 1);
      notify(s, 'Missed interview', 'You missed a scheduled interview. The company moved on.', 'bad');
    }
  }
  for (const o of s.offers) if (o.status === 'open' && o.expiresDay < s.time.day) o.status = 'expired';
  refreshListings(s);
  networkReferral(s);
}

/** A bigger professional network occasionally turns into a referral on Linkwell. */
export function networkReferral(s: GameState) {
  const contacts = s.character.contacts;
  if (contacts < 8 || s.tutorial.active) return;
  if (!useRng(s, (r) => r.chance(Math.min(0.08, 0.01 + contacts * 0.002)))) return;
  const stage = Math.max(currentStage(s), playerStage(s));
  const path = s.job ? titleOf(s.job.titleId).path : useRng(s, (r) => r.pick(['service', 'tech', 'finance', 'health', 'creative', 'engineering'] as const));
  const t = useRng(s, (r) => r.pick(JOB_TITLES.filter((x) => x.path === path && !x.legacy && x.stage === Math.min(6, stage + (r.chance(0.35) ? 1 : 0))).concat(JOB_TITLES.filter((x) => x.path === path && !x.legacy && x.stage === stage))));
  if (!t) return;
  const c = useRng(s, (r) => r.pick(s.companies.filter((x) => x.path === path)));
  const contact = useRng(s, (r) => personName(r));
  s.listings.push(makeListing(s, t, c, { board: 'linkwell', referral: true, expiresDay: s.time.day + 10 }));
  notify(s, 'Referral on Linkwell', `${contact} from your network recommended you for ${t.title} at ${c.name}.`, 'good', 'browser', 'linkwell.net/jobs');
}
