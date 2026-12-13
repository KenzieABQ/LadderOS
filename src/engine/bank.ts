import { BANKS, CREDIT, DIFFICULTY } from '../config/economy';
import type { BankAccount, BankId, GameState, Loan, TxCategory, ActionResult } from './types';
import { ok, fail } from './types';
import { clamp, round2, uid, useRng, notify, log } from './util';

export function account(s: GameState, id: string): BankAccount | undefined {
  return s.accounts.find((a) => a.id === id);
}

export function primary(s: GameState): BankAccount {
  return account(s, s.primaryAccount) ?? s.accounts[0];
}

/** Total of all bank balances (can be negative when overdrawn). */
export function cashTotal(s: GameState): number {
  return round2(s.accounts.reduce((t, a) => t + a.balance, 0));
}

/** Money the player can spend right now without going overdrawn. */
export function spendable(s: GameState): number {
  return Math.max(0, primary(s).balance);
}

function record(s: GameState, a: BankAccount, amount: number, desc: string, category: TxCategory) {
  a.balance = round2(a.balance + amount);
  s.transactions.push({ id: uid(s, 'tx'), accountId: a.id, day: s.time.day, amount: round2(amount), desc, category, balance: a.balance });
  if (s.transactions.length > 1500) s.transactions.splice(0, s.transactions.length - 1500);
}

export function deposit(s: GameState, amount: number, desc: string, category: TxCategory = 'income', accountId?: string) {
  const a = (accountId && account(s, accountId)) || primary(s);
  record(s, a, Math.abs(amount), desc, category);
}

/** Purchases: fail if the account cannot cover it. */
export function spend(s: GameState, amount: number, desc: string, category: TxCategory, accountId?: string): boolean {
  const a = (accountId && account(s, accountId)) || primary(s);
  if (a.balance + 1e-9 < amount) return false;
  record(s, a, -Math.abs(amount), desc, category);
  return true;
}

/** Bills: always taken, may overdraw (with the bank's fee). */
export function charge(s: GameState, amount: number, desc: string, category: TxCategory) {
  if (amount <= 0) return;
  let a = primary(s);
  if (a.balance < amount) {
    // try to pull from savings at the same bank first
    const sav = s.accounts.find((x) => x.type === 'savings' && x.bank === a.bank && x.balance > 0);
    if (sav) {
      const need = Math.min(sav.balance, amount - Math.max(0, a.balance));
      record(s, sav, -need, 'Automatic transfer to cover ' + desc, 'transfer');
      record(s, a, need, 'Automatic transfer from savings', 'transfer');
    }
  }
  const wasPositive = a.balance >= 0;
  record(s, a, -Math.abs(amount), desc, category);
  if (a.balance < 0 && wasPositive) {
    const fee = BANKS[a.bank].overdraftFee;
    if (fee > 0) record(s, a, -fee, 'Overdraft fee', 'fees');
    s.creditScore = clamp(s.creditScore - 6, CREDIT.min, CREDIT.max);
    notify(s, 'Account overdrawn', `${BANKS[a.bank].name}: your balance went below zero paying ${desc}.`, 'bad', 'browser', BANKS[a.bank].domain);
  }
}

export function openAccount(s: GameState, bank: BankId, type: 'checking' | 'savings'): ActionResult {
  if (bank === 'granite' && !s.job && !s.businesses.length) return fail('Granite Peak membership requires current employment.');
  if (s.accounts.some((a) => a.bank === bank && a.type === type)) return fail('You already have that account.');
  const id = uid(s, 'acc');
  const number = useRng(s, (r) => `${r.int(1000, 9999)} ${r.int(1000, 9999)}`);
  s.accounts.push({ id, bank, type, name: `${BANKS[bank].name.split(' ')[0]} ${type === 'checking' ? 'Everyday' : 'Saver'}`, balance: 0, opened: s.time.day, number });
  log(s, `Opened a ${type} account at ${BANKS[bank].name}.`, 'money');
  return ok(`${type === 'checking' ? 'Checking' : 'Savings'} account opened at ${BANKS[bank].name}.`, { id });
}

export function closeAccount(s: GameState, id: string): ActionResult {
  const a = account(s, id);
  if (!a) return fail('No such account.');
  if (s.accounts.length === 1) return fail('You need at least one account.');
  if (Math.abs(a.balance) > 0.005) return fail('Move the balance out first.');
  s.accounts = s.accounts.filter((x) => x.id !== id);
  if (s.primaryAccount === id) s.primaryAccount = s.accounts.find((x) => x.type === 'checking')?.id ?? s.accounts[0].id;
  return ok('Account closed.');
}

export function setPrimary(s: GameState, id: string): ActionResult {
  const a = account(s, id);
  if (!a || a.type !== 'checking') return fail('Pay and bills can only go through a checking account.');
  s.primaryAccount = id;
  return ok(`Salary and bills now use ${a.name}.`);
}

export function transfer(s: GameState, fromId: string, toId: string, amount: number): ActionResult {
  const from = account(s, fromId);
  const to = account(s, toId);
  amount = round2(amount);
  if (!from || !to || from.id === to.id) return fail('Choose two different accounts.');
  if (!(amount > 0)) return fail('Enter an amount above zero.');
  const fee = from.bank === to.bank ? 0 : BANKS[from.bank].transferFee;
  if (from.balance < amount + fee) return fail('Not enough money in that account.');
  record(s, from, -amount, `Transfer to ${to.name} ••${to.number.slice(-4)}`, 'transfer');
  if (fee) record(s, from, -fee, 'Transfer fee', 'fees');
  record(s, to, amount, `Transfer from ${from.name} ••${from.number.slice(-4)}`, 'transfer');
  return ok(`Moved $${amount.toFixed(2)}${fee ? ` (fee $${fee.toFixed(2)})` : ''}.`);
}

// ---------------------------------------------------------------- loans & cards
export function weeklyIncome(s: GameState): number {
  if (!s.job) return s.businesses.reduce((t, b) => t + Math.max(0, b.profitHistory.at(-1) ?? 0), 0);
  return s.job.pay * 5;
}

export function loanOffer(s: GameState, bank: BankId, kind: Loan['kind'] = 'personal') {
  const b = BANKS[bank];
  const risk = clamp((760 - s.creditScore) / 400, 0, 0.6) * 0.25;
  const apr = round2(b.loanAprBase + risk + (kind === 'mortgage' ? -0.05 : kind === 'business' ? 0.01 : 0));
  const income = weeklyIncome(s);
  const max = kind === 'mortgage' ? income * 52 * 4.5 : kind === 'business' ? income * 52 * 1.5 + 20000 : Math.max(0, income * 12);
  return { apr: Math.max(0.03, apr), max: Math.floor(max / 100) * 100, eligible: s.creditScore >= b.minCredit && income > 0 };
}

export function takeLoan(s: GameState, bank: BankId, amount: number, weeks: number, kind: Loan['kind'] = 'personal'): ActionResult {
  const offer = loanOffer(s, bank, kind);
  if (!offer.eligible) return fail(s.creditScore < BANKS[bank].minCredit ? `Declined: ${BANKS[bank].name} needs a credit score of ${BANKS[bank].minCredit}.` : 'Declined: you need a regular income.');
  if (amount > offer.max) return fail(`Declined: the most we can offer is $${offer.max.toLocaleString()}.`);
  if (amount < 100) return fail('Minimum loan is $100.');
  const r = offer.apr / 52;
  const pay = round2((amount * r) / (1 - Math.pow(1 + r, -weeks)));
  const loan: Loan = { id: uid(s, 'ln'), bank, kind, principal: amount, balance: amount, apr: offer.apr, weeklyPayment: pay, startDay: s.time.day, missed: 0 };
  s.loans.push(loan);
  if (kind !== 'mortgage') deposit(s, amount, `${BANKS[bank].name} ${kind} loan`, 'loan');
  s.creditScore = clamp(s.creditScore - 8, CREDIT.min, CREDIT.max);
  log(s, `Took a $${amount} ${kind} loan at ${(offer.apr * 100).toFixed(1)}% APR.`, 'money');
  return ok(`Approved: $${amount.toLocaleString()} at ${(offer.apr * 100).toFixed(1)}% APR, $${pay.toFixed(2)} per week.`, { id: loan.id });
}

export function repayLoan(s: GameState, loanId: string, amount: number): ActionResult {
  const loan = s.loans.find((l) => l.id === loanId);
  if (!loan) return fail('No such loan.');
  amount = Math.min(round2(amount), loan.balance);
  if (!spend(s, amount, `Extra repayment ${loan.kind} loan`, 'loan')) return fail('Not enough money in your main account.');
  loan.balance = round2(loan.balance - amount);
  if (loan.balance <= 0.01) {
    s.loans = s.loans.filter((l) => l.id !== loanId);
    s.creditScore = clamp(s.creditScore + 15, CREDIT.min, CREDIT.max);
    return ok('Loan paid off. Your credit score improved.');
  }
  return ok(`Paid $${amount.toFixed(2)}. Remaining $${loan.balance.toFixed(2)}.`);
}

export function cardOffer(s: GameState, bank: BankId) {
  const b = BANKS[bank];
  const income = weeklyIncome(s);
  const limit = Math.floor((income * 4 * clamp((s.creditScore - 500) / 300, 0.2, 1.5)) / 50) * 50;
  return { eligible: s.creditScore >= b.minCredit - 20 && income > 0, limit: Math.max(200, limit), apr: b.cardApr };
}

export function openCard(s: GameState, bank: BankId): ActionResult {
  if (s.cards.some((c) => c.bank === bank)) return fail('You already have a card here.');
  const o = cardOffer(s, bank);
  if (!o.eligible) return fail('Application declined. Build income and credit first.');
  s.cards.push({ id: uid(s, 'cc'), bank, limit: o.limit, balance: 0, apr: o.apr, name: `${BANKS[bank].name.split(' ')[0]} Card` });
  return ok(`Card approved with a $${o.limit} limit.`);
}

export function payCard(s: GameState, cardId: string, amount: number): ActionResult {
  const c = s.cards.find((x) => x.id === cardId);
  if (!c) return fail('No such card.');
  amount = Math.min(round2(amount), c.balance);
  if (amount <= 0) return fail('Nothing to pay.');
  if (!spend(s, amount, `${c.name} payment`, 'loan')) return fail('Not enough money.');
  c.balance = round2(c.balance - amount);
  return ok(`Paid $${amount.toFixed(2)} off your card.`);
}

/** Pay using the card if possible, else the main account. */
export function payAny(s: GameState, amount: number, desc: string, category: TxCategory, preferCard = false): boolean {
  if (preferCard) {
    const c = s.cards.find((x) => x.limit - x.balance >= amount);
    if (c) {
      c.balance = round2(c.balance + amount);
      return true;
    }
  }
  return spend(s, amount, desc, category);
}

export function debtTotal(s: GameState): number {
  return round2(s.loans.filter((l) => l.kind !== 'mortgage').reduce((t, l) => t + l.balance, 0) + s.cards.reduce((t, c) => t + c.balance, 0) + Math.max(0, -cashTotalNegatives(s)));
}
function cashTotalNegatives(s: GameState) {
  return s.accounts.reduce((t, a) => t + Math.min(0, a.balance), 0);
}

// ---------------------------------------------------------------- weekly processing
export function weeklyBanking(s: GameState) {
  const diff = DIFFICULTY[s.difficulty];
  let onTime = true;
  // account fees and interest
  for (const a of s.accounts) {
    const b = BANKS[a.bank];
    if (a.type === 'checking' && b.monthlyFee > 0 && a.balance < b.feeWaiver) {
      record(s, a, -round2((b.monthlyFee * diff.costMult) / 4.3), 'Account maintenance fee', 'fees');
    }
    if (a.type === 'savings' && a.balance > 0) {
      let apy = b.savingsApy;
      if (a.bank === 'fernleaf' && a.balance < 100) apy = 0.005;
      const interest = round2((a.balance * apy) / 52);
      if (interest >= 0.01) record(s, a, interest, 'Savings interest', 'interest');
    }
    if (a.balance < 0) {
      const interest = round2(-a.balance * 0.004);
      record(s, a, -interest, 'Overdraft interest', 'fees');
      s.creditScore = clamp(s.creditScore - 2, CREDIT.min, CREDIT.max);
      onTime = false;
    }
  }
  // loans
  for (const loan of s.loans.slice()) {
    const interest = round2((loan.balance * loan.apr) / 52);
    const payment = Math.min(loan.weeklyPayment, round2(loan.balance + interest));
    const p = primary(s);
    if (p.balance >= payment || loan.kind === 'student' || loan.kind === 'mortgage') {
      charge(s, payment, `${loan.bank === 'gov' ? 'Government' : BANKS[loan.bank as BankId].name} ${loan.kind} loan payment`, 'loan');
      loan.balance = round2(loan.balance + interest - payment);
    } else {
      loan.balance = round2(loan.balance + interest + 15);
      loan.missed++;
      onTime = false;
      s.creditScore = clamp(s.creditScore - 18, CREDIT.min, CREDIT.max);
      notify(s, 'Missed loan payment', `You missed a $${payment.toFixed(2)} payment. A $15 late fee was added.`, 'bad');
    }
    if (loan.balance <= 0.01) {
      s.loans = s.loans.filter((l) => l !== loan);
      s.creditScore = clamp(s.creditScore + 15, CREDIT.min, CREDIT.max);
      notify(s, 'Loan paid off', `Your ${loan.kind} loan is fully repaid.`, 'good');
    }
  }
  // cards: interest + minimum payment
  for (const c of s.cards) {
    if (c.balance <= 0) continue;
    const interest = round2((c.balance * c.apr) / 52);
    c.balance = round2(c.balance + interest);
    const min = Math.min(c.balance, Math.max(10, round2(c.balance * 0.03)));
    charge(s, min, `${c.name} minimum payment`, 'loan');
    c.balance = round2(c.balance - min);
  }
  // Harborline terms, section 9.4: an active savings goal for 4 weeks earns a one-off $15 loyalty credit
  for (const goal of s.savingsGoals) {
    const a = account(s, goal.accountId);
    if (a?.bank === 'harborline' && !goal.rewarded && goal.created !== undefined && s.time.day - goal.created >= 28) {
      goal.rewarded = true;
      record(s, a, 15, 'Loyalty credit (terms 9.4)', 'interest');
      notify(s, 'Harborline loyalty credit', 'A $15 loyalty credit was added for keeping your savings goal.', 'money', 'browser', 'harborline.bank');
    }
  }
  // Granite Peak bylaw 3.2: yearly member dividend of 1% of the balance
  if (s.time.day > 1 && (s.time.day - 1) % 360 === 0) {
    for (const a of s.accounts.filter((x) => x.bank === 'granite' && x.balance > 0)) record(s, a, round2(a.balance * 0.01), 'Member dividend (bylaw 3.2)', 'interest');
  }
  // credit score drift
  const util = s.cards.reduce((t, c) => t + c.balance, 0) / Math.max(1, s.cards.reduce((t, c) => t + c.limit, 0));
  let delta = onTime ? 1.5 : 0;
  if (s.cards.length && util < 0.3) delta += 1;
  if (util > 0.7) delta -= 2;
  if (s.loans.some((l) => l.missed > 0)) delta -= 1;
  s.creditScore = clamp(Math.round(s.creditScore + delta), CREDIT.min, CREDIT.max);
}

// ---------------------------------------------------------------- savings goals
export function addSavingsGoal(s: GameState, name: string, target: number, accountId: string): ActionResult {
  if (!name.trim()) return fail('Give the goal a name.');
  if (!(target >= 10)) return fail('Set a target of at least $10.');
  if (!account(s, accountId)) return fail('Choose an account.');
  if (s.savingsGoals.length >= 6) return fail('You can have up to 6 goals.');
  s.savingsGoals.push({ id: uid(s, 'sg'), name: name.trim().slice(0, 40), target: round2(target), accountId, created: s.time.day });
  return ok('Goal created.');
}

export function removeSavingsGoal(s: GameState, id: string): ActionResult {
  s.savingsGoals = s.savingsGoals.filter((g) => g.id !== id);
  return ok('Goal removed.');
}
