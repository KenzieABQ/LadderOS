import { describe, it, expect } from 'vitest';
import { newGame } from '../src/engine/state';
import type { GameState } from '../src/engine/types';
import { advanceDay, tick } from '../src/engine/time';
import { cashTotal } from '../src/engine/bank';
import { signUp } from '../src/engine/accounts';
import { earnedNetWorth, netWorth, checkMilestones } from '../src/engine/progression';
import { rot13, pickReply, forumReply, forumNewThread, isVisible, backroomLogin, solvePuzzle, CIPHER_TEXT, FORUM_POSTS_PER_DAY, FORUM_DOMAIN } from '../src/engine/forum';
import { inheritanceTax, retireStatus, retire, heirOptions, canStartHeir, estateFor } from '../src/engine/legacy';
import { createSite, publishSite, updateSite, writePost, createProduct, weeklyWebsite } from '../src/engine/website';
import { canFound, foundCompany, hire, fire, workOnCompany, weeklyBusiness, withdrawDividend, acquire, acquisitionPrice } from '../src/engine/business';
import { softwareBonus, workOnProject } from '../src/engine/work';
import { LEGACY, MAX_GENERATIONS, FOUNDING_CAPITAL } from '../src/config/economy';
import { WEB } from '../src/config/website';
import { STAGES } from '../src/config/careers';
import { evaluateSheet, display } from '../src/apps/spreadsheet/formula';
import { lint } from '../src/apps/forge/lint';

const game = (seed = 7, extra: Partial<Parameters<typeof newGame>[0]> = {}) => newGame({ name: 'Test Person', age: 22, education: 'highschool', strength: 'people', seed, skipTutorial: true, ...extra });

describe('forum', () => {
  it('rot13 is its own inverse and the cipher hides the answer', () => {
    expect(rot13(rot13('Port Halden, 2024!'))).toBe('Port Halden, 2024!');
    expect(CIPHER_TEXT.toLowerCase()).not.toContain('lighthouse');
    expect(rot13(CIPHER_TEXT).toLowerCase()).toContain('lighthouse');
  });

  it('regulars answer with a tip that matches the question', () => {
    const s = game();
    expect(pickReply(s, 'How do I negotiate my salary offer?').author).toBe('ledgerlass');
    expect(pickReply(s, 'Got scammed on Swapyard, can I dispute?').author).toBe('rentday_rory');
    expect(pickReply(s, 'Should I put money into an index fund?').author).toBe('quietcompounder');
  });

  it('posting needs an account, has a daily limit, and the reply appears later', () => {
    const s = game();
    expect(forumReply(s, 'lost-offer', 'Hello everyone').ok).toBe(false);
    expect(signUp(s, FORUM_DOMAIN, 'tester', 'harbour-Kettle-41').ok).toBe(true);
    expect(forumReply(s, 'lost-offer', 'How much should I ask for when I negotiate?').ok).toBe(true);
    const reply = s.forum.posts.find((p) => !p.mine)!;
    expect(reply.text).toContain('@tester');
    expect(isVisible(s, reply)).toBe(false);
    tick(s, 95);
    expect(isVisible(s, reply)).toBe(true);
    for (let i = 1; i < FORUM_POSTS_PER_DAY; i++) expect(forumReply(s, 'lost-offer', `Another question number ${i}`).ok).toBe(true);
    expect(forumReply(s, 'lost-offer', 'One too many').ok).toBe(false);
    advanceDay(s);
    const t = forumNewThread(s, 'start', 'Is a course worth it for sales?', 'I want a promotion at the cafe.');
    expect(t.ok).toBe(true);
    expect(s.forum.threads).toHaveLength(1);
  });

  it('the back room opens with the password and pays out each puzzle once', () => {
    const s = game();
    expect(solvePuzzle(s, 'cipher', 'lighthouse').ok).toBe(false);
    expect(backroomLogin(s, 'hello').ok).toBe(false);
    expect(backroomLogin(s, 'Welcome').ok).toBe(true);
    const cash = cashTotal(s);
    expect(solvePuzzle(s, 'cipher', 'the sea').ok).toBe(false);
    expect(solvePuzzle(s, 'cipher', 'The Lighthouse.').ok).toBe(true);
    expect(solvePuzzle(s, 'cipher', 'lighthouse').ok).toBe(false);
    expect(cashTotal(s)).toBeCloseTo(cash + 250, 2);
    expect(s.flags.solvedCipher).toBe(true);
    expect(solvePuzzle(s, 'fineprint', '20').ok).toBe(true);
    expect(solvePuzzle(s, 'keeper', 'OKAFOR-22').ok).toBe(true);
    expect(s.flags.keeper).toBe(true);
    expect(s.files.some((f) => f.name === "keeper's-notebook.txt")).toBe(true);
  });
});

describe('legacy', () => {
  it('taxes estates by band', () => {
    expect(inheritanceTax(100000)).toBe(0);
    expect(inheritanceTax(250000)).toBe(0);
    expect(inheritanceTax(1000000)).toBe(150000);
    expect(inheritanceTax(3000000)).toBe(Math.round(1750000 * 0.2 + 1000000 * 0.35));
  });

  it('retirement needs earned wealth and time, or age', () => {
    const s = game();
    expect(retireStatus(s).ok).toBe(false);
    expect(retire(s).ok).toBe(false);
    s.accounts[0].balance += LEGACY.minEarnedNetWorth + 50000;
    expect(retireStatus(s).ok).toBe(false); // not enough days yet
    s.time.day = LEGACY.minDays;
    expect(retireStatus(s).ok).toBe(true);
    const old = game(8, { age: LEGACY.anyAge });
    expect(retireStatus(old).ok).toBe(true);
  });

  it('gambling profit does not count toward retirement', () => {
    const s = game();
    s.time.day = LEGACY.minDays;
    s.accounts[0].balance += LEGACY.minEarnedNetWorth + 10000;
    s.stats.gamblingNet = 100000;
    expect(retireStatus(s).ok).toBe(false);
  });

  it('the heir starts the next generation with a capped, taxed inheritance that never unlocks milestones', () => {
    const s = game();
    s.time.day = LEGACY.minDays;
    s.accounts[0].balance += 2_000_000;
    expect(retire(s).ok).toBe(true);
    expect(s.retired).toBe(true);
    expect(canStartHeir(s, { first: 'M', education: 'bachelor', strength: 'numbers' }).ok).toBe(false);
    const est = estateFor(s);
    expect(est.passedOn).toBeLessThanOrEqual(LEGACY.heirCap);
    const opts = heirOptions(s, { first: 'Morgan', education: 'bachelor', strength: 'numbers' });
    expect(opts.name).toBe('Morgan Person');
    expect(opts.generation).toBe(2);
    expect(opts.tuitionPaid).toBe(true);
    const heir = newGame({ ...opts, seed: 99 });
    expect(heir.generation).toBe(2);
    expect(heir.legacyBonus).toBeGreaterThan(0);
    expect(heir.family).toHaveLength(1);
    expect(heir.loans.some((l) => l.kind === 'student')).toBe(false);
    expect(netWorth(heir)).toBeGreaterThan(100000);
    expect(earnedNetWorth(heir)).toBeLessThan(1000);
    checkMilestones(heir);
    expect(heir.milestones.some((m) => m.amount >= 10000)).toBe(false);
  });

  it('stops after the last generation', () => {
    const s = game(9, { generation: MAX_GENERATIONS, age: LEGACY.anyAge });
    expect(retire(s).ok).toBe(true);
    expect(canStartHeir(s, { first: 'Last', education: 'college', strength: 'people' }).ok).toBe(false);
  });
});

describe('player website', () => {
  const withSite = () => {
    const s = game(11);
    expect(createSite(s, 'Test Studio').ok).toBe(false); // not installed
    s.computer.installed.push('sitesmith');
    expect(createSite(s, 'Test Studio').ok).toBe(true);
    expect(s.website!.domain).toBe(`test-studio.${WEB.tld}`);
    return s;
  };

  it('needs real About text to publish, then costs hosting each week', () => {
    const s = withSite();
    expect(publishSite(s, true).ok).toBe(false);
    updateSite(s, { about: 'I make posters and write guides for people starting out in Port Halden.' });
    expect(publishSite(s, true).ok).toBe(true);
    const before = cashTotal(s);
    weeklyWebsite(s);
    expect(cashTotal(s)).toBeCloseTo(before - WEB.hostingWeekly, 2);
    expect(s.website!.visitors).toBeGreaterThan(0);
  });

  it('posts and products bring visitors and sales over time', () => {
    const s = withSite();
    s.skills.design.level = 40;
    s.skills.writing.level = 30;
    updateSite(s, { about: 'I make posters and write guides for people starting out in Port Halden.', sections: ['about', 'resume', 'blog', 'portfolio', 'contact'], shop: true });
    publishSite(s, true);
    expect(writePost(s, 'Hi', 'short').ok).toBe(false);
    expect(writePost(s, 'My first month', 'x'.repeat(400)).ok).toBe(true);
    expect(writePost(s, 'Second post today', 'y'.repeat(400)).ok).toBe(false);
    expect(createProduct(s, 'snippets', 'Snippets', 20).ok).toBe(false); // programming too low
    expect(createProduct(s, 'print', 'Harbour at dusk', 8).ok).toBe(true);
    s.energy = 100;
    expect(createProduct(s, 'template', 'Cafe menu kit', 18).ok).toBe(true);
    for (let w = 0; w < 20; w++) weeklyWebsite(s);
    expect(s.website!.visitors).toBeGreaterThan(30);
    expect(s.website!.sales).toBeGreaterThan(0);
    expect(s.website!.revenue).toBeGreaterThan(0);
    expect(Number(s.flags.webRep)).toBeLessThanOrEqual(WEB.repCap);
  });
});

describe('company', () => {
  const founder = () => {
    const s = game(12);
    expect(canFound(s).ok).toBe(false);
    s.stageReached[5] = 1;
    s.accounts[0].balance += FOUNDING_CAPITAL + 50000;
    s.flags.permitBusiness = true;
    // founding is a stage-6 move: it needs the same stage-5 experience as an executive job
    expect(canFound(s).missing.join(' ')).toContain('days of experience at stage 5');
    s.stageDays[5] = STAGES[5].expDays;
    expect(canFound(s).ok).toBe(true);
    expect(foundCompany(s, 'Test Works', 'tech', 40000).ok).toBe(true);
    return s;
  };

  it('a founder hires, works, closes weeks and pays dividends', () => {
    const s = founder();
    const b = s.businesses[0];
    expect(s.job).toBeNull();
    expect(hire(s, b.id, 'Engineer').ok).toBe(true);
    expect(hire(s, b.id, 'Salesperson').ok).toBe(true);
    expect(fire(s, b.id, 1).ok).toBe(true);
    expect(b.staff).toHaveLength(1);
    const q = b.quality;
    expect(workOnCompany(s, b.id, 0.8).ok).toBe(true);
    expect(workOnCompany(s, b.id, 0.8).ok).toBe(false); // once a day
    expect(b.quality).toBeGreaterThan(q);
    for (let i = 0; i < 4; i++) weeklyBusiness(s);
    expect(b.revenueHistory).toHaveLength(4);
    const cash = b.cash;
    expect(withdrawDividend(s, b.id, Math.floor(cash / 2)).ok).toBe(cash >= 2);
  });

  it('gambling winnings cannot fund the founding requirement', () => {
    const s = game(13);
    s.stageReached[5] = 1;
    s.flags.permitBusiness = true;
    s.accounts[0].balance += FOUNDING_CAPITAL + 10000;
    s.stats.gamblingNet = 60000;
    expect(canFound(s).ok).toBe(false);
  });

  it('acquiring a second company reaches stage 7', () => {
    const s = founder();
    const small = s.companies.find((c) => c.size === 'small')!;
    s.accounts[0].balance += acquisitionPrice(s, small.id);
    expect(acquire(s, small.id).ok).toBe(true);
    expect(s.businesses).toHaveLength(2);
    expect(s.stageReached[7]).toBeDefined();
  });
});

describe('work software and tools', () => {
  it('installed software raises the task score for its field only', () => {
    const s = game();
    expect(softwareBonus(s, 'finance')).toBe(0);
    s.computer.installed.push('spreadsheet', 'ledgerpro', 'canvas');
    expect(softwareBonus(s, 'finance')).toBeCloseTo(0.11, 5);
    expect(softwareBonus(s, 'creative')).toBeCloseTo(0.08, 5);
    expect(softwareBonus(s, 'tech')).toBe(0);
  });

  it('tool project sessions need the tool installed', () => {
    const s = game();
    expect(workOnProject(s, 'forge').ok).toBe(false);
  });
});

describe('Gridcalc formulas', () => {
  it('evaluates references, ranges, functions and errors', () => {
    const r = evaluateSheet({ A1: '10', A2: '$1,250.50', A3: '=A1*2', A4: '=SUM(A1:A3)', B1: '=AVERAGE(A1:A3)', B2: '=IF(A4>1000,"big","small")', B3: '=B4+1', B4: '=B3', C1: '=1/0', C2: '=ROUND(10/3, 2)', C3: '=FOO(1)', C4: 'rent', C5: '=C4+1', D3: '=50%*A1', D4: '=MAX(A1:A3)-MIN(A1:A3)' });
    expect(r.A4.v).toBeCloseTo(1280.5);
    expect(display(r.B1)).toBe('426.83');
    expect(r.B2.v).toBe('big');
    expect(r.B3.err).toBe('#CYCLE');
    expect(r.C1.err).toBe('#DIV/0');
    expect(r.C2.v).toBe(3.33);
    expect(r.C3.err).toBe('#NAME');
    expect(r.C5.err).toBe('#VALUE');
    expect(r.D3.v).toBe(5);
    expect(r.D4.v).toBeCloseTo(1240.5);
  });
});

describe('Forge lint', () => {
  it('finds unbalanced brackets but ignores strings and comments', () => {
    expect(lint('function a() {\n  return "(";\n}\n// )')).toEqual([]);
    expect(lint('if (x {\n}').length).toBeGreaterThan(0);
    expect(lint('const a = [1, 2;').some((i) => i.includes('never closed'))).toBe(true);
  });
});

describe('save shape', () => {
  it('new games carry the Phase 7 fields', () => {
    const s: GameState = game();
    expect(s.forum).toEqual({ posts: [], threads: [], solved: {} });
    expect(s.family).toEqual([]);
  });
});
