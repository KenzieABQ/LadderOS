// Website accounts: sign-up, sign-in with lockout, password reset codes by mail, saved passwords.
import type { GameState, ActionResult } from './types';
import { ok, fail } from './types';
import { useRng, uid } from './util';
import { sendMail } from './mail';

const TAKEN = ['admin', 'alex', 'sam', 'jordan', 'taylor', 'user', 'test', 'money', 'boss'];

export function passwordProblem(pw: string): string | null {
  if (pw.length < 8) return 'Use at least 8 characters.';
  if (!/\d/.test(pw)) return 'Include at least one number.';
  if (/^(password|12345678|qwerty)/i.test(pw)) return 'That password is too common.';
  return null;
}

export function signUp(s: GameState, domain: string, username: string, password: string): ActionResult {
  const u = username.trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,20}$/.test(u)) return fail('Usernames are 3-20 letters, numbers, dots or dashes.');
  if (s.siteAccounts[domain]) return fail('You already have an account here. Sign in instead.');
  if (TAKEN.includes(u)) return fail(`"${u}" is taken. Try adding a number.`);
  const p = passwordProblem(password);
  if (p) return fail(p);
  s.siteAccounts[domain] = { username: u, password, created: s.time.day };
  return ok('Account created.');
}

export function signIn(s: GameState, domain: string, username: string, password: string): ActionResult {
  const acc = s.siteAccounts[domain];
  const key = 'loginFail_' + domain;
  if (acc?.locked) return fail('This account is locked after too many attempts. Reset your password to unlock it.');
  if (!acc || acc.username !== username.trim().toLowerCase() || acc.password !== password) {
    if (acc && acc.username === username.trim().toLowerCase()) {
      const n = Number(s.flags[key] || 0) + 1;
      s.flags[key] = n;
      if (n >= 3) {
        acc.locked = true;
        return fail('Too many wrong passwords. The account is now locked: use “Forgot password?”.');
      }
      return fail(`Wrong password. ${3 - n} attempt${3 - n === 1 ? '' : 's'} left before the account locks.`);
    }
    return fail('We could not find that username and password.');
  }
  delete s.flags[key];
  return ok('Signed in.');
}

/** Sends a 6-digit code to the player's mail. */
export function requestReset(s: GameState, domain: string, brand: string): ActionResult {
  const acc = s.siteAccounts[domain];
  if (!acc) return fail('No account uses your email address here.');
  const code = String(useRng(s, (r) => r.int(100000, 999999)));
  acc.resetCode = code;
  sendMail(s, {
    from: `no-reply@${domain}`,
    fromName: brand,
    subject: `${brand} verification code: ${code}`,
    body: `Your verification code is ${code}.\n\nEnter it on the password reset page. If you did not ask for this, ignore this mail.\n\nWe will never call you to ask for this code.`,
    category: 'system',
    folder: 'inbox',
  });
  return ok('We sent a 6-digit code to your inbox.');
}

export function resetPassword(s: GameState, domain: string, code: string, newPassword: string): ActionResult {
  const acc = s.siteAccounts[domain];
  if (!acc || !acc.resetCode) return fail('Request a new code first.');
  if (code.trim() !== acc.resetCode) return fail('That code is not right. Check your Mail.');
  const p = passwordProblem(newPassword);
  if (p) return fail(p);
  acc.password = newPassword;
  acc.locked = false;
  delete acc.resetCode;
  delete s.flags['loginFail_' + domain];
  if (s.browser.savedPasswords[domain]) s.browser.savedPasswords[domain].password = newPassword;
  return ok('Password changed. You can sign in now.');
}

export function savePassword(s: GameState, domain: string, username: string, password: string) {
  s.browser.savedPasswords[domain] = { username: username.trim().toLowerCase(), password };
}

export function changePassword(s: GameState, domain: string, current: string, next: string): ActionResult {
  const acc = s.siteAccounts[domain];
  if (!acc) return fail('No account.');
  if (acc.password !== current) return fail('Your current password is not right.');
  const p = passwordProblem(next);
  if (p) return fail(p);
  acc.password = next;
  if (s.browser.savedPasswords[domain]) s.browser.savedPasswords[domain].password = next;
  if (s.flags.phishedDomain === domain) s.flags.phishSecured = true;
  return ok('Password changed.');
}

/**
 * Phishing pages: typing the real bank login into a fake site lets the scammers drain part of the account.
 * The bank mails a warning. Changing the password and reporting it recovers half.
 */
export function phishCapture(s: GameState, realDomain: string, username: string, password: string): ActionResult {
  const acc = s.siteAccounts[realDomain];
  s.flags.sawPhish = true;
  if (!acc || acc.username !== username.trim().toLowerCase() || acc.password !== password) return ok('verified');
  const bank = realDomain.startsWith('harborline') ? 'harborline' : realDomain.startsWith('fernleaf') ? 'fernleaf' : 'granite';
  const a = s.accounts.filter((x) => x.bank === bank).sort((x, y) => y.balance - x.balance)[0];
  if (!a || a.balance <= 5) return ok('verified');
  const stolen = Math.min(900, Math.round(a.balance * 0.45 * 100) / 100);
  a.balance = Math.round((a.balance - stolen) * 100) / 100;
  s.transactions.push({ id: uid(s, 'tx'), accountId: a.id, day: s.time.day, amount: -stolen, desc: 'Online transfer to ACCT ••7731', category: 'transfer', balance: a.balance });
  s.stats.scamsLost++;
  s.flags.phishedDomain = realDomain;
  s.flags.phishAmount = stolen;
  s.flags.phishSecured = false;
  const brand = realDomain.split('.')[0];
  sendMail(s, {
    from: `alerts@${realDomain}`,
    fromName: brand[0].toUpperCase() + brand.slice(1) + ' Security',
    subject: 'We noticed an unusual transfer',
    body: `A transfer of $${stolen.toFixed(2)} to an unknown account left your account a few minutes ago, after a sign-in from a new device.\n\nIf this wasn't you:\n1. Sign in at ${realDomain} and change your password.\n2. Open Help and report the fraud.\n\nWe never ask you to "verify" your account through a link in an email. Always type our address yourself.`,
    category: 'bank',
    folder: 'inbox',
    actions: [{ id: 'open', label: `Open ${realDomain}`, kind: 'open_url', payload: realDomain + '/help', tone: 'primary' }],
  });
  return ok('captured', { stolen });
}

/** Report phishing to the real bank: refunds half if the password was changed first. */
export function reportPhish(s: GameState, realDomain: string): ActionResult {
  if (s.flags.phishedDomain !== realDomain) return fail('There is no open fraud case on this account.');
  if (!s.flags.phishSecured) return fail('Change your password first (Security page), then report again.');
  const amt = Math.round(Number(s.flags.phishAmount || 0) * 50) / 100;
  const bank = realDomain.startsWith('harborline') ? 'harborline' : realDomain.startsWith('fernleaf') ? 'fernleaf' : 'granite';
  const a = s.accounts.find((x) => x.bank === bank) ?? s.accounts[0];
  a.balance = Math.round((a.balance + amt) * 100) / 100;
  s.transactions.push({ id: uid(s, 'tx'), accountId: a.id, day: s.time.day, amount: amt, desc: 'Fraud case: partial recovery', category: 'other', balance: a.balance });
  s.flags.phishedDomain = '';
  s.flags.phishAmount = 0;
  s.flags.phishSecured = false;
  return ok(`Case closed. We recovered $${amt.toFixed(2)} (half of the stolen amount).`);
}
