import { describe, it, expect } from 'vitest';
import { newGame } from '../src/engine/state';
import type { GameState } from '../src/engine/types';
import { advanceDay } from '../src/engine/time';
import { cashTotal, primary } from '../src/engine/bank';
import { buyCatalog, marketListings, buyMarket, placeBid, openDispute, haggle, PROTECT_FEE } from '../src/engine/shop';
import { moveHousing, setFoodPlan, setInsurance } from '../src/engine/living';
import { enroll, studySession, examQuestions, takeExam, examReady } from '../src/engine/courses';
import { openBroker, openCoinWallet, buyAsset, sellAsset, canOpenBroker, tradeFee } from '../src/engine/market';
import { allowanceStatus, claimAllowance, reliefStatus, applyRelief, applyPermit } from '../src/engine/civic';
import { educationCredit, fileTaxes } from '../src/engine/tax';
import { CIVIC } from '../src/config/economy';

const game = (seed = 3) => newGame({ name: 'Test Person', age: 22, education: 'highschool', strength: 'people', seed, skipTutorial: true });
const give = (s: GameState, amount: number) => { primary(s).balance += amount; };

describe('shopping', () => {
  it('Crateful orders arrive (or arrive wrong and refund) within 3 days', () => {
    const s = game();
    give(s, 1000);
    expect(buyCatalog(s, 'cl_smart').ok).toBe(true);
    expect(buyCatalog(s, 'cl_smart').ok).toBe(false); // clothing is unique
    for (let i = 0; i < 4; i++) advanceDay(s);
    const d = s.deliveries[0];
    expect(['delivered', 'wrong']).toContain(d.status);
    if (d.status === 'wrong') expect(openDispute(s, d.id).ok).toBe(true);
    else expect(s.items.some((i) => i.catalogId === 'cl_smart')).toBe(true);
  });

  it('protected Swapyard purchases cost the fee; auctions need a bid', () => {
    const s = game();
    give(s, 5000);
    const ls = marketListings(s);
    const buy = ls.find((l) => !l.auction)!;
    const before = cashTotal(s);
    expect(buyMarket(s, buy.id, buy.price, true).ok).toBe(true);
    expect(before - cashTotal(s)).toBeCloseTo(buy.price * (1 + PROTECT_FEE), 1);
    expect(s.deliveries.at(-1)!.protected).toBe(true);
    const auc = ls.find((l) => l.auction);
    if (auc) {
      expect(buyMarket(s, auc.id, auc.price, true).ok).toBe(false);
      expect(placeBid(s, auc.id, auc.price).ok).toBe(false); // must beat by 5%
      expect(placeBid(s, auc.id, Math.round(auc.price * 2)).ok).toBe(true);
      for (let i = 0; i < 4; i++) advanceDay(s);
      expect(s.flags['bid_' + auc.id]).toBeUndefined(); // settled either way
    }
  });

  it('a haggle never ends above the listed price', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = game(seed);
      for (const l of marketListings(s).filter((x) => !x.auction)) {
        for (const offer of [1, Math.round(l.price * 0.5), Math.round(l.price * 2)]) {
          const r = haggle(s, l.id, offer);
          if (r.ok) expect(Number(s.flags['deal_' + l.id])).toBeLessThanOrEqual(l.price);
        }
      }
    }
  });

  it('disputes on protected purchases are won far more often than direct transfers', () => {
    let prot = 0;
    let direct = 0;
    for (let seed = 1; seed <= 120; seed++) {
      for (const p of [true, false]) {
        const s = game(seed);
        s.deliveries.push({ id: 'd1', itemName: 'x', catalogId: 'col:Vinyl record:30', seller: 'someone', orderDay: 1, etaDay: 1, status: 'lost', price: 30, tier: 0, category: 'collectible', protected: p });
        if (openDispute(s, 'd1').ok) p ? prot++ : direct++;
      }
    }
    expect(prot).toBeGreaterThan(100);
    expect(direct).toBeLessThan(50);
  });
});

describe('living', () => {
  it('moving needs the stage and the deposit', () => {
    const s = game();
    expect(moveHousing(s, 'studio').ok).toBe(false); // stage 1
    s.stageReached[2] = 1;
    give(s, 1000);
    const r = moveHousing(s, 'studio');
    expect(r.ok).toBe(true);
    expect(s.housing.rent).toBe(175);
  });
  it('food and insurance change weekly costs', () => {
    const s = game();
    give(s, 500);
    setFoodPlan(s, 'healthy');
    setInsurance(s, 'health', true);
    const before = cashTotal(s);
    for (let i = 0; i < 7; i++) advanceDay(s);
    const charges = s.transactions.filter((t) => /Fresh & healthy|Health cover/.test(t.desc));
    expect(charges.length).toBe(2);
    expect(cashTotal(s)).toBeLessThan(before);
  });
});

describe('courses', () => {
  it('one session per day, exam opens after the minimum length', () => {
    const s = game();
    give(s, 500);
    expect(enroll(s, 'ax_food').ok).toBe(true);
    expect(studySession(s, 'ax_food', 1).ok).toBe(true);
    expect(studySession(s, 'ax_food', 1).ok).toBe(false);
    advanceDay(s);
    expect(studySession(s, 'ax_food', 1).ok).toBe(true);
    expect(examReady(s, 'ax_food').ok).toBe(false); // opens on start day + 2
    advanceDay(s);
    expect(examReady(s, 'ax_food').ok).toBe(true);
    const qs = examQuestions(s, 'ax_food');
    expect(qs.length).toBe(8);
    expect(new Set(qs.map((q) => q.q)).size).toBe(8);
    expect(qs.every((q) => q.correct >= 0 && q.correct < q.options.length)).toBe(true);
    expect(takeExam(s, 'ax_food', 0.75).ok).toBe(true);
    expect(s.certificates).toContain('cert_food');
  });
  it('a failed exam sends you back two sessions and gives a new paper', () => {
    const s = game();
    give(s, 500);
    enroll(s, 'ax_food');
    studySession(s, 'ax_food', 1);
    advanceDay(s);
    studySession(s, 'ax_food', 1);
    advanceDay(s);
    const first = examQuestions(s, 'ax_food').map((q) => q.q).join('|');
    expect(takeExam(s, 'ax_food', 0.3).ok).toBe(false);
    expect(s.enrollments[0].sessionsDone).toBe(0);
    expect(examQuestions(s, 'ax_food').map((q) => q.q).join('|')).not.toBe(first);
  });
  it('course fees earn an education tax credit capped at $1,000', () => {
    const s = game();
    give(s, 500);
    enroll(s, 'ax_food');
    expect(educationCredit(s, 1)).toBeCloseTo(8, 2);
  });
});

describe('investing', () => {
  it('Tickerly needs stage 2; CoinCove does not', () => {
    const s = game();
    expect(canOpenBroker(s).ok).toBe(false);
    expect(openCoinWallet(s).ok).toBe(true);
    s.stageReached[2] = 1;
    expect(openBroker(s).ok).toBe(true);
  });
  it('buy and sell round trip pays fees and records the gain', () => {
    const s = game();
    s.stageReached[2] = 1;
    openBroker(s);
    give(s, 1000);
    const before = cashTotal(s);
    expect(buyAsset(s, 'HALX', 500).ok).toBe(true);
    expect(sellAsset(s, 'HALX', 1).ok).toBe(true);
    expect(cashTotal(s)).toBeLessThan(before); // two fees, same price
    expect(s.holdings.length).toBe(0);
    s.flags.brokerInvite = true;
    expect(tradeFee(s, 'stock', 500)).toBe(0);
    expect(tradeFee(s, 'coin', 500)).toBeGreaterThan(0);
  });
});

describe('safety nets', () => {
  it('allowance needs no job and recent applications, once a week', () => {
    const s = game();
    expect(allowanceStatus(s).eligible).toBe(false);
    for (let i = 0; i < 2; i++) s.applications.push({ id: 'a' + i, listingId: 'x', day: s.time.day, resumeId: 'r', coverLetter: false, tailoring: 0.5, status: 'pending', replyDay: 99 });
    expect(claimAllowance(s).ok).toBe(true);
    expect(claimAllowance(s).ok).toBe(false);
  });
  it('debt relief clears overdraft and cards into a 0% plan', () => {
    const s = game();
    primary(s).balance = -900;
    const r = reliefStatus(s);
    expect(r.eligible).toBe(true);
    const score = s.creditScore;
    expect(applyRelief(s).ok).toBe(true);
    expect(cashTotal(s)).toBeGreaterThanOrEqual(0);
    const plan = s.loans.find((l) => l.bank === 'gov' && l.kind === 'personal')!;
    expect(plan.apr).toBe(0);
    expect(plan.balance).toBeCloseTo(900, 0);
    expect(s.creditScore).toBe(score - CIVIC.reliefCreditHit);
    expect(reliefStatus(s).eligible).toBe(false);
  });
  it('the permit needs stage 5', () => {
    const s = game();
    give(s, 1000);
    expect(applyPermit(s).ok).toBe(false);
    s.stageReached[5] = 1;
    expect(applyPermit(s).ok).toBe(true);
  });
  it('filing taxes with a fake deduction is capped at the real credit', () => {
    const s = game();
    s.flags.taxDue = JSON.stringify({ year: 1, income: 10000, due: 0, withheld: 100, balance: -100, gains: 0, deadline: 99 });
    const before = cashTotal(s);
    fileTaxes(s, 5000);
    expect(cashTotal(s) - before).toBeCloseTo(100, 2);
  });
});
