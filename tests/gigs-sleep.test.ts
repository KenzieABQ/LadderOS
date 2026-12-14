import { describe, expect, it } from 'vitest';
import { newGame } from '../src/engine/state';
import type { GameState } from '../src/engine/types';
import { gigOffers, startGig, finishGig, doGig, gigToday, gigRating, gigPayout, canTakeGig, gigPay } from '../src/engine/work';
import { planSleep, sleep, setAlarm, tick, advanceDay } from '../src/engine/time';
import { cashTotal } from '../src/engine/bank';
import { GIG_LIMITS, SLEEP, TIME } from '../src/config/economy';
import { fmtTime } from '../src/engine/calendar';

const fresh = (seed = 77): GameState => newGame({ name: 'Gig Tester', age: 22, education: 'highschool', strength: 'people', seed, skipTutorial: true });

describe('QuickShift gigs', () => {
  it('posts the same board all day and a new one tomorrow', () => {
    const s = fresh();
    const a = gigOffers(s);
    expect(a.length).toBe(GIG_LIMITS.boardSize);
    expect(new Set(a.map((o) => o.gigId)).size).toBe(a.length);
    expect(gigOffers(s)).toEqual(a);
    advanceDay(s);
    expect(gigOffers(s).map((o) => o.id)).not.toEqual(a.map((o) => o.id));
  });

  it(`allows ${GIG_LIMITS.perDay} gigs a day, each offer once`, () => {
    const s = fresh();
    const offers = gigOffers(s);
    expect(doGig(s, offers[0].id, 0.7).ok).toBe(true);
    expect(doGig(s, offers[0].id, 0.7).ok).toBe(false);
    expect(doGig(s, offers[1].id, 0.7).ok).toBe(true);
    const third = canTakeGig(s, offers[2].id);
    expect(third.ok).toBe(false);
    expect(third.message).toMatch(/gigs a day/);
    advanceDay(s);
    expect(gigToday(s).done).toBe(0);
    expect(doGig(s, gigOffers(s)[0].id, 0.7).ok).toBe(true);
  });

  it('pays by score: a poor job earns little, great work earns a tip', () => {
    expect(gigPayout(100, 0).total).toBe(30);
    expect(gigPayout(100, 0.5).total).toBe(70);
    expect(gigPayout(100, 1).total).toBe(130);
    expect(gigPayout(100, 1).tip).toBe(20);
    const a = fresh(5), b = fresh(5);
    const o = gigOffers(a)[0];
    const ca = cashTotal(a), cb = cashTotal(b);
    doGig(a, o.id, 0.2);
    doGig(b, o.id, 0.95);
    expect(cashTotal(b) - cb).toBeGreaterThan((cashTotal(a) - ca) * 2.5);
  });

  it('spends the time and energy up front, and walking away pays nothing', () => {
    const s = fresh();
    const o = gigOffers(s)[0];
    const e = s.energy, m = s.time.minute, cash = cashTotal(s);
    expect(startGig(s, o.id).ok).toBe(true);
    expect(s.energy).toBeLessThan(e);
    expect(s.time.minute).toBe(m + TIME.durations.gig);
    expect(canTakeGig(s, gigOffers(s)[1].id).message).toMatch(/Finish the gig/);
    // sleeping with the gig unfinished is a no-show
    sleep(s);
    expect(cashTotal(s)).toBeLessThanOrEqual(cash);
    expect(s.gig!.active).toBeUndefined();
    expect(s.gig!.scores.at(-1)).toBe(0);
  });

  it('keeps a star rating from recent scores', () => {
    const s = fresh();
    expect(gigRating(s)).toBeNull();
    startGig(s, gigOffers(s)[0].id);
    finishGig(s, 1);
    expect(gigRating(s)).toBe(5);
    startGig(s, gigOffers(s)[1].id);
    finishGig(s, 0);
    expect(gigRating(s)).toBe(3);
  });

  it('gigs must end by midnight', () => {
    const s = fresh();
    s.time.minute = 22 * 60;
    expect(canTakeGig(s, gigOffers(s)[0].id).message).toMatch(/midnight/);
    expect(gigPay(s, 'gig_delivery')).toBeGreaterThan(0);
  });
});

describe('sleep', () => {
  const at = (minute: number, debt = 0) => { const s = fresh(); s.time.minute = minute; s.sleep = { alarm: SLEEP.alarm, debt }; return s; };

  it('a normal night (7 to 9 hours) gives full energy', () => {
    for (const bed of [22 * 60, 23 * 60, 23 * 60 + 30]) {
      const p = planSleep(at(bed));
      expect(p.kind).toBe('ideal');
      expect(p.energy).toBe(100);
      expect(p.wake).toBe(SLEEP.alarm);
    }
  });

  it('going to bed early costs energy and the evening', () => {
    const p = planSleep(at(16 * 60));
    expect(p.hours).toBe(15);
    expect(p.kind).toBe('overslept');
    expect(p.energy).toBeLessThan(70);
    expect(planSleep(at(20 * 60)).energy).toBeLessThan(100);
  });

  it('staying up late builds sleep debt that drags on later mornings', () => {
    const p = planSleep(at(25 * 60));
    expect(p.kind).toBe('short');
    expect(p.debt).toBe(1.5);
    expect(p.energy).toBeLessThan(85);
    // many short nights add up
    const s = at(24 * 60 + 30);
    for (let i = 0; i < 6; i++) { s.time.minute = 24 * 60 + 30; sleep(s); }
    expect(s.sleep!.debt).toBeGreaterThanOrEqual(5);
    expect(s.energy).toBeLessThan(90);
    // a long night pays some of it back
    const before = s.sleep!.debt;
    s.time.minute = 21 * 60 + 30;
    sleep(s);
    expect(s.sleep!.debt).toBeLessThan(before);
  });

  it('under five hours means sleeping through the alarm, and health and mood suffer', () => {
    const s = at(25 * 60 + 30);
    setAlarm(s, 6 * 60);
    s.flags.lastShiftDay = s.time.day; // no rest-day recovery hiding the cost
    const h = s.character.health, mood = s.character.happiness;
    const p = planSleep(s);
    expect(p.kind).toBe('exhausted');
    expect(p.wake).toBeGreaterThan(p.alarm);
    sleep(s);
    expect(s.time.minute).toBe(p.wake);
    expect(s.character.health).toBeLessThan(h);
    expect(s.character.happiness).toBeLessThan(mood);
  });

  it('at 02:00 you pass out where you sit, and wake late and tired', () => {
    const s = at(TIME.dayEnd - 5);
    const day = s.time.day;
    tick(s, 10);
    expect(s.time.day).toBe(day + 1);
    expect(s.time.minute).toBeGreaterThan(SLEEP.alarm);
    expect(s.energy).toBeLessThan(70);
    expect(s.sleep!.last!.passedOut).toBe(true);
  });

  it('an earlier alarm trades sleep for time', () => {
    const s = at(23 * 60);
    expect(setAlarm(s, 5 * 60 + 30).ok).toBe(true);
    expect(setAlarm(s, 5 * 60 + 31).ok).toBe(false);
    const p = planSleep(s);
    expect(p.hours).toBe(6.5);
    expect(p.energy).toBeLessThan(100);
    sleep(s);
    expect(s.time.minute).toBe(5 * 60 + 30);
  });

  it('the clock reads past midnight correctly', () => {
    expect(fmtTime(24 * 60 + 75)).toBe('01:15');
    expect(fmtTime(25 * 60 + 30, false)).toBe('1:30 AM');
  });
});
