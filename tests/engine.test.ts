import { describe, it, expect } from 'vitest';
import { Rng, hashSeed } from '../src/engine/rng';
import { xpForLevel } from '../src/config/skills';
import { offerChance } from '../src/engine/jobs';
import { newGame } from '../src/engine/state';
import { advanceDay, tick } from '../src/engine/time';
import { cashTotal } from '../src/engine/bank';
import { incomeTax, withholding } from '../src/engine/tax';
import { composeMail, mailReply } from '../src/engine/mail';
import { signIn, requestReset, resetPassword, phishCapture, changePassword, reportPhish, signUp } from '../src/engine/accounts';
import { processScheduled } from '../src/engine/jobs';
import { migrate } from '../src/store/migrate';
import { dateOf, fmtDate } from '../src/engine/calendar';
import { START } from '../src/config/economy';

const fresh = (seed = 42) => newGame({ name: 'Test Person', age: 22, education: 'highschool', strength: 'people', seed, skipTutorial: true });

describe('rng', () => {
  it('is deterministic for a seed', () => {
    const a = new Rng(hashSeed(7, 'x'));
    const b = new Rng(hashSeed(7, 'x'));
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
  });
  it('different seeds diverge', () => {
    expect(new Rng(1).next()).not.toBe(new Rng(2).next());
  });
  it('int is inclusive and in range', () => {
    const r = new Rng(3);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const v = r.int(1, 6);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(6);
      seen.add(v);
    }
    expect(seen.size).toBe(6);
  });
});

describe('formulas', () => {
  it('skill XP follows floor(100 * L^1.8)', () => {
    for (const L of [1, 2, 5, 10, 50, 99]) expect(xpForLevel(L)).toBe(Math.floor(100 * L ** 1.8));
  });
  it('offer chance is clamped to 5%..90%', () => {
    expect(offerChance(0, 0, 0, 0, 0, 1)).toBe(0.05);
    expect(offerChance(1, 1, 1, 1, 1, 0)).toBe(0.9);
    expect(offerChance(0.2, 0.5, 0.4, 0.5, 0.2, 0.1)).toBeCloseTo(0.2 + 0.175 + 0.1 + 0.05 + 0.02 - 0.1, 6);
  });
  it('income tax is progressive and never negative', () => {
    let prev = 0;
    for (let x = 0; x <= 500000; x += 5000) {
      const t = incomeTax(x);
      expect(t).toBeGreaterThanOrEqual(prev);
      expect(t).toBeLessThan(x + 1);
      prev = t;
    }
    expect(incomeTax(200000) / 200000).toBeGreaterThan(incomeTax(30000) / Math.max(1, 30000));
    expect(withholding(0).income).toBe(0);
  });
  it('calendar starts on Monday 1 March, year 1', () => {
    const d = dateOf(1);
    expect(d.weekday).toBe(0);
    expect(fmtDate(1)).toMatch(/Mar/);
  });
});

describe('new game', () => {
  it('starts with the documented money, rent and mail', () => {
    const s = fresh();
    expect(cashTotal(s)).toBe(START.money);
    expect(s.housing.rent).toBe(START.rent);
    expect(s.time.day).toBe(1);
    expect(s.energy).toBe(100);
    expect(s.mail.some((m) => m.folder === 'inbox')).toBe(true);
    expect(s.listings.length).toBeGreaterThan(20);
    expect(s.news.length).toBeGreaterThan(0);
  });
  it('is reproducible from its seed', () => {
    const a = fresh(99);
    const b = fresh(99);
    expect(a.companies.map((c) => c.name)).toEqual(b.companies.map((c) => c.name));
    expect(a.listings.map((l) => l.titleId)).toEqual(b.listings.map((l) => l.titleId));
  });
  it('survives a save round trip', () => {
    const s = fresh();
    const back = migrate(JSON.parse(JSON.stringify(s)));
    expect(back.time).toEqual(s.time);
    expect(cashTotal(back)).toBe(cashTotal(s));
    expect(back.mail.length).toBe(s.mail.length);
  });
});

describe('time', () => {
  it('sleep refills energy and advances the day', () => {
    const s = fresh();
    s.energy = 12;
    advanceDay(s);
    expect(s.time.day).toBe(2);
    expect(s.energy).toBe(100);
  });
  it('rent is charged once at the end of each week', () => {
    const s = fresh();
    const rentTx = () => s.transactions.filter((t) => /rent/i.test(t.desc) && t.amount < 0).length;
    for (let i = 0; i < 6; i++) advanceDay(s);
    expect(rentTx()).toBe(0);
    advanceDay(s);
    expect(s.time.day).toBe(8);
    expect(rentTx()).toBe(1);
    for (let i = 0; i < 7; i++) advanceDay(s);
    expect(rentTx()).toBe(2);
  });
  it('staying up is allowed until 02:00, then you pass out', () => {
    const s = fresh();
    s.time.minute = 23 * 60 + 59;
    tick(s, 2);
    expect(s.time.day).toBe(1);
    tick(s, 2 * 60);
    expect(s.time.day).toBe(2);
  });
  it('a long idle run never throws and keeps numbers finite', () => {
    const s = fresh(5);
    for (let i = 0; i < 400; i++) advanceDay(s);
    expect(Number.isFinite(cashTotal(s))).toBe(true);
    expect(s.time.day).toBe(401);
  });
});

describe('mail', () => {
  it('unknown addresses bounce', () => {
    const s = fresh();
    const n = s.mail.length;
    expect(composeMail(s, 'nobody@nowhere.example', 'Hi', 'Hello').ok).toBe(true);
    s.time.minute += 10;
    processScheduled(s);
    const last = s.mail[s.mail.length - 1];
    expect(s.mail.length).toBe(n + 2);
    expect(last.subject).toMatch(/Undeliverable/);
  });
  it('rejects invalid addresses', () => {
    expect(composeMail(fresh(), 'not-an-address', 'x', 'y').ok).toBe(false);
  });
  it('reporting a scam marks it as spam', () => {
    const s = fresh();
    const m = s.mail[0];
    mailReply(s, m.id, 'report_phish');
    expect(s.mail.find((x) => x.id === m.id)!.folder).toBe('spam');
    expect(s.stats.scamsAvoided).toBe(0); // not a scam: no credit
    const scam = s.mail[1];
    scam.scam = true;
    mailReply(s, scam.id, 'report_phish');
    expect(s.stats.scamsAvoided).toBe(1);
    expect(s.flags.spamStrict).toBe(true);
  });
});

describe('website accounts', () => {
  it('locks after three wrong passwords and unlocks with a mailed code', () => {
    const s = fresh();
    const acc = s.siteAccounts['harborline.bank'];
    for (let i = 0; i < 3; i++) expect(signIn(s, 'harborline.bank', acc.username, 'wrong').ok).toBe(false);
    expect(signIn(s, 'harborline.bank', acc.username, acc.password).ok).toBe(false);
    requestReset(s, 'harborline.bank', 'Harborline');
    const code = s.mail[s.mail.length - 1].subject.match(/\d{6}/)![0];
    expect(resetPassword(s, 'harborline.bank', '000000', 'newpass123').ok).toBe(code === '000000');
    expect(resetPassword(s, 'harborline.bank', code, 'newpass123').ok).toBe(true);
    expect(signIn(s, 'harborline.bank', acc.username, 'newpass123').ok).toBe(true);
  });
  it('rejects weak passwords and taken names', () => {
    const s = fresh();
    expect(signUp(s, 'fernleaf.money', 'admin', 'abcdefg1').ok).toBe(false);
    expect(signUp(s, 'fernleaf.money', 'player.one', 'short').ok).toBe(false);
    expect(signUp(s, 'fernleaf.money', 'player.one', 'longenough9').ok).toBe(true);
  });
  it('phishing steals money; changing password and reporting recovers half', () => {
    const s = fresh();
    const acc = s.siteAccounts['harborline.bank'];
    const before = cashTotal(s);
    phishCapture(s, 'harborline.bank', acc.username, 'not the password');
    expect(cashTotal(s)).toBe(before);
    phishCapture(s, 'harborline.bank', acc.username, acc.password);
    const stolen = before - cashTotal(s);
    expect(stolen).toBeGreaterThan(0);
    expect(reportPhish(s, 'harborline.bank').ok).toBe(false);
    changePassword(s, 'harborline.bank', acc.password, 'safer12345');
    expect(reportPhish(s, 'harborline.bank').ok).toBe(true);
    expect(cashTotal(s)).toBeCloseTo(before - stolen / 2, 1);
  });
});
