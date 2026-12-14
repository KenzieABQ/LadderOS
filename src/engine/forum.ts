import type { ActionResult, ForumPost, GameState } from './types';
import { ok, fail } from './types';
import { uid, useRng, notify, log } from './util';
import { deposit } from './bank';
import { addXp } from './skills';
import { addFile } from './files';
import { ENERGY, LATE_FILING_FINE, FOUNDING_CAPITAL, HEALTH } from '../config/economy';
import { NEGOTIATION } from '../config/careers';

export const FORUM_DOMAIN = 'ladderboards.net';
export const BACKROOM_DOMAIN = 'backroom.ladderboards.net';
export const BACKROOM_PASSWORD = 'welcome';
export const FORUM_POSTS_PER_DAY = 6;

export function rot13(t: string) {
  return t.replace(/[a-z]/gi, (c) => {
    const base = c === c.toLowerCase() ? 97 : 65;
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
  });
}

/** Forum regulars. They are recurring characters across the forum's threads. */
export const REGULARS: Record<string, { title: string; color: string }> = {
  mod_bea: { title: 'Moderator', color: '#e85d75' },
  rentday_rory: { title: 'Member', color: '#3aa6ff' },
  byte_sized: { title: 'Senior member', color: '#7c5cff' },
  ledgerlass: { title: 'Senior member', color: '#2fb873' },
  nightshift_nurse: { title: 'Member', color: '#f0a33a' },
  quietcompounder: { title: 'Veteran', color: '#14b8a6' },
  halden_hustle: { title: 'Member', color: '#ef4f5f' },
  gridline_grace: { title: 'Member', color: '#8b5cf6' },
  jthorne: { title: 'Member', color: '#b91c1c' },
  old_keeper: { title: 'Back room', color: '#a3a3a3' },
};

/** Replies from regulars, matched to the words in a player's post. Every tip states a real rule of the game. */
const TIPS: { words: string[]; author: string; text: string }[] = [
  { words: ['negotiat', 'counter', 'raise', 'salary', 'offer'], author: 'ledgerlass', text: `On offers: you get one counter per offer, and even a small ask carries some risk that they withdraw (about ${Math.round(NEGOTIATION.baseLossRisk * 100)}% to start). Every extra 1% you ask for adds about ${NEGOTIATION.riskPerPct.toFixed(1)} points to that risk, and a good Negotiation skill takes a lot of it away. You can’t ask for more than ${Math.round(NEGOTIATION.maxRaise * 100)}%.` },
  { words: ['promot', 'stuck', 'review', 'rating'], author: 'byte_sized', text: 'Promotions need four things: the main and second skill levels for the next title, enough days in your current role, an average rating over your last four weekly reviews, and sometimes a certificate. The Work app lists exactly what you are missing under "Career".' },
  { words: ['tax', 'return', 'refund', 'fine'], author: 'ledgerlass', text: `When the Civic Portal mails you that your return is ready, file it within 30 days or it costs a $${LATE_FILING_FINE} fine. Employers withhold tax on every payday, so most people with one job get a small refund.` },
  { words: ['scam', 'swapyard', 'dispute', 'refund', 'fake', 'replica'], author: 'rentday_rory', text: 'Swapyard rule of thumb: if it is listed at half the usual price or less, it is almost always a scam. Real bargains sit around 55–85%. Always tick Buyer Protection at checkout: protected orders win nearly every dispute. Without it, reading Swapyard’s terms still helps your case a lot.' },
  { words: ['health', 'sick', 'burnout', 'rest', 'day off'], author: 'nightshift_nurse', text: `Every shift costs about ${HEALTH.shift} health and every day without a shift gives back ${HEALTH.restDay}. Food and housing nudge it each week too: basic groceries drag it down, fresh food lifts it. Below ${HEALTH.low} you learn 25% slower and shifts take more energy, so keep two rest days a week and skip the overtime if it is dropping.` },
  { words: ['energy', 'tired', 'exhaust', 'sleep'], author: 'nightshift_nurse', text: `How much energy you wake up with depends on how you slept: 7 to 9 hours gets you 100, early nights leave you groggy and late ones build sleep debt. A full shift is ${ENERGY.shift}, a course session ${ENERGY.course}, an interview ${ENERGY.interview}, a gig ${ENERGY.gig} and an application only ${ENERGY.apply}. Plan the day around the shift and fill the gaps with applications.` },
  { words: ['cert', 'course', 'exam', 'study', 'apex', 'learnloft'], author: 'byte_sized', text: 'Courses on LearnLoft raise skills cheaply. Certificates from Apex need the course sessions first, then an exam on its own day. Some titles require a certificate before you can be promoted, so check the next title’s requirements before you pay.' },
  { words: ['debt', 'loan', 'credit', 'overdraft', 'broke'], author: 'quietcompounder', text: 'If debt is getting away from you, the Civic Portal has a debt relief plan that rolls it into one 0% weekly payment. It dents your credit score, but the interest stops. Missed payments and overdrafts hurt your score much more.' },
  { words: ['company', 'business', 'founder', 'startup', 'found'], author: 'halden_hustle', text: `To register a company you need career stage 5, $${FOUNDING_CAPITAL.toLocaleString()} net worth that didn't come from gambling, and a business permit from the Civic Portal. Start lean: one builder and one salesperson, and watch the weeks of runway on the Company Console.` },
  { words: ['invest', 'stock', 'share', 'fund', 'coin', 'tickerly'], author: 'quietcompounder', text: 'Index funds on Tickerly are dull and that is the point. Coins on CoinCove swing hard both ways. Never invest rent money: keep a few weeks of costs in savings first.' },
  { words: ['interview'], author: 'gridline_grace', text: 'Interviews cost energy, so don’t book one after a shift. Your interview score is a quarter of the hiring decision, so arrive rested. Before applying, add the listing’s keywords and skills to your resume and write a cover letter: that tailoring counts too.' },
  { words: ['job', 'apply', 'hire', 'hired', 'application', 'rejected', 'resume'], author: 'gridline_grace', text: 'Your odds depend most on how close your skill levels are to the title’s requirements, then the interview, then a tailored resume and your reputation. Busy seasons in your field mean less competition. Keep applying: rejections are normal.' },
  { words: ['casino', 'gambl', 'slots', 'blackjack', 'roulette', 'bet'], author: 'mod_bea', text: 'Reminder from the mods: every game on those play-money sites returns less than you put in over time (the odds are on their rules pages). Winnings never count toward career stages. Set a daily limit in the site’s safer-play page, and Control Panel can hide gambling entirely.' },
  { words: ['rent', 'evict', 'landlord', 'housing', 'move'], author: 'rentday_rory', text: 'Rent and pay both land every 7 days. Keep at least one week of rent in your account the day before rent day. If you are short, a couple of QuickShift gigs pay the same day.' },
  { words: ['backroom', 'back room', 'hidden', 'secret'], author: 'old_keeper', text: 'Some doors only open from the command line. Others open for anyone who knows the word. Look for files that hide in plain sight.' },
];

const GENERIC = [
  { author: 'mod_bea', text: 'Welcome to Ladderboards! The pinned "Start here" thread in Getting started covers the first weeks. Ask anything, people here are friendly.' },
  { author: 'rentday_rory', text: 'Good question. My two cents: pay rent first, then build a small savings cushion, then spend on skills. Everything gets easier once you are not living payday to payday.' },
  { author: 'byte_sized', text: 'Same boat a while back. What helped me: one skill at a time, matched to the jobs I actually wanted. The Goals app always shows a next step if you are unsure.' },
];

export function forumUser(s: GameState) {
  return s.siteAccounts[FORUM_DOMAIN]?.username ?? null;
}

function later(s: GameState, minutes: number) {
  let day = s.time.day;
  let minute = s.time.minute + minutes;
  while (minute >= 24 * 60) { minute -= 24 * 60; day++; }
  return { day, minute };
}

export function isVisible(s: GameState, p: { day: number; minute: number }) {
  return p.day < s.time.day || (p.day === s.time.day && p.minute <= s.time.minute);
}

export function pickReply(s: GameState, text: string) {
  const t = text.toLowerCase();
  const scored = TIPS.map((x) => ({ x, n: x.words.filter((w) => t.includes(w)).length })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  if (scored.length) return scored[0].x;
  return useRng(s, (r) => r.pick(GENERIC));
}

function postsToday(s: GameState) {
  return s.forum.posts.filter((p) => p.mine && p.day === s.time.day).length;
}

function addPlayerPost(s: GameState, thread: string, text: string): ActionResult | null {
  const user = forumUser(s);
  if (!user) return fail('Sign in to Ladderboards to post.');
  text = text.trim();
  if (text.length < 3) return fail('Write a little more first.');
  if (text.length > 800) return fail('Keep posts under 800 characters.');
  if (postsToday(s) >= FORUM_POSTS_PER_DAY) return fail(`You can post ${FORUM_POSTS_PER_DAY} times a day. Come back tomorrow.`);
  s.forum.posts.push({ id: uid(s, 'fp'), thread, author: user, text, day: s.time.day, minute: s.time.minute, mine: true });
  const tip = pickReply(s, text);
  const delay = useRng(s, (r) => r.int(20, 90));
  const at = later(s, delay);
  const reply: ForumPost = { id: uid(s, 'fp'), thread, author: tip.author, text: `@${user} ${tip.text}`, day: at.day, minute: at.minute };
  s.forum.posts.push(reply);
  if (s.forum.posts.length > 400) s.forum.posts.splice(0, s.forum.posts.length - 400);
  return null;
}

export function forumReply(s: GameState, thread: string, text: string): ActionResult {
  const err = addPlayerPost(s, thread, text);
  if (err) return err;
  return ok('Posted. Someone usually answers within the hour.');
}

export const FORUM_CATEGORIES = [
  { id: 'start', name: 'Getting started', desc: 'First jobs, first rent, first questions.' },
  { id: 'careers', name: 'Careers and skills', desc: 'Promotions, certificates, interviews.' },
  { id: 'money', name: 'Money', desc: 'Banking, debt, taxes and investing.' },
  { id: 'market', name: 'Marketplace', desc: 'Deals, scams and disputes.' },
  { id: 'founders', name: 'Founders', desc: 'Running your own company.' },
  { id: 'risk', name: 'Casinos and risk', desc: 'Play-money games, odds and limits.', gambling: true },
  { id: 'offtopic', name: 'Off-topic', desc: 'Everything else in Port Halden.' },
] as const;
export type ForumCategory = (typeof FORUM_CATEGORIES)[number]['id'];

export function forumNewThread(s: GameState, cat: string, title: string, text: string): ActionResult {
  if (!FORUM_CATEGORIES.some((c) => c.id === cat)) return fail('Choose a category.');
  title = title.trim();
  if (title.length < 6) return fail('Give the thread a clearer title.');
  if (title.length > 90) return fail('Keep the title under 90 characters.');
  const id = uid(s, 'ut');
  const err = addPlayerPost(s, id, text);
  if (err) return err;
  s.forum.threads.push({ id, title, cat, day: s.time.day, minute: s.time.minute });
  return ok('Thread posted.', { id });
}

// ------------------------------------------------------------------ back room

export function backroomLogin(s: GameState, password: string): ActionResult {
  if (password.trim().toLowerCase() !== BACKROOM_PASSWORD) return fail('Wrong password. The old notes said it was the first thing every terminal says.');
  if (!s.flags.foundBackroom) log(s, 'Found the back room of Ladderboards.', 'level');
  s.flags.foundBackroom = true;
  return ok('The door creaks open.');
}

export const CIPHER_PLAIN = 'The lighthouse at Port Halden never sleeps. Its name opens the harbour.';
export const CIPHER_TEXT = rot13(CIPHER_PLAIN);

export const PUZZLES = [
  {
    id: 'cipher',
    title: 'The harbour cipher',
    prompt: `An old mod left this on the wall:\n\n“${CIPHER_TEXT}”\n\nEvery letter has moved halfway round the alphabet. What opens the harbour?`,
    answers: ['lighthouse', 'the lighthouse'],
    reward: '$250 bounty from the old mods',
  },
  {
    id: 'fineprint',
    title: 'The fine print',
    prompt: 'Three banks bury a promise in their terms. Add together: Harborline’s loyalty credit in dollars, the number of weeks you must keep a savings goal for it, and Granite Peak’s yearly member dividend in percent.',
    answers: ['20', 'twenty'],
    reward: 'Negotiation experience',
  },
  {
    id: 'keeper',
    title: 'The keeper’s question',
    prompt: 'A former manager left her name somewhere you threw away. What code did she leave?',
    answers: ['okafor-22', 'okafor22', 'okafor 22'],
    reward: '$500 and the keeper’s notebook',
  },
] as const;

const NOTEBOOK = `THE KEEPER'S NOTEBOOK

Things I wish someone had told me in my first year in Port Halden.

1. A shift you are good at pays more than two you rush. Mastery raises your pay and the difficulty together.
2. Read the terms. Banks hide credits and dividends there, job sites hide promo codes, and Swapyard tells you how to win disputes.
3. Ask for a little when you negotiate, and build the Negotiation skill first. A bigger ask is rarely worth losing the offer.
4. The house always wins on the casino sites. The odds are printed on their rules pages, and the safer-play page can lock you out for a day, a week or a month.
5. When you found a company, keep at least eight weeks of costs as company cash. Customers take a while to come.
6. You can retire once you have enough saved. What you leave behind helps your heir start further up the ladder.
7. The trash is not always trash. Neither are hidden files.
`;

export function solvePuzzle(s: GameState, id: string, answer: string): ActionResult {
  if (!s.flags.foundBackroom) return fail('The back room is locked.');
  const pz = PUZZLES.find((x) => x.id === id);
  if (!pz) return fail('Unknown puzzle.');
  if (s.forum.solved[id]) return fail('You already solved this one.');
  const a = answer.trim().toLowerCase().replace(/[.!"“”]/g, '');
  if (!(pz.answers as readonly string[]).includes(a)) return fail('Not quite. Look again.');
  s.forum.solved[id] = s.time.day;
  if (id === 'cipher') {
    s.flags.solvedCipher = true;
    deposit(s, 250, 'Ladderboards back-room bounty', 'income');
  } else if (id === 'fineprint') {
    addXp(s, 'negotiation', 2500);
  } else if (id === 'keeper') {
    deposit(s, 500, 'Ladderboards back-room bounty', 'income');
    addFile(s, "keeper's-notebook.txt", 'documents', 'text', NOTEBOOK);
    notify(s, 'A new file', "The keeper's notebook is in Files › Documents.", 'good', 'files');
  }
  if (PUZZLES.every((x) => s.forum.solved[x.id])) s.flags.keeper = true;
  log(s, `Solved the back-room puzzle "${pz.title}".`, 'level');
  return ok(`Correct! Reward: ${pz.reward}.`);
}
