import { describe, it, expect } from 'vitest';
import { newGame } from '../src/engine/state';
import { advanceDay } from '../src/engine/time';
import { workShift } from '../src/engine/work';
import { headhunterCall } from '../src/engine/story';
import { foundCompany, weeklyBusiness } from '../src/engine/business';
import { cashTotal } from '../src/engine/bank';
import { earnedNetWorth } from '../src/engine/progression';
import { Rng, hashSeed } from '../src/engine/rng';
import { JOB_TITLES } from '../src/config/careers';
import { HEALTH, FOUNDING_CAPITAL } from '../src/config/economy';
import { PROFILES } from '../bot/profiles';
import { playDay, firstSession } from '../bot/player';

const game = (seed = 3, strength: 'people' | 'caregiver' = 'people') =>
  newGame({ name: 'Test Person', age: 22, education: 'college', strength, seed, skipTutorial: true });

const giveJob = (s: ReturnType<typeof game>, stage = 1) => {
  const t = JOB_TITLES.find((x) => x.stage === stage && !x.legacy)!;
  const l = s.listings[0];
  l.titleId = t.id;
  s.job = { listingId: l.id, titleId: t.id, companyId: l.companyId, pay: 100, startDay: 1, performance: 0.6, shiftsThisWeek: 0, scoresThisWeek: [], earnedThisWeek: 0, reviews: [], stageStartDay: 1, warnings: 0, boss: 'A Boss' };
};

describe('health', () => {
  it('shifts wear health down and days off restore it', () => {
    const s = game();
    giveJob(s);
    const h0 = s.character.health;
    expect(workShift(s, 0.7, false).ok).toBe(true);
    expect(s.character.health).toBeCloseTo(h0 - HEALTH.shift, 5);
    advanceDay(s); // the day after a shift: no recovery
    const h1 = s.character.health;
    advanceDay(s); // a full day without a shift: recovery
    expect(s.character.health).toBeGreaterThan(h1);
  });

  it('caregivers lose less health per shift', () => {
    const a = game(4, 'people');
    const b = game(4, 'caregiver');
    giveJob(a);
    giveJob(b);
    const ha = a.character.health;
    const hb = b.character.health;
    workShift(a, 0.7, false);
    workShift(b, 0.7, false);
    expect(hb - b.character.health).toBeLessThan(ha - a.character.health);
  });

  it('five shifts and two rest days a week keep health steady', () => {
    const s = game(5);
    giveJob(s);
    const start = s.character.health;
    for (let d = 0; d < 70; d++) {
      if (d % 7 < 5) workShift(s, 0.7, false);
      advanceDay(s);
    }
    expect(s.character.health).toBeGreaterThan(start - 8);
  });
});

describe('headhunters', () => {
  it('never crash, whatever the job', () => {
    for (const t of JOB_TITLES.filter((x) => x.stage >= 5)) {
      const s = game(9);
      giveJob(s, t.stage);
      s.job!.titleId = t.id;
      s.stageReached[5] = 1;
      for (let i = 0; i < 80; i++) expect(() => headhunterCall(s)).not.toThrow();
    }
  });
});

describe('company valuation', () => {
  it('a new company is worth about its cash until it has traded for a while', () => {
    const s = game(11);
    s.stageReached[5] = 1;
    s.stageDays[5] = 999;
    s.flags.permitBusiness = true;
    s.accounts[0].balance += FOUNDING_CAPITAL + 60000;
    const before = earnedNetWorth(s);
    expect(foundCompany(s, 'Fresh Start', 'finance', 40000).ok).toBe(true);
    weeklyBusiness(s);
    const b = s.businesses[0];
    expect(b.valuation).toBeLessThan(b.cash + 60000);
    expect(earnedNetWorth(s)).toBeLessThan(before + 60000);
  });
});

describe('balance bot smoke', () => {
  it('each profile plays 250 days without errors or debt spirals', () => {
    for (const p of PROFILES) {
      const s = newGame({ name: 'Sam Porter', age: 22, education: p.education, strength: p.strength, seed: 77 });
      const c = { p, path: 'finance' as const, r: new Rng(hashSeed(77, p.id)), negDays: 0 };
      firstSession(s, c);
      expect(s.job).not.toBeNull();
      let neg = 0;
      for (let d = 0; d < 250; d++) {
        playDay(s, c);
        neg = cashTotal(s) < 0 ? neg + 1 : 0;
        expect(neg).toBeLessThan(60);
      }
      expect(s.stageReached[2]).toBeDefined();
    }
  });
});
