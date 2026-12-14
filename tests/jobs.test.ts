import { describe, it, expect } from 'vitest';
import { newGame } from '../src/engine/state';
import type { GameState } from '../src/engine/types';
import { saveResume, deleteResume, MAX_RESUMES } from '../src/engine/resume';
import { apply, completeInterview, abandonInterview, acceptOffer, referralCodeValid, listing, titleOf, openListings, negotiate } from '../src/engine/jobs';
import { workShift, canWork, promotionCheck, promotionWindow, weeklyPayroll, autopilotScore } from '../src/engine/work';
import { advanceDay } from '../src/engine/time';
import { cashTotal } from '../src/engine/bank';
import { JOB_TITLES } from '../src/config/careers';
import { skillsTest } from '../src/engine/generators/tests';
import { Rng } from '../src/engine/rng';

const game = (tutorial = false, seed = 11) =>
  newGame({ name: 'Test Person', age: 22, education: 'highschool', strength: 'people', seed, skipTutorial: !tutorial });

const resume = (s: GameState) => {
  const r = saveResume(s, { name: 'Main', summary: 0, keywords: ['customer service', 'teamwork', 'cash handling'], skills: ['customerService', 'communication'] });
  expect(r.ok).toBe(true);
  return String(r.data!.id);
};

describe('resumes', () => {
  it('validates, saves a file copy and caps the count', () => {
    const s = game();
    expect(saveResume(s, { name: 'x', summary: 0, keywords: [], skills: ['communication'] }).ok).toBe(false);
    expect(saveResume(s, { name: 'x', summary: 0, keywords: ['teamwork'], skills: [] }).ok).toBe(false);
    const id = resume(s);
    expect(s.files.some((f) => f.kind === 'resume' && f.meta?.resumeId === id && f.parent === 'resumes')).toBe(true);
    for (let i = 1; i < MAX_RESUMES; i++) resume(s);
    expect(saveResume(s, { name: 'one too many', summary: 1, keywords: ['teamwork'], skills: ['communication'] }).ok).toBe(false);
  });

  it('keywords are normalised and deduplicated', () => {
    const s = game();
    const r = saveResume(s, { name: 'k', summary: 0, keywords: ['Teamwork', ' teamwork ', 'SALES'], skills: ['sales'] });
    const saved = s.resumes.find((x) => x.id === r.data!.id)!;
    expect(saved.keywords).toEqual(['teamwork', 'sales']);
  });

  it('cannot delete a resume an open application uses', () => {
    const s = game();
    const id = resume(s);
    const l = openListings(s).find((x) => titleOf(x.titleId).stage === 1)!;
    expect(apply(s, l.id, { resumeId: id }).ok).toBe(true);
    expect(deleteResume(s, id).ok).toBe(false);
    s.applications[0].status = 'rejected';
    expect(deleteResume(s, id).ok).toBe(true);
    expect(s.files.find((f) => f.meta?.resumeId === id)?.parent).toBe('trash');
  });
});

describe('applying', () => {
  it('needs a resume, costs energy and blocks duplicates', () => {
    const s = game();
    const l = openListings(s)[0];
    expect(apply(s, l.id, { resumeId: 'nope' }).ok).toBe(false);
    const id = resume(s);
    const e = s.energy;
    expect(apply(s, l.id, { resumeId: id }).ok).toBe(true);
    expect(s.energy).toBe(e - 5);
    expect(apply(s, l.id, { resumeId: id }).ok).toBe(false);
    const a = s.applications[0];
    expect(a.replyDay).toBeGreaterThanOrEqual(s.time.day + 1);
    expect(a.replyDay).toBeLessThanOrEqual(s.time.day + 5);
  });

  it('the referral code works once and only for entry jobs', () => {
    const s = game();
    const entry = openListings(s).find((x) => titleOf(x.titleId).stage <= 2)!;
    expect(referralCodeValid(s, entry, 'okafor-22')).toBe('');
    expect(referralCodeValid(s, entry, 'BOGUS')).not.toBe('');
    const senior = { ...entry, titleId: JOB_TITLES.find((t) => t.stage === 4)!.id };
    expect(referralCodeValid(s, senior, 'OKAFOR-22')).toMatch(/entry-level/);
    const id = resume(s);
    apply(s, entry.id, { resumeId: id, referralCode: 'OKAFOR-22' });
    expect(listing(s, entry.id)!.referral).toBe(true);
    expect(referralCodeValid(s, entry, 'OKAFOR-22')).toMatch(/already used/);
  });

  it('every pending application gets an answer within 5 days', () => {
    const s = game();
    const id = resume(s);
    for (const l of openListings(s).slice(0, 4)) apply(s, l.id, { resumeId: id });
    for (let d = 0; d < 6; d++) advanceDay(s);
    expect(s.applications.every((a) => a.status !== 'pending')).toBe(true);
  });

  it('skills tests have one correct answer per question', () => {
    for (const path of ['service', 'tech', 'finance', 'health', 'creative', 'engineering'] as const) {
      const qs = skillsTest(path, new Rng(9), 4);
      expect(qs.length).toBe(4);
      for (const q of qs) {
        expect(q.options.length).toBeGreaterThanOrEqual(3);
        expect(q.correct).toBeGreaterThanOrEqual(0);
        expect(q.correct).toBeLessThan(q.options.length);
      }
    }
  });
});

describe('guided first session', () => {
  it('one rejects, one ghosts, one invites, then offer, job and a paid shift', () => {
    const s = game(true);
    const id = resume(s);
    const tut = s.listings.filter((l) => l.tutorial);
    expect(tut.map((l) => l.tutorial).sort()).toEqual(['ghost', 'invite', 'reject']);
    for (const l of tut) expect(apply(s, l.id, { resumeId: id }).ok).toBe(true);
    const status = Object.fromEntries(tut.map((l) => [l.tutorial, s.applications.find((a) => a.listingId === l.id)!.status]));
    expect(status).toEqual({ reject: 'rejected', ghost: 'ghosted', invite: 'interview' });
    const iv = s.interviews[0];
    s.time.minute = iv.minute;
    const r = completeInterview(s, iv.id, 0.5);
    expect(r.ok).toBe(true);
    expect(s.offers.length).toBe(1);
    expect(acceptOffer(s, s.offers[0].id).ok).toBe(true);
    expect(s.job).not.toBeNull();
    expect(s.stageReached[1]).toBeDefined();
    const shift = workShift(s, 0.8, true);
    expect(shift.ok).toBe(true);
    expect(s.job!.earnedThisWeek).toBeGreaterThan(0);
    expect(canWork(s).ok).toBe(false); // one shift a day
  });
});

describe('walking out of an interview', () => {
  it('rejects the application, sends no offer and the tutorial still moves on', () => {
    const s = game(true);
    const id = resume(s);
    for (const l of s.listings.filter((x) => x.tutorial)) apply(s, l.id, { resumeId: id });
    const iv = s.interviews[0];
    s.time.minute = iv.minute;
    const rep = s.character.reputation;
    expect(abandonInterview(s, iv.id).ok).toBe(true);
    const app = s.applications.find((a) => a.id === iv.applicationId)!;
    expect(app.status).toBe('rejected');
    expect(s.offers.length).toBe(0);
    expect(s.character.reputation).toBeLessThan(rep);
    expect(s.mail.some((m) => /left our call/.test(m.body))).toBe(true);
    // the company that never replied invites you instead
    const next = s.interviews.find((i) => i.status === 'scheduled');
    expect(next).toBeDefined();
    expect(next!.id).not.toBe(iv.id);
    expect(completeInterview(s, iv.id, 1).ok).toBe(false);
  });
});

describe('job loop', () => {
  const hired = () => {
    const s = game(true, 5);
    const id = resume(s);
    for (const l of s.listings.filter((x) => x.tutorial)) apply(s, l.id, { resumeId: id });
    const iv = s.interviews[0];
    s.time.minute = iv.minute;
    completeInterview(s, iv.id, 0.6);
    acceptOffer(s, s.offers[0].id);
    s.tutorial.active = false;
    return s;
  };

  it('pays weekly with tax withheld and writes a payslip', () => {
    const s = hired();
    s.job!.startDay -= 5;
    for (let i = 0; i < 3; i++) {
      s.flags.lastShiftDay = -1;
      s.energy = 100;
      s.time.minute = 8 * 60;
      expect(workShift(s, 0.7, false).ok).toBe(true);
    }
    const gross = s.job!.earnedThisWeek;
    const before = cashTotal(s);
    weeklyPayroll(s);
    const got = cashTotal(s) - before;
    expect(got).toBeGreaterThan(0);
    expect(got).toBeLessThan(gross);
    expect(s.files.some((f) => f.kind === 'payslip')).toBe(true);
    expect(s.job!.reviews.length).toBe(1);
  });

  it('promotion needs skill, time and ratings, then happens at the season window', () => {
    const s = hired();
    const before = promotionCheck(s);
    expect(before.eligible).toBe(false);
    expect(before.missing.length).toBeGreaterThan(0);
    const next = before.next!;
    s.skills[next.main].level = next.mainReq;
    s.skills[next.secondary].level = Math.max(s.skills[next.secondary].level, next.secondaryReq);
    s.job!.reviews = [0.95, 0.95, 0.95, 0.95];
    s.time.day += 400;
    s.job!.stageStartDay = 1;
    if (next.cert) s.certificates.push(next.cert);
    if (next.project) s.projects = 1;
    const chk = promotionCheck(s);
    expect(chk.missing).toEqual([]);
    const oldPay = s.job!.pay;
    promotionWindow(s);
    expect(s.job!.titleId).toBe(next.id);
    expect(s.job!.pay).toBeGreaterThan(oldPay);
    expect(s.stats.promotions).toBe(1);
  });

  it('autopilot is mediocre so playing the task matters', () => {
    const s = hired();
    const a = autopilotScore(s);
    expect(a).toBeGreaterThanOrEqual(0.42);
    expect(a).toBeLessThanOrEqual(0.68);
  });

  it('negotiating can raise pay or lose the offer, never both', () => {
    let raised = 0;
    let lost = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = game(true, seed);
      const id = resume(s);
      for (const l of s.listings.filter((x) => x.tutorial)) apply(s, l.id, { resumeId: id });
      const iv = s.interviews[0];
      s.time.minute = iv.minute;
      completeInterview(s, iv.id, 0.6);
      const o = s.offers[0];
      const pay = o.pay;
      s.tutorial.active = false; // the guided session makes negotiation risk-free
      negotiate(s, o.id, 0.15);
      if (o.status === 'open' && o.pay > pay) raised++;
      if (o.status !== 'open') lost++;
      expect(o.status === 'open' ? o.pay >= pay : true).toBe(true);
    }
    expect(raised).toBeGreaterThan(0);
    expect(lost).toBeGreaterThan(0);
  });
});
