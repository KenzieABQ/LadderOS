import { JOB_BY_ID, JOB_TITLES, STAGES, CERTS } from '../config/careers';
import { ENERGY, TIME, GIGS, GIG_LIMITS, gigDiminish, LAYOFF_WEEKLY_BASE, TRANSPORT, DIFFICULTY, HEALTH } from '../config/economy';
import { seeded } from './rng';
import { personName } from './generators/names';
import { SKILLS } from '../config/skills';
import { SOFTWARE_TASK_BONUS, TOOL_PROJECT_XP } from '../config/catalog';
import type { GameState, ActionResult, CareerPath, Contract, GigState } from './types';
import { ok, fail } from './types';
import { clamp, round2, uid, useRng, notify, log } from './util';
import { spendTime } from './clock';
import { addXp } from './skills';
import { deposit } from './bank';
import { sendMail } from './mail';
import { addFile } from './files';
import { withholding } from './tax';
import { company, endJob, reachStage, currentStage, playerStage, computerTier } from './jobs';
import { fmtDate } from './calendar';

export const MASTERY_RANKS = ['Novice', 'Apprentice', 'Skilled', 'Expert', 'Master', 'Grandmaster'];
export const MASTERY_XP = [0, 40, 120, 260, 480, 800];

export function masteryOf(s: GameState, path: CareerPath) {
  return s.mastery[path] ?? { xp: 0, rank: 0, best: 0 };
}

/** Pay bonus from mastery rank on the job's mini-task. */
export function masteryBonus(s: GameState, path: CareerPath) {
  return masteryOf(s, path).rank * 0.03;
}

export function shiftEnergy(s: GameState): number {
  if (!s.job) return ENERGY.shift;
  const t = JOB_BY_ID[s.job.titleId];
  let e = t.partTime ? ENERGY.partTimeShift : ENERGY.shift;
  if (s.transport === 'walk') e += s.items.some((i) => i.catalogId === 'eq_bike') ? TRANSPORT.walk.energyPerShift / 2 : TRANSPORT.walk.energyPerShift;
  if (s.character.health < HEALTH.low) e += 5;
  return Math.round(e);
}

export function canWork(s: GameState): ActionResult {
  if (!s.job) return fail('You need a job first. Try the Rungs job board in the Browser.');
  const t = JOB_BY_ID[s.job.titleId];
  if (s.flags.lastShiftDay === s.time.day) return fail('You already worked a shift today.');
  if (s.job.shiftsThisWeek >= t.shiftsPerWeek + 1) return fail('You have hit the overtime cap for this week.');
  if (s.energy < shiftEnergy(s)) return fail(`Not enough energy for a shift (needs ${shiftEnergy(s)}).`);
  const minutes = t.partTime ? 300 : TIME.durations.shift;
  if (s.time.minute + minutes > TIME.workEnd) return fail('Too late to start a shift today: it would run past midnight.');
  return ok('ready');
}

/** Task-score bonus from installed work software for a career path. */
export function softwareBonus(s: GameState, path: string) {
  return SOFTWARE_TASK_BONUS.filter((b) => b.path === path && s.computer.installed.includes(b.id)).reduce((t, b) => t + b.bonus, 0);
}

/** Work one shift. `score` 0..1 comes from the job's mini-task. */
export function workShift(s: GameState, score: number): ActionResult {
  const chk = canWork(s);
  if (!chk.ok) return chk;
  const job = s.job!;
  const t = JOB_BY_ID[job.titleId];
  const minutes = t.partTime ? 300 : TIME.durations.shift;
  spendTime(s, minutes);
  s.energy -= shiftEnergy(s);
  s.flags.lastShiftDay = s.time.day;
  score = clamp(score, 0, 1);
  // gear and furniture bonuses
  const bonus = (s.items.some((i) => i.catalogId === 'dc_desk') ? 0.05 : 0) + (s.items.some((i) => i.catalogId === 'dc_monitor') ? 0.03 : 0) + softwareBonus(s, t.path);
  const eff = clamp(score + bonus, 0, 1);
  const overtime = job.shiftsThisWeek >= t.shiftsPerWeek;
  const pay = round2(job.pay * (overtime ? 1.25 : 1) * (1 + masteryBonus(s, t.path)));
  job.shiftsThisWeek++;
  job.scoresThisWeek.push(eff);
  job.earnedThisWeek = round2(job.earnedThisWeek + pay);
  const xp = STAGES[t.stage - 1].xpPerShift * (0.55 + 0.6 * eff);
  addXp(s, t.main, xp);
  addXp(s, t.secondary, xp * 0.45);
  addXp(s, 'communication', xp * 0.12);
  if (t.stage >= 4) addXp(s, 'management', xp * 0.15);
  s.stats.shifts++;
  const m = masteryOf(s, t.path);
  m.xp += Math.round(score * 10);
  m.best = Math.max(m.best, Math.round(score * 100));
  while (m.rank < MASTERY_RANKS.length - 1 && m.xp >= MASTERY_XP[m.rank + 1]) {
    m.rank++;
    notify(s, 'Mastery rank up', `${MASTERY_RANKS[m.rank]} in your work task. Harder tasks, +${m.rank * 3}% pay.`, 'level', 'work');
  }
  s.mastery[t.path] = m;
  s.character.health = clamp(s.character.health - HEALTH.shift * (s.character.strength === 'caregiver' ? 0.7 : 1), 0, 100);
  const c = company(s, job.companyId);
  return ok(`Shift done at ${c.name}. Earned $${pay.toFixed(2)} (paid on payday).`, { pay, score: eff, xp: Math.round(xp) });
}

// ---------------------------------------------------------------- weekly payroll & review
export function weeklyPayroll(s: GameState) {
  const pending = (s.flags.pendingPay as number) || 0;
  delete s.flags.pendingPay;
  const job = s.job;
  let gross = pending;
  let bonus = 0;
  if (job) {
    const t = JOB_BY_ID[job.titleId];
    const attendance = clamp(job.shiftsThisWeek / t.shiftsPerWeek, 0, 1);
    const avg = job.scoresThisWeek.length ? job.scoresThisWeek.reduce((a, b) => a + b, 0) / job.scoresThisWeek.length : 0;
    const rating = round2(clamp(avg * (0.35 + 0.65 * attendance), 0, 1));
    const weekCounted = s.time.day - job.startDay >= 3; // a brand-new hire's partial week isn't reviewed
    if (weekCounted) {
      job.reviews.push(rating);
      if (job.reviews.length > 16) job.reviews.shift();
      job.performance = round2(job.performance * 0.6 + rating * 0.4);
      if (rating >= 0.85) bonus = round2(job.earnedThisWeek * 0.05);
      if (attendance < 0.6) {
        job.warnings++;
        sendMail(s, {
          from: `${job.boss.split(' ')[0].toLowerCase()}@${company(s, job.companyId).domain}`,
          fromName: job.boss,
          subject: job.warnings >= 3 ? 'Termination of employment' : 'Attendance warning',
          body: job.warnings >= 3
            ? `Hi ${s.character.name.split(' ')[0]},\n\nAfter repeated missed shifts we have to end your employment, effective today. Your final pay will be sent with this week's payroll.\n\n${job.boss}`
            : `Hi ${s.character.name.split(' ')[0]},\n\nYou worked ${job.shiftsThisWeek} of ${t.shiftsPerWeek} expected shifts this week. This is warning ${job.warnings} of 3. Please talk to me if something is going on.\n\n${job.boss}`,
          category: 'job',
        });
      }
    }
    gross += job.earnedThisWeek + bonus;
    const c = company(s, job.companyId);
    if (gross > 0) {
      const w = withholding(gross);
      const net = round2(gross - w.income - w.social);
      deposit(s, net, `Payroll: ${c.name}`, 'income');
      s.taxYear.income = round2(s.taxYear.income + gross);
      s.taxYear.withheld = round2(s.taxYear.withheld + w.income);
      s.stats.totalEarned = round2(s.stats.totalEarned + gross);
      s.stats.totalTax = round2(s.stats.totalTax + w.income + w.social);
      const slip = `PAYSLIP — ${c.name}\nEmployee: ${s.character.name}\nRole: ${t.title}\nWeek ending: ${fmtDate(s.time.day, true)}\n\nShifts worked: ${job.shiftsThisWeek}/${t.shiftsPerWeek}\nRate: $${job.pay}/day\nGross pay: $${(gross - bonus).toFixed(2)}\n${bonus ? `Performance bonus: $${bonus.toFixed(2)}\n` : ''}Income tax withheld: −$${w.income.toFixed(2)}\nSocial insurance (6%): −$${w.social.toFixed(2)}\n\nNET PAY: $${net.toFixed(2)}\n\nWeekly rating: ${Math.round(rating * 100)}/100`;
      const f = addFile(s, `Payslip ${fmtDate(s.time.day).replace(/ /g, '-')}.pdf`, 'payslips', 'payslip', slip, { net, gross });
      sendMail(s, {
        from: `payroll@${c.domain}`,
        fromName: `${c.name} Payroll`,
        subject: `Your payslip: $${net.toFixed(2)} paid`,
        body: `Your pay for this week has been sent to your bank account.\n\nGross: $${gross.toFixed(2)}\nTax and social insurance: −$${(w.income + w.social).toFixed(2)}\nNet: $${net.toFixed(2)}\n\nWeekly rating from ${job.boss}: ${Math.round(rating * 100)}/100${bonus ? ' (bonus earned!)' : ''}.\n\nThe payslip is attached and saved in Files › Payslips.`,
        category: 'job',
        attachments: [{ name: f.name, kind: 'payslip', content: slip, saved: true }],
        silent: true,
      });
      notify(s, 'Payday', `$${net.toFixed(2)} from ${c.name} landed in your account.`, 'money', 'browser', 'bank');
    }
    job.shiftsThisWeek = 0;
    job.scoresThisWeek = [];
    job.earnedThisWeek = 0;
    if (job.warnings >= 3) {
      endJob(s, 'Fired for attendance');
      s.character.reputation = clamp(s.character.reputation - 0.05, 0, 1);
      log(s, 'Fired for missing shifts.', 'bad');
    }
  } else if (gross > 0) {
    const w = withholding(gross);
    const net = round2(gross - w.income - w.social);
    deposit(s, net, 'Final payroll', 'income');
    s.taxYear.income = round2(s.taxYear.income + gross);
    s.taxYear.withheld = round2(s.taxYear.withheld + w.income);
    s.stats.totalEarned = round2(s.stats.totalEarned + gross);
  }
}

/** Count employed days toward experience (called daily). */
export function dailyCareer(s: GameState) {
  if (s.job) {
    const st = JOB_BY_ID[s.job.titleId].stage;
    s.stageDays[st] = (s.stageDays[st] ?? 0) + 1;
  }
  for (const b of s.businesses) s.stageDays[6] = (s.stageDays[6] ?? 0) + (b === s.businesses[0] ? 1 : 0);
}

// ---------------------------------------------------------------- promotions & layoffs
export function nextTitle(s: GameState) {
  if (!s.job) return undefined;
  const t = JOB_BY_ID[s.job.titleId];
  const cands = JOB_TITLES.filter((x) => x.path === t.path && x.stage === t.stage + 1 && (!x.legacy || x.legacy <= s.generation));
  return cands.find((x) => x.main === t.main) ?? cands[0];
}

export function promotionCheck(s: GameState) {
  const job = s.job;
  if (!job) return { eligible: false, missing: ['No job'], next: undefined };
  const t = JOB_BY_ID[job.titleId];
  const next = nextTitle(s);
  if (!next) return { eligible: false, missing: ['You are at the top of this ladder'], next };
  const st = STAGES[t.stage - 1];
  const missing: string[] = [];
  if (s.skills[next.main].level < next.mainReq) missing.push(`${SKILLS[next.main].name} level ${next.mainReq} (you: ${s.skills[next.main].level})`);
  if (s.skills[next.secondary].level < next.secondaryReq) missing.push(`${SKILLS[next.secondary].name} level ${next.secondaryReq} (you: ${s.skills[next.secondary].level})`);
  const inRole = s.time.day - job.stageStartDay;
  if (inRole < st.promoDays) missing.push(`${st.promoDays} days in role (you: ${inRole})`);
  const recent = job.reviews.slice(-4);
  const avg = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : 0;
  if (recent.length < 3 || avg < st.promoPerf) missing.push(`average rating ${Math.round(st.promoPerf * 100)}+ over 4 weeks (you: ${Math.round(avg * 100)})`);
  if (next.cert && !s.certificates.includes(next.cert)) missing.push(CERTS[next.cert].name);
  if (next.project && s.projects < 1) missing.push('a completed portfolio project');
  if (next.computer && computerTier(s) < next.computer) missing.push(`computer tier ${next.computer}`);
  return { eligible: missing.length === 0, missing, next };
}

/** Season promotion window. */
export function promotionWindow(s: GameState) {
  const job = s.job;
  if (!job) return;
  const c = company(s, job.companyId);
  const chk = promotionCheck(s);
  const name = s.character.name.split(' ')[0];
  if (chk.eligible && chk.next) {
    const old = JOB_BY_ID[job.titleId];
    const next = chk.next;
    const pay = Math.round(Math.max(job.pay * 1.12, next.pay * c.payMult * s.boom[next.path] * DIFFICULTY[s.difficulty].payMult * (1 + s.legacyBonus)));
    s.career.push({ titleId: job.titleId, companyId: job.companyId, startDay: job.stageStartDay, endDay: s.time.day, reason: 'Promoted', pay: job.pay });
    job.titleId = next.id;
    job.pay = pay;
    job.stageStartDay = s.time.day;
    s.stats.promotions++;
    s.character.reputation = clamp(s.character.reputation + 0.04, 0, 1);
    reachStage(s, next.stage);
    sendMail(s, {
      from: `${job.boss.split(' ')[0].toLowerCase()}@${c.domain}`,
      fromName: job.boss,
      subject: `Congratulations, ${next.title}!`,
      body: `Hi ${name},\n\nI'm thrilled to tell you that you've been promoted from ${old.title} to ${next.title}, effective immediately. Your new rate is $${pay}/day.\n\nYou earned this. Keep it up.\n\n${job.boss}`,
      category: 'job',
    });
    log(s, `Promoted to ${next.title} ($${pay}/day).`, 'level');
  } else {
    sendMail(s, {
      from: `${job.boss.split(' ')[0].toLowerCase()}@${c.domain}`,
      fromName: job.boss,
      subject: 'Season review: promotion round',
      body: `Hi ${name},\n\nThe season promotion round just closed. ${chk.next ? `To be considered for ${chk.next.title} next season, here is what's still missing:\n\n${chk.missing.map((m) => '• ' + m).join('\n')}` : "You're at the top of this ladder here. Bigger moves will have to come from outside."}\n\nLet's keep talking.\n\n${job.boss}`,
      category: 'job',
    });
  }
}

export function weeklyLayoffCheck(s: GameState) {
  if (!s.job || s.tutorial.active) return;
  const t = JOB_BY_ID[s.job.titleId];
  const boom = s.boom[t.path];
  const p = LAYOFF_WEEKLY_BASE * (boom < 1 ? 1 + (1 - boom) * 8 : 0.6) * DIFFICULTY[s.difficulty].eventMult * (s.job.performance < 0.45 ? 2 : 1);
  if (useRng(s, (r) => r.chance(p))) {
    const c = company(s, s.job.companyId);
    const severance = round2(s.job.pay * 10);
    endJob(s, 'Laid off');
    s.flags.pendingPay = ((s.flags.pendingPay as number) || 0) + severance;
    s.stats.layoffs++;
    sendMail(s, {
      from: `hr@${c.domain}`,
      fromName: `${c.name} HR`,
      subject: 'Important: changes to your role',
      body: `Dear ${s.character.name},\n\nDue to restructuring in our ${t.path === 'service' ? 'operations' : 'department'}, your position has been eliminated effective immediately. This decision reflects market conditions, not your performance.\n\nYou will receive two weeks of severance ($${severance.toFixed(2)}) with your final pay.\n\nWe're sorry, and we wish you well.\n\n${c.name} Human Resources`,
      category: 'job',
    });
    notify(s, 'Laid off', `${c.name} eliminated your role. Severance arrives on payday.`, 'bad', 'mail');
    log(s, `Laid off from ${c.name}.`, 'bad');
  }
}

// ---------------------------------------------------------------- gigs
export function recentCount(log: number[], day: number, window = 7) {
  return log.filter((d) => day - d < window).length;
}

export function gigPay(s: GameState, gigId: string) {
  const g = GIGS.find((x) => x.id === gigId)!;
  const recent = recentCount(s.stats.gigLog, s.time.day);
  let pay = g.pay * gigDiminish(recent) * (s.character.strength === 'hustler' ? 1.1 : 1);
  if (g.skill === 'mechanics' && s.items.some((i) => i.catalogId === 'eq_toolkit')) pay *= 1.15;
  pay *= 1 + Math.min(0.3, s.skills[g.skill].level / 200);
  return round2(pay * DIFFICULTY[s.difficulty].payMult);
}

// ---- QuickShift board: a fresh set of offers each morning, at most GIG_LIMITS.perDay taken a day.
export interface GigOffer { id: string; gigId: string; client: string; where: string; detail: string }

const GIG_AREAS = ['Old Quarter', 'Riverside', 'Northgate', 'Mill Lane', 'Harbour Row', 'Elm Park', 'Station Hill', 'Canal Side', 'Brickfields', 'Upper Green'];
const GIG_DETAILS: Record<string, string[]> = {
  gig_delivery: ['Lunch rush, five drops, two with tight windows', 'Evening run for three restaurants', 'Grocery and takeaway drops across the district'],
  gig_moving: ['Studio flat to a second-floor walk-up', 'One van, one trip: pack it tight', 'Student move, lots of awkward furniture'],
  gig_dogwalk: ['Three dogs, one of them a known runner', 'Group walk through the park', 'Morning round: four dogs, two leads that pull'],
  gig_survey: ['Opinion survey for a council consultation', 'Footfall survey outside the station', 'Shopper survey on the high street'],
  gig_flyers: ['Two streets of letterboxes, respect the signs', 'Gym opening leaflets, door to door', 'Takeaway menus for a new kitchen'],
  gig_tutor: ['Essay feedback for a sixth-former', 'English practice before an exam', 'Proofreading a college application'],
  gig_pcfix: ['Laptop will not behave, owner is stressed', 'Slow PC, “it was fine yesterday”', 'Family computer with a strange fault'],
  gig_books: ['Month of receipts in a shoebox', 'Quarter-end tidy-up for a corner shop', 'Catch-up bookkeeping for a café'],
};

/** Today's gig state, read-only: yesterday's taken offers no longer count. */
export function gigToday(s: GameState): GigState {
  const g = s.gig;
  if (!g) return { day: s.time.day, taken: [], done: 0, scores: [] };
  if (g.day !== s.time.day) return { ...g, day: s.time.day, taken: [], done: 0 };
  return g;
}

function gigMut(s: GameState): GigState {
  if (!s.gig) s.gig = { day: s.time.day, taken: [], done: 0, scores: [] };
  if (s.gig.day !== s.time.day) { s.gig.day = s.time.day; s.gig.taken = []; s.gig.done = 0; }
  return s.gig;
}

export function gigStage(s: GameState) {
  return Math.max(currentStage(s), playerStage(s));
}

/** Today's QuickShift board. Deterministic per save and day. */
export function gigOffers(s: GameState): GigOffer[] {
  const stage = gigStage(s);
  const r = seeded(s.seed, 'gigs', s.time.day);
  const pool = r.shuffle(GIGS.filter((g) => g.minStage <= stage));
  const n = stage >= 2 ? GIG_LIMITS.boardSizeLater : GIG_LIMITS.boardSize;
  return pool.slice(0, n).map((g, i) => ({
    id: `gig-${s.time.day}-${i}`,
    gigId: g.id,
    client: personName(r),
    where: r.pick(GIG_AREAS),
    detail: r.pick(GIG_DETAILS[g.id] ?? ['One-off job']),
  }));
}

/** QuickShift star rating, 1 to 5, from the last 10 task scores. Null until the first gig. */
export function gigRating(s: GameState): number | null {
  const sc = (s.gig?.scores ?? []).slice(-10);
  if (!sc.length) return null;
  return round2(1 + 4 * (sc.reduce((a, b) => a + b, 0) / sc.length));
}

/** Clients pay a little less to low-rated workers and a little more to top-rated ones. */
export function ratingMult(s: GameState) {
  const r = gigRating(s);
  if (r === null) return 1;
  return r < 3 ? 0.9 : r >= 4.6 ? 1.08 : 1;
}

/** What a gig pays for a task score (0..1): a call-out fee plus most of the rate for good work, and a tip for great work. */
export function gigPayout(base: number, score: number) {
  score = clamp(score, 0, 1);
  const pay = round2(base * (0.3 + 0.8 * score));
  const tip = score >= 0.8 ? round2(base * (score - 0.8)) : 0;
  return { pay, tip, total: round2(pay + tip) };
}

/** Why a gig offer can't be taken right now, or ok. */
export function canTakeGig(s: GameState, offerId: string): ActionResult {
  const offer = gigOffers(s).find((o) => o.id === offerId);
  if (!offer) return fail('That gig is no longer on the board.');
  const g = GIGS.find((x) => x.id === offer.gigId)!;
  const st = gigToday(s);
  if (st.active) return fail('Finish the gig you are on first.');
  if (st.taken.includes(offerId)) return fail('You already took this gig today.');
  if (st.done >= GIG_LIMITS.perDay) return fail(`QuickShift allows ${GIG_LIMITS.perDay} gigs a day. New gigs go up tomorrow morning.`);
  if (gigStage(s) < g.minStage) return fail(`Unlocks at stage ${g.minStage}.`);
  if (s.energy < ENERGY.gig) return fail(`Too tired for a gig (needs ${ENERGY.gig} energy).`);
  if (s.time.minute + TIME.durations.gig > TIME.workEnd) return fail('Too late: QuickShift gigs must finish by midnight.');
  return ok('ready');
}

/** Take a gig: the time and energy are spent now, then the task decides the pay. */
export function startGig(s: GameState, offerId: string): ActionResult {
  const chk = canTakeGig(s, offerId);
  if (!chk.ok) return chk;
  const offer = gigOffers(s).find((o) => o.id === offerId)!;
  const t = spendTime(s, TIME.durations.gig);
  if (!t.ok) return t;
  s.energy -= ENERGY.gig;
  const st = gigMut(s);
  st.taken.push(offerId);
  st.active = { offerId, gigId: offer.gigId, seed: `${s.seed}:${offerId}`, day: s.time.day, client: offer.client };
  return ok('Gig started.', { offerId, gigId: offer.gigId });
}

/** Finish the gig in progress with a task score from 0 to 1. Walking away pays nothing. */
export function finishGig(s: GameState, score: number, abandoned = false): ActionResult {
  const st = gigMut(s);
  const a = st.active;
  if (!a) return fail('No gig in progress.');
  const g = GIGS.find((x) => x.id === a.gigId)!;
  score = abandoned ? 0 : clamp(score, 0, 1);
  const base = round2(gigPay(s, g.id) * ratingMult(s));
  const { pay, tip, total } = abandoned ? { pay: 0, tip: 0, total: 0 } : gigPayout(base, score);
  delete st.active;
  st.done++;
  st.scores.push(round2(score));
  if (st.scores.length > 20) st.scores.shift();
  s.stats.gigLog.push(s.time.day);
  if (s.stats.gigLog.length > 40) s.stats.gigLog.shift();
  s.stats.gigs++;
  if (total > 0) {
    deposit(s, total, `QuickShift gig: ${g.name}${tip ? ' (incl. tip)' : ''}`, 'income');
    s.taxYear.income = round2(s.taxYear.income + total);
    s.stats.totalEarned = round2(s.stats.totalEarned + total);
  }
  addXp(s, g.skill, g.xp * (abandoned ? 0.1 : 0.4 + 0.8 * score));
  const stars = Math.max(1, Math.min(5, Math.round(1 + 4 * score)));
  if (abandoned) {
    notify(s, 'Gig abandoned', `${a.client} reported a no-show on “${g.name}”. No pay, and your QuickShift rating dropped.`, 'bad', 'browser', 'quickshift');
    return ok(`You walked away from the gig. No pay.`, { pay: 0, tip: 0, total: 0, score, stars: 1 });
  }
  if (score < 0.25) notify(s, 'Client complaint', `${a.client} was unhappy with the ${g.name.toLowerCase()} and left a 1-star review.`, 'bad', 'browser', 'quickshift');
  return ok(`Gig done: +$${total.toFixed(2)}${tip ? ` (incl. $${tip.toFixed(2)} tip)` : ''}.`, { pay, tip, total, score, stars });
}

export function abandonGig(s: GameState): ActionResult {
  return finishGig(s, 0, true);
}

/** Take and finish a gig in one go (balance bot and tests). `id` is an offer id or a gig type on today's board. */
export function doGig(s: GameState, id: string, score = 0.65): ActionResult {
  const offers = gigOffers(s);
  const offer = offers.find((o) => o.id === id) ?? offers.find((o) => o.gigId === id && !gigToday(s).taken.includes(o.id));
  if (!offer) return fail(GIGS.some((g) => g.id === id) ? 'No gig like that on today’s board.' : 'Unknown gig.');
  const r = startGig(s, offer.id);
  if (!r.ok) return r;
  return finishGig(s, score);
}

/** Called each morning: a gig left unfinished overnight counts as a no-show. */
export function closeGigDay(s: GameState) {
  if (s.gig?.active) abandonGig(s);
}

// ---------------------------------------------------------------- portfolio projects
export const PROJECT_SESSIONS = 5;

export function workOnProject(s: GameState, tool?: 'forge' | 'canvas'): ActionResult {
  if (tool === 'forge' && !s.computer.installed.includes('devkit')) return fail('Install Forge IDE first.');
  if (tool === 'canvas' && !s.computer.installed.includes('canvas')) return fail('Install Canvas Studio first.');
  if (computerTier(s) < 1) return fail('You need at least a tier-1 computer for portfolio projects.');
  const energy = s.character.strength === 'creative' ? 18 : ENERGY.project;
  if (s.energy < energy) return fail('Not enough energy.');
  const t = spendTime(s, TIME.durations.project);
  if (!t.ok) return t;
  s.energy -= energy;
  const prog = ((s.flags.projectProgress as number) || 0) + 1;
  s.flags.projectSessions = ((s.flags.projectSessions as number) || 0) + 1;
  const path = s.job ? JOB_BY_ID[s.job.titleId].path : 'tech';
  const skill = JOB_BY_ID[s.job?.titleId ?? 't_jrdev'].main;
  addXp(s, skill, (380 + 120 * currentStage(s)) * (tool ? 1 + TOOL_PROJECT_XP : 1));
  if (prog >= PROJECT_SESSIONS) {
    s.flags.projectProgress = 0;
    s.projects++;
    s.character.reputation = clamp(s.character.reputation + 0.03, 0, 1);
    addFile(s, `Portfolio project ${s.projects}.zip`, 'documents', 'zip', `Portfolio project #${s.projects} (${path})`);
    log(s, `Finished portfolio project #${s.projects}.`, 'level');
    return ok(`Portfolio project #${s.projects} finished! It counts toward jobs that need a project.`);
  }
  s.flags.projectProgress = prog;
  return ok(`Project progress ${prog}/${PROJECT_SESSIONS}.`);
}

// ---------------------------------------------------------------- freelance contracts (Taskforge)
export function generateContracts(s: GameState) {
  s.contracts = s.contracts.filter((c) => c.status === 'active' || (c.status === 'open' && c.deadlineDay > s.time.day));
  const open = s.contracts.filter((c) => c.status === 'open').length;
  const stage = Math.max(currentStage(s), playerStage(s));
  useRng(s, (r) => {
    for (let i = open; i < 8; i++) {
      const skill = r.pick(['programming', 'design', 'writing', 'accounting', 'analysis', 'systems', 'engineering', 'sales'] as const);
      const lvl = Math.max(3, Math.round((stage - 1) * 12 + r.int(-4, 10)));
      const sessions = r.int(2, 6);
      const comp = r.pick(s.companies);
      const titles: Record<string, string[]> = {
        programming: ['Fix checkout bugs', 'Build a booking widget', 'Automate a CSV report', 'Migrate a small API'],
        design: ['Logo refresh', 'Landing page mockups', 'Poster series', 'Pitch deck design'],
        writing: ['Blog series (5 posts)', 'Product descriptions', 'Newsletter rewrite', 'Grant application edit'],
        accounting: ['Quarter-end bookkeeping', 'Expense reconciliation', 'Payroll clean-up'],
        analysis: ['Pricing model', 'Market sizing memo', 'Cash-flow forecast'],
        systems: ['Office network setup', 'Laptop fleet rollout', 'Backup system audit'],
        engineering: ['Solar site survey', 'Load calculation review', 'CAD drawings update'],
        sales: ['Cold outreach campaign', 'CRM clean-up and follow-ups', 'Trade fair booth staffing'],
      };
      s.contracts.push({
        id: r.id('ct'),
        title: r.pick(titles[skill]),
        client: comp.id,
        skill,
        req: lvl,
        sessions,
        done: 0,
        pay: Math.round(sessions * (40 + lvl * 9) * r.float(0.85, 1.2)),
        deadlineDay: s.time.day + sessions + r.int(2, 6),
        status: 'open',
      });
    }
  });
}

export function takeContract(s: GameState, id: string): ActionResult {
  const c = s.contracts.find((x) => x.id === id);
  if (!c || c.status !== 'open') return fail('Contract unavailable.');
  if (s.skills[c.skill].level < c.req) return fail(`Needs ${SKILLS[c.skill].name} level ${c.req}.`);
  if (s.contracts.filter((x) => x.status === 'active').length >= 2) return fail('You can run at most two contracts at once.');
  c.status = 'active';
  return ok(`Contract accepted. Deliver ${c.sessions} work sessions by ${fmtDate(c.deadlineDay)}.`);
}

export function workContract(s: GameState, id: string): ActionResult {
  const c = s.contracts.find((x) => x.id === id);
  if (!c || c.status !== 'active') return fail('Not an active contract.');
  if (s.energy < ENERGY.contract) return fail('Not enough energy.');
  const t = spendTime(s, TIME.durations.contract);
  if (!t.ok) return t;
  s.energy -= ENERGY.contract;
  c.done++;
  addXp(s, c.skill, 250 + c.req * 22);
  if (c.done >= c.sessions) {
    c.status = 'done';
    deposit(s, c.pay, `Taskforge contract: ${c.title}`, 'income');
    s.taxYear.income = round2(s.taxYear.income + c.pay);
    s.stats.totalEarned = round2(s.stats.totalEarned + c.pay);
    s.character.reputation = clamp(s.character.reputation + 0.01, 0, 1);
    return ok(`Contract delivered! +$${c.pay}.`);
  }
  return ok(`Session logged (${c.done}/${c.sessions}).`);
}

export function dailyContracts(s: GameState) {
  for (const c of s.contracts) {
    if (c.status === 'active' && c.deadlineDay < s.time.day) {
      c.status = 'failed';
      s.character.reputation = clamp(s.character.reputation - 0.03, 0, 1);
      notify(s, 'Contract missed', `You missed the deadline for "${c.title}". Your reputation took a hit.`, 'bad');
    }
  }
}

export function newContractId(s: GameState) {
  return uid(s, 'ct');
}
export type { Contract };
