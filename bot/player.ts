// The balance bot's player: plays one game day at a time through the same engine calls the UI uses.
import {
  advanceDay, waitUntil, openListings, apply, completeInterview, acceptOffer, negotiate, workShift, canWork, sleep, gigOffers, gigToday,
  nextTitle, requirements, skillMatch, dressLevel, computerTier, currentStage, playerStage, enroll, studySession, canStudy,
  examReady, takeExam, courseUnlocked, doGig, gigPay, workOnProject, buyCatalog, moveHousing, setFoodPlan, openBroker,
  buyAsset, sellAsset, portfolioValue, cashTotal, weeklyCostTotal, pendingReturn, fileTaxes, educationCredit, canFound,
  foundCompany, hire, workOnCompany, setBusiness, register, depositTo, withdrawFrom, playSlots, acknowledgeRealityCheck,
  limits, Rng,
} from '../src/engine';
import type { GameState, JobTitle, CareerPath } from '../src/engine/types';
import { reliefStatus, applyRelief, applyPermit } from '../src/engine/civic';
import { JOB_BY_ID, JOB_TITLES, COURSES, CATALOG, PATH_KEYWORDS, HOUSING, GIGS, ENERGY, TIME, HEALTH, FOUNDING_CAPITAL } from '../src/config';
import type { Profile } from './profiles';

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const score = (r: Rng, m: number, sd: number) => clamp01(r.normal(m, sd));

export interface Ctx {
  p: Profile;
  path: CareerPath;
  r: Rng;
  negDays: number; // consecutive days with negative cash
}

// ---------------------------------------------------------------- goals
function pathTitles(s: GameState, path: CareerPath, stage: number) {
  return JOB_TITLES.filter((t) => t.path === path && t.stage === stage && (!t.legacy || t.legacy <= s.generation));
}

function gap(s: GameState, t: JobTitle) {
  return Math.max(0, t.mainReq - s.skills[t.main].level) + Math.max(0, t.secondaryReq - s.skills[t.secondary].level) * 0.6 + (t.cert && !s.certificates.includes(t.cert) ? 6 : 0);
}

/** The title the player is working toward: the next promotion on their path, or the nearest title on it. */
export function goalTitle(s: GameState, c: Ctx): JobTitle | undefined {
  const cur = s.job ? JOB_BY_ID[s.job.titleId] : undefined;
  if (cur && cur.path === c.path) return nextTitle(s);
  const stage = Math.min(6, Math.max(2, cur ? cur.stage + 1 : playerStage(s)));
  return pathTitles(s, c.path, stage).sort((a, b) => gap(s, a) - gap(s, b))[0];
}

function spare(s: GameState, c: Ctx) {
  return cashTotal(s) - c.p.bufferWeeks * weeklyCostTotal(s);
}

// ---------------------------------------------------------------- shopping
function own(s: GameState, id: string) {
  return s.items.some((i) => i.catalogId === id);
}

function buy(s: GameState, id: string, budget: number) {
  const it = CATALOG.find((x) => x.id === id)!;
  if (own(s, id) || it.price > budget) return false;
  return buyCatalog(s, id).ok;
}

function ensureDress(s: GameState, c: Ctx, level: number) {
  if (dressLevel(s) >= level) return true;
  const id = ['', 'cl_smart', 'cl_suit', 'cl_exec'][level];
  return buy(s, id, cashTotal(s) - weeklyCostTotal(s));
}

function ensureComputer(s: GameState, c: Ctx, tier: number) {
  if (computerTier(s) >= tier) return true;
  const id = ['', 'pc_refurb', 'pc_mid', 'pc_pro', 'pc_elite'][tier];
  return buy(s, id, spare(s, c) + (c.p.id === 'casual' ? 0 : weeklyCostTotal(s)));
}

// ---------------------------------------------------------------- job search
function resumeFor(s: GameState, c: Ctx, keywords: string[], t: JobTitle) {
  let res = s.resumes.find((x) => x.id === 'bot');
  if (!res) {
    res = { id: 'bot', name: 'My resume', summary: 0, keywords: [], skills: [], createdDay: s.time.day, updatedDay: s.time.day };
    s.resumes.push(res);
  }
  if (c.p.tailor) {
    res.keywords = [...new Set([...keywords, ...PATH_KEYWORDS[t.path]])].slice(0, 8);
    res.skills = [...new Set([t.main, t.secondary, 'communication', 'negotiation'] as const)].slice(0, 4);
  } else if (!res.keywords.length) {
    res.keywords = PATH_KEYWORDS[c.path].slice(0, 6);
    res.skills = ['customerService', 'communication'];
  }
  res.updatedDay = s.time.day;
  return res.id;
}

function wantListing(s: GameState, c: Ctx, t: JobTitle, pay: number) {
  if (s.businesses.length) return false; // founders run their company instead
  const cur = s.job ? JOB_BY_ID[s.job.titleId] : undefined;
  const onPath = t.path === c.path;
  // stuck at stage 1 for a while: any stage-2 job will do, the path can wait
  const stuck = playerStage(s) === 1 && s.time.day > 40;
  if (!onPath && !(t.stage === 1 && !s.job) && !(stuck && t.stage === 2)) return false;
  if (requirements(s, t).some((q) => q.hard && !q.met)) return false;
  if (skillMatch(s, t) < c.p.minMatch) return false;
  if (t.dress > dressLevel(s) + 1) return false;
  if (cur) {
    if (t.stage < cur.stage) return false;
    if (cur.path === c.path && pay < s.job!.pay * (1 + c.p.hopMargin) && t.stage === cur.stage) return false;
    // a small pay cut is worth it to get onto the chosen path
    if (pay < s.job!.pay * (cur.path !== c.path && onPath ? 0.85 : 0.97)) return false;
  }
  return true;
}

function applyForJobs(s: GameState, c: Ctx, n: number) {
  const pending = s.applications.filter((a) => ['pending', 'interview', 'offer'].includes(a.status)).length;
  let left = Math.min(n, c.p.maxPending - pending);
  if (left <= 0) return;
  const list = openListings(s)
    .map((l) => ({ l, t: JOB_BY_ID[l.titleId] }))
    .filter(({ l, t }) => t && wantListing(s, c, t, l.pay))
    .sort((a, b) => b.t.stage - a.t.stage || b.l.pay - a.l.pay);
  for (const { l, t } of list) {
    if (left <= 0 || s.energy < ENERGY.apply + 15) break;
    if (t.dress > dressLevel(s) && !ensureDress(s, c, t.dress)) continue;
    const rid = resumeFor(s, c, l.keywords, t);
    const res = apply(s, l.id, {
      resumeId: rid,
      coverLetter: c.p.tailor,
      testScore: l.test ? score(c.r, c.p.exam, 0.08) : undefined,
      answers: c.p.tailor ? [] : c.r.chance(0.35) ? [2] : [],
    });
    if (!res.ok) break;
    left--;
  }
}

function handleOffers(s: GameState, c: Ctx) {
  const open = s.offers.filter((o) => o.status === 'open' && o.expiresDay >= s.time.day);
  if (!open.length || s.businesses.length) return;
  const rank = (o: (typeof open)[number]) => {
    const t = JOB_BY_ID[s.listings.find((l) => l.id === o.listingId)!.titleId];
    return (t.path === c.path ? 1 : 0.8) * o.pay * (1 + t.stage * 0.05);
  };
  const best = open.sort((a, b) => rank(b) - rank(a))[0];
  const t = JOB_BY_ID[s.listings.find((l) => l.id === best.listingId)!.titleId];
  const cur = s.job ? JOB_BY_ID[s.job.titleId] : undefined;
  const take = !cur || t.stage > cur.stage || (cur.path !== c.path && t.path === c.path) || best.pay >= s.job!.pay * (1 + c.p.hopMargin / 2);
  if (!take) return;
  if (c.p.negotiate > 0 && cur) negotiate(s, best.id, c.p.negotiate);
  if (s.offers.find((o) => o.id === best.id)?.status === 'open') acceptOffer(s, best.id);
}

// ---------------------------------------------------------------- learning
function bestCourse(s: GameState, skill: string, budget: number) {
  return COURSES.filter((x) => x.platform === 'learnloft' && x.skill === skill && courseUnlocked(s, x) && x.cost <= budget && !s.enrollments.some((e) => e.courseId === x.id && !e.completed))
    .sort((a, b) => b.stage - a.stage || a.cost - b.cost)[0];
}

function pickCourses(s: GameState, c: Ctx) {
  const active = s.enrollments.filter((e) => !e.completed).length;
  if (active >= c.p.courses) return;
  const goal = goalTitle(s, c);
  if (!goal) return;
  const budget = spare(s, c);
  if (goal.cert && !s.certificates.includes(goal.cert)) {
    const cc = COURSES.find((x) => x.cert === goal.cert);
    if (cc && courseUnlocked(s, cc) && !s.enrollments.some((e) => e.courseId === cc.id && !e.completed)) {
      // sells some of the index fund when the certificate costs more than the cash on hand
      if (cc.cost > budget && cc.cost <= budget + portfolioValue(s) * 0.9) raiseCash(s, cc.cost - budget + 50);
      if (cc.cost <= spare(s, c)) { enroll(s, cc.id); return; }
      if (cc.cost > budget * 0.5) return; // saving up for it
    }
  }
  const gaps = [
    { skill: goal.main, g: goal.mainReq - s.skills[goal.main].level },
    { skill: goal.secondary, g: goal.secondaryReq - s.skills[goal.secondary].level },
  ].filter((x) => x.g > 0).sort((a, b) => b.g - a.g);
  if (!gaps.length) {
    const after = pathTitles(s, c.path, Math.min(6, goal.stage + 1))[0];
    if (after) gaps.push({ skill: after.main, g: 1 });
  }
  for (const g of gaps) {
    const cc = bestCourse(s, g.skill, budget);
    if (cc && enroll(s, cc.id).ok) return;
  }
}

// ---------------------------------------------------------------- money
function weeklyMoney(s: GameState, c: Ctx) {
  const p = c.p;
  const stage = Math.max(currentStage(s), playerStage(s));
  // food: look after health when it slips
  const food = s.character.health < 55 && spare(s, c) > 300 && p.id !== 'casual' ? 'healthy' : spare(s, c) < 0 && p.id !== 'casual' ? 'basic' : 'normal';
  if (s.foodPlan !== food) setFoodPlan(s, food);
  // gear
  if (p.gear) {
    buy(s, 'eq_headset', spare(s, c) - 300);
    buy(s, 'eq_webcam', spare(s, c) - 300);
    buy(s, 'dc_desk', spare(s, c) - 1500);
    buy(s, 'dc_chair', spare(s, c) - 1500);
  }
  // housing
  const cur = HOUSING.find((h) => h.id === s.housing.id);
  if (cur && !s.housing.owned) {
    const allowed = HOUSING.filter((h) => h.minStage <= stage);
    let want = cur;
    if (p.housing === 'eager') want = allowed.filter((h) => h.deposit + 80 + h.rent * 6 <= cashTotal(s)).pop() ?? cur;
    else if (p.housing === 'normal') {
      const up = HOUSING[HOUSING.indexOf(cur) + 1];
      if (up && up.minStage <= stage && spare(s, c) >= up.deposit + 80 + up.rent * 20) want = up;
    } else if (stage >= 4) {
      const up = HOUSING[HOUSING.indexOf(cur) + 1];
      if (up && up.quality <= 2 && spare(s, c) >= up.deposit + 80 + up.rent * 30) want = up;
    }
    if (want !== cur && HOUSING.indexOf(want) > HOUSING.indexOf(cur)) moveHousing(s, want.id);
  }
  // investing
  if (p.invest > 0 && stage >= 2) {
    if (!s.flags.brokerOpen) openBroker(s);
    const reserve = 600 * stage;
    const amount = Math.floor((spare(s, c) - reserve) * p.invest);
    if (amount >= 100 && s.flags.brokerOpen) buyAsset(s, 'HALX', amount);
  }
}

function raiseCash(s: GameState, need: number) {
  const h = s.holdings.find((x) => x.symbol === 'HALX');
  if (!h || need <= 0) return;
  const v = portfolioValue(s);
  if (v > 0) sellAsset(s, 'HALX', Math.min(1, (need * 1.02) / v));
}

function founder(s: GameState, c: Ctx) {
  if (!c.p.found) return;
  if (!s.businesses.length) {
    if (!s.flags.permitBusiness && playerStage(s) >= 5) applyPermit(s);
    if (!canFound(s).ok) return;
    const capital = 40000;
    raiseCash(s, capital + 2000 - cashTotal(s));
    if (foundCompany(s, `Bot Works ${s.seed % 1000}`, c.path, capital).ok) {
      const b = s.businesses[0];
      hire(s, b.id, 'Engineer');
      hire(s, b.id, 'Salesperson');
      setBusiness(s, b.id, { price: 1.1, marketing: 600 });
      s.flags.founderDraw = 1200;
    }
    return;
  }
  const b = s.businesses[0];
  const workday = s.time.day % 7 < 5 && s.character.health > HEALTH.low;
  if (workday && s.energy >= ENERGY.shift && s.time.minute + TIME.durations.shift <= TIME.dayEnd) workOnCompany(s, b.id, score(c.r, c.p.task, c.p.taskSd));
  if (b.cash > 60000 && b.staff.length < 8) hire(s, b.id, c.r.chance(0.5) ? 'Engineer' : 'Salesperson');
}

function gamble(s: GameState, c: Ctx) {
  if (!c.p.gamble || s.settings.hideGambling) return;
  const site = 'gildedgull.bet';
  if (!s.casino[site]) register(s, site, 'botplayer');
  const lim = limits(s).stake * c.p.gamble;
  const a = s.casino[site]!;
  const want = lim - a.wallet;
  if (want >= 5) depositTo(s, site, Math.min(want, Math.max(0, cashTotal(s))), false);
  const stake = Math.max(1, Math.round(lim / 25));
  for (let i = 0; i < 40; i++) {
    if ((s.stats.roundsSinceCheck ?? 0) >= 50) acknowledgeRealityCheck(s);
    if (!playSlots(s, site, stake).ok) break;
  }
  // cashes out big wins now and then
  if (a.wallet > lim * 2 && c.r.chance(0.5)) withdrawFrom(s, site, Math.round(a.wallet / 2));
}

// ---------------------------------------------------------------- the day
interface Act { minutes: number; energy: number; run: () => unknown }

function attendInterviews(s: GameState, c: Ctx, nextMinutes: number) {
  const ivs = s.interviews.filter((i) => i.status === 'scheduled' && i.day === s.time.day).sort((a, b) => a.minute - b.minute);
  for (const iv of ivs) {
    const close = iv.minute + 120;
    if (s.time.minute + nextMinutes <= close) continue; // the next action fits before the call closes
    if (s.time.minute < iv.minute - 30) waitUntil(s, iv.minute - 30);
    completeInterview(s, iv.id, score(c.r, c.p.interview, 0.08));
  }
}

function runPlan(s: GameState, c: Ctx, acts: Act[]) {
  const ivToday = () => s.interviews.some((i) => i.status === 'scheduled' && i.day === s.time.day);
  for (const a of acts) {
    attendInterviews(s, c, a.minutes);
    if (s.time.minute + a.minutes > Math.min(TIME.workEnd, c.p.bedtime)) continue;
    if (s.energy < a.energy + (ivToday() ? ENERGY.interview : 0)) continue;
    a.run();
  }
  attendInterviews(s, c, 99999);
}

function shouldWork(s: GameState, c: Ctx) {
  if (!s.job || !canWork(s).ok) return false;
  const t = JOB_BY_ID[s.job.titleId];
  if (s.job.shiftsThisWeek < t.shiftsPerWeek) return true;
  return c.p.overtime && s.character.health > 50;
}

export function playDay(s: GameState, c: Ctx) {
  const { p, r } = c;
  if (s.gameOver) return;
  if (r.chance(p.skip)) { goToBed(s, c); return; }
  const engaged = r.chance(p.engaged);
  const day = s.time.day;

  // admin first thing
  const ret = pendingReturn(s);
  if (ret && (engaged || r.chance(0.2))) fileTaxes(s, educationCredit(s, ret.year));
  handleOffers(s, c);
  if (cashTotal(s) < 0) c.negDays++; else c.negDays = 0;
  if (c.negDays > 10 && reliefStatus(s).eligible) applyRelief(s);
  if (cashTotal(s) < weeklyCostTotal(s)) raiseCash(s, weeklyCostTotal(s) * 2 - cashTotal(s));
  if (engaged && day % 7 === 2) weeklyMoney(s, c);
  if (engaged) pickCourses(s, c);
  const goal = goalTitle(s, c);
  if (goal?.computer) ensureComputer(s, c, goal.computer);
  const needProject = !!goal?.project && s.projects < 1;
  if (needProject) ensureComputer(s, c, 1);

  const acts: Act[] = [];
  const working = shouldWork(s, c);
  if (working) {
    const t = JOB_BY_ID[s.job!.titleId];
    acts.push({ minutes: t.partTime ? 300 : TIME.durations.shift, energy: 40, run: () => workShift(s, score(r, p.task, p.taskSd)) });
  }
  if (s.businesses.length) acts.push({ minutes: TIME.durations.shift, energy: ENERGY.shift, run: () => founder(s, c) });
  if (engaged) {
    for (const e of s.enrollments.filter((x) => !x.completed)) {
      acts.push({ minutes: 90, energy: ENERGY.course, run: () => examReady(s, e.courseId).ok && takeExam(s, e.courseId, score(r, p.exam, 0.1)) });
      acts.push({ minutes: TIME.durations.course, energy: ENERGY.course, run: () => canStudy(s, e.courseId).ok && studySession(s, e.courseId, score(r, p.task, 0.1)) });
    }
    if (needProject && computerTier(s) >= 1) acts.push({ minutes: TIME.durations.project, energy: ENERGY.project, run: () => workOnProject(s) });
    acts.push({ minutes: TIME.durations.apply * p.appsPerDay, energy: ENERGY.apply, run: () => applyForJobs(s, c, p.appsPerDay) });
    const gigs = (working ? 0 : p.gigsOff) + (cashTotal(s) < 0 ? 1 : 0);
    const stage = Math.max(currentStage(s), playerStage(s));
    for (let i = 0; i < gigs; i++) {
      acts.push({ minutes: TIME.durations.gig, energy: ENERGY.gig, run: () => {
        if (s.character.health < HEALTH.low + 5 && cashTotal(s) > 0) return;
        const taken = gigToday(s).taken;
        const o = gigOffers(s).filter((x) => !taken.includes(x.id) && GIGS.find((g) => g.id === x.gigId)!.minStage <= stage).sort((a, b) => gigPay(s, b.gigId) - gigPay(s, a.gigId))[0];
        if (o) doGig(s, o.id, score(r, p.task, p.taskSd));
      } });
    }
  } else if (r.chance(0.3)) {
    acts.push({ minutes: TIME.durations.apply, energy: ENERGY.apply, run: () => applyForJobs(s, c, 1) });
  }
  if (!s.job && !engaged) acts.push({ minutes: TIME.durations.gig, energy: ENERGY.gig, run: () => { const o = gigOffers(s).find((x) => !gigToday(s).taken.includes(x.id)); if (o) doGig(s, o.id, score(r, p.task, p.taskSd)); } });
  runPlan(s, c, acts);
  if (engaged || r.chance(0.5)) gamble(s, c);
  if (engaged && !s.businesses.length) founder(s, c);
  handleOffers(s, c);
  goToBed(s, c);
}

/** Evenings pass until bedtime; some nights run late. Sleep then sets tomorrow's energy. */
function goToBed(s: GameState, c: Ctx) {
  const bed = c.p.bedtime + (c.r.chance(c.p.lateNights) ? 90 : 0);
  if (s.time.minute < bed) s.time.minute = Math.min(bed, TIME.dayEnd - 1);
  sleep(s);
}

/** The guided first session, as a new player would do it. */
export function firstSession(s: GameState, c: Ctx) {
  resumeFor(s, c, ['customer service', 'teamwork', 'cash handling'], JOB_BY_ID[s.listings.find((l) => l.tutorial)?.titleId ?? JOB_TITLES[0].id]);
  for (const l of s.listings.filter((x) => x.tutorial)) apply(s, l.id, { resumeId: 'bot', coverLetter: true });
  for (const iv of s.interviews.filter((i) => i.status === 'scheduled')) {
    if (s.time.minute < iv.minute - 30) waitUntil(s, iv.minute - 30);
    completeInterview(s, iv.id, 0.75);
  }
  handleOffers(s, c);
  const o = s.offers.find((x) => x.status === 'open');
  if (o) acceptOffer(s, o.id);
  if (s.job && canWork(s).ok) workShift(s, 0.7);
}
