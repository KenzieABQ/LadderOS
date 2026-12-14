import type { CareerPath, GameState } from '../../engine/types';
import { ENERGY, LATE_FILING_FINE, FOUNDING_CAPITAL, TIME } from '../../config/economy';
import { PATH_NAMES } from '../../config/skills';

export interface SeedPost { author: string; text: string; ago: number }
export interface SeedThread {
  id: string;
  cat: string;
  title: string;
  pinned?: boolean;
  /** Replies the thread has in total; only the top ones are shown. */
  replies: number;
  views: number;
  posts: SeedPost[];
}

const money = (n: number) => '$' + Math.round(n).toLocaleString();

/** Threads that exist before the player arrives. A few read the live world (season, the rival). */
export function seededThreads(s: GameState): SeedThread[] {
  const jonah = s.rivals.find((x) => x.id === 'rival');
  const boomList = (Object.entries(s.boom) as [CareerPath, number][]).sort((a, b) => b[1] - a[1]);
  const hot = boomList[0];
  const cold = boomList[boomList.length - 1];
  const day = s.time.day;
  return [
    {
      id: 'start-here', cat: 'start', pinned: true, replies: 41, views: 18204, title: 'Start here: your first month in Port Halden',
      posts: [
        { author: 'mod_bea', ago: 400, text: `Welcome! The short version of what every regular wishes they knew on day one:\n\n1. Rent and pay both come every 7 days. Never let rent day find you short.\n2. Sleep 7 to 9 hours. Too early leaves you groggy, too late builds sleep debt, and at 2am you pass out. A shift costs ${ENERGY.shift}, an application only ${ENERGY.apply}.\n3. Apply for jobs at your own stage on Rungs. QuickShift gigs pay the same day while you wait, two a day, and only if you do them well.\n4. Build your resume in the Resume app and tailor it to each listing.\n5. Put a little into savings every payday, even $10.\n6. The Goals app always shows your next step.\n\nBe kind, no scams, no selling accounts. Have fun.` },
        { author: 'rentday_rory', ago: 398, text: 'Adding one: sleep before midnight. Stay up past it and you fall asleep at your desk and the day just ends.' },
        { author: 'byte_sized', ago: 390, text: 'And read the welcome file in Documents. The terminal is genuinely useful once you know `help`.' },
      ],
    },
    {
      id: 'missed-rent', cat: 'start', replies: 17, views: 2210, title: 'Short on rent by $12, what happens?',
      posts: [
        { author: 'halden_hustle', ago: 120, text: 'Rent went out this morning and I was $12 short. Am I getting evicted??' },
        { author: 'rentday_rory', ago: 120, text: 'Breathe, nobody gets evicted over $12. Rent still goes out, your account dips below zero, the bank charges an overdraft fee and your credit score drops a little. Do two gigs today to get back above zero and you’re fine.' },
        { author: 'quietcompounder', ago: 119, text: 'Then set up a savings goal for "one week of rent". Future you will thank you.' },
      ],
    },
    {
      id: 'gigs-vs-jobs', cat: 'start', replies: 23, views: 3120, title: 'Is QuickShift worth it or should I just apply?',
      posts: [
        { author: 'gridline_grace', ago: 210, text: 'Both. Gigs cost 15 energy and pay that day, but pay drops if you do a lot in one week. A real job pays more per shift and gets you promoted. Use gigs to cover gaps, not as the plan.' },
        { author: 'nightshift_nurse', ago: 205, text: 'Applications are only 5 energy. I send a few every morning before anything else.' },
      ],
    },
    {
      id: 'stratus-cert', cat: 'careers', replies: 212, views: 40311, title: 'Is the Stratus Cloud cert worth it?',
      posts: [
        { author: 'byte_sized', ago: 300, text: 'Asked every week, so here is the long answer. Yes, if you are on the tech path and aiming for the systems or cloud titles. Some promotions require it outright, and it shows up on your resume to every employer.' },
        { author: 'halden_hustle', ago: 299, text: 'It isn’t cheap though. Is there a cheaper route?' },
        { author: 'byte_sized', ago: 299, text: 'Raise the Systems skill with LearnLoft courses first. The exam is much easier when you’re already at the level the course expects. Don’t book the exam the day after a double shift.' },
        { author: 'ledgerlass', ago: 280, text: 'Same logic on the finance side with the bookkeeping cert. Check the next title’s requirements in the Work app before you spend anything.' },
      ],
    },
    {
      id: 'promo-checklist', cat: 'careers', replies: 56, views: 9010, title: 'Promotion checklist that finally worked for me',
      posts: [
        { author: 'gridline_grace', ago: 160, text: 'I was stuck for ages. The Work app’s Career tab lists exactly what is missing. For me it was the average rating: they look at your last four weekly reviews. A few sloppy shifts drag it down for a month.' },
        { author: 'nightshift_nurse', ago: 158, text: 'Also time in role. There is a minimum number of days at each stage, so you can’t rush it no matter how good your skills are.' },
        { author: 'byte_sized', ago: 150, text: 'And mastery matters: the better you get at your shift task, the harder it gets, but the pay goes up too.' },
      ],
    },
    {
      id: 'lost-offer', cat: 'careers', replies: 88, views: 12450, title: 'Negotiated 15% and lost the offer. AMA',
      posts: [
        { author: 'halden_hustle', ago: 90, text: 'Got an offer, countered at the max, they withdrew it. Lesson learned the hard way.' },
        { author: 'ledgerlass', ago: 90, text: 'Ouch. There’s always some risk, and it climbs with every percent you ask for. Small asks are the safest, and the Negotiation skill lowers the risk a lot. You only get one counter per offer.' },
        { author: 'quietcompounder', ago: 88, text: 'And half the time they meet you halfway anyway. Ask for a little.' },
      ],
    },
    {
      id: 'nursing', cat: 'careers', replies: 34, views: 4120, title: 'Health path: from care assistant to nurse',
      posts: [
        { author: 'nightshift_nurse', ago: 240, text: 'My route: the Nursing Assistant Certificate first, then the RN License once Medical Knowledge was high enough. Night shifts are rough, but the work is steady and every step up is clear.' },
        { author: 'gridline_grace', ago: 230, text: 'Good to know. Every field has busy and slow seasons, so check the weekly market chat before you switch.' },
      ],
    },
    {
      id: 'read-terms', cat: 'money', replies: 64, views: 15200, title: 'Read your bank’s terms. Seriously.',
      posts: [
        { author: 'quietcompounder', ago: 330, text: 'Nobody reads them, which is exactly why the banks hide good stuff in there. Harborline has a loyalty credit buried in section 9. Granite Peak pays members something once a year, it’s in their bylaws. Fernleaf has a nasty clause about low balances.' },
        { author: 'rentday_rory', ago: 329, text: 'Can confirm the Harborline one. Free money for keeping a savings goal.' },
        { author: 'ledgerlass', ago: 320, text: 'Swapyard’s terms too. Reading them changes how disputes go for you.' },
      ],
    },
    {
      id: 'debt-relief', cat: 'money', replies: 29, views: 5600, title: 'Debt relief plan: my experience',
      posts: [
        { author: 'halden_hustle', ago: 180, text: 'Was drowning in a maxed card and a personal loan. The Civic Portal relief plan rolled it all into one 0% weekly payment. Credit score dipped, but I could finally breathe.' },
        { author: 'quietcompounder', ago: 178, text: 'It’s the right call when interest is eating you alive. Then keep the card balance at zero every week.' },
      ],
    },
    {
      id: 'tax-season', cat: 'money', replies: 47, views: 7300, title: 'Tax season survival thread',
      posts: [
        { author: 'ledgerlass', ago: 60, text: `The Civic Portal mails you when your return is ready. File within 30 days or it’s a ${money(LATE_FILING_FINE)} fine. Employers already withhold tax each payday, so with one job you usually get a small refund. Side income and investment gains can mean you owe a bit.` },
        { author: 'byte_sized', ago: 59, text: 'Took me five minutes. Do it the day the mail comes.' },
      ],
    },
    {
      id: 'index-vs-coins', cat: 'money', replies: 120, views: 21000, title: 'Index fund vs coins, round 400',
      posts: [
        { author: 'quietcompounder', ago: 500, text: 'The Halden Total Market fund on Tickerly pays a small dividend and grows slowly. Coins on CoinCove can double or halve in a week. Pick based on what you can afford to lose.' },
        { author: 'halden_hustle', ago: 499, text: 'Coins went up 40% for me last month!' },
        { author: 'quietcompounder', ago: 499, text: 'And next month? Keep a few weeks of costs in savings, then invest what is left.' },
      ],
    },
    {
      id: 'swapyard-scams', cat: 'market', replies: 98, views: 17890, title: 'Swapyard scammers: how to spot them',
      posts: [
        { author: 'rentday_rory', ago: 220, text: 'The tells:\n• Price at half the usual or less. Real bargains sit around 55–85% of what the item is worth.\n• They barely move when you haggle. Genuine sellers come down; scammers hold firm.\n• Sellers with only a handful of reviews.\n\nAlways tick Buyer Protection at checkout. It costs a little and wins almost every dispute.' },
        { author: 'ledgerlass', ago: 219, text: 'If it does go wrong, open a dispute from your orders page. Without protection your odds are much worse, but having read the terms helps.' },
        { author: 'mod_bea', ago: 200, text: 'Pinned in spirit. Report phishing mail too: the spam filter learns from it.' },
      ],
    },
    {
      id: 'haggling', cat: 'market', replies: 31, views: 4100, title: 'Haggling on Swapyard: how low can you go?',
      posts: [
        { author: 'halden_hustle', ago: 75, text: 'What’s a good opening offer?' },
        { author: 'rentday_rory', ago: 75, text: 'Sellers have a floor, usually around 70–80% of the ask, a bit lower if your Negotiation skill is good. You get three messages before they stop replying, and each counter comes down a little. I open at about 75%.' },
      ],
    },
    {
      id: 'founder-lessons', cat: 'founders', replies: 52, views: 8800, title: 'From stage 5 to founder: what I’d do differently',
      posts: [
        { author: 'halden_hustle', ago: 140, text: `You need stage 5, ${money(FOUNDING_CAPITAL)} of net worth that didn’t come from gambling, and a business permit before the Civic Portal lets you register. Starting capital is at least $20,000, and that goes straight into company cash.` },
        { author: 'quietcompounder', ago: 138, text: 'Hire slowly. One builder, one salesperson. Salaries come out every week whether customers show up or not.' },
        { author: 'byte_sized', ago: 130, text: 'Your own founder’s day raises quality too. And don’t set the founder salary so high the company bleeds.' },
      ],
    },
    {
      id: 'acquisitions', cat: 'founders', replies: 19, views: 2900, title: 'Acquisitions: worth it?',
      posts: [
        { author: 'quietcompounder', ago: 60, text: 'Buying a small company brings staff and customers on day one and makes you a two-company owner. The price comes out of your first company’s cash first, then your own account. Make sure both can survive it.' },
      ],
    },
    {
      id: 'odds-psa', cat: 'risk', pinned: true, replies: 12, views: 6100, title: 'PSA: the odds are printed on the rules page',
      posts: [
        { author: 'mod_bea', ago: 260, text: 'Every game on the play-money casino sites pays back less than you put in over time, typically 92–97%. It is all on their rules pages. Winnings never count toward career stages or founding a company. Use the daily limits and breaks on the safer-play page, and Control Panel can hide gambling entirely.' },
      ],
    },
    {
      id: 'took-a-break', cat: 'risk', replies: 26, views: 3300, title: 'Lost my rent money on slots. Took a break.',
      posts: [
        { author: 'rentday_rory', ago: 45, text: 'Not proud of it. Chased losses for an evening. I set a 30-day break on the safer-play page and it can’t be shortened, which is the point.' },
        { author: 'nightshift_nurse', ago: 45, text: 'Good on you for stopping. Pick up a couple of gigs and you’ll be back on track by rent day.' },
        { author: 'mod_bea', ago: 44, text: 'Thanks for sharing this. Lifetime results are shown on every casino’s limits page. It helps to look.' },
      ],
    },
    {
      id: 'backroom-thread', cat: 'offtopic', replies: 3, views: 911, title: 'Anyone else find the old back room?',
      posts: [
        { author: 'byte_sized', ago: 600, text: 'Rumour is the old forum had a back room for the founding mods. Anyone ever get in?' },
        { author: 'gridline_grace', ago: 590, text: 'Someone said the address is written in a file on every new computer. A file you can’t see unless you ask to see hidden ones.' },
        { author: 'old_keeper', ago: 580, text: 'The door still opens. Say what every terminal says first.' },
      ],
    },
    {
      id: 'jonah', cat: 'offtopic', replies: 7 + Math.floor(day / 14), views: 1200 + day * 11, title: 'jthorne’s road to a million',
      posts: [
        { author: 'jthorne', ago: 30, text: `Started this thread to keep myself honest. ${jonah?.title ?? 'Analyst'} by day, building net worth by night.` },
        { author: 'halden_hustle', ago: 29, text: 'Good luck, man.' },
        { author: 'jthorne', ago: 0, text: `Update: net worth is ${money(jonah?.netWorth ?? 0)} as of today. Anyone tracking theirs on the leaderboard? I see some of you climbing.` },
      ],
    },
    {
      id: 'market-chat', cat: 'offtopic', replies: 300 + day, views: 9000 + day * 30, title: 'Weekly job market chat',
      posts: [
        { author: 'gridline_grace', ago: 2, text: `This season ${PATH_NAMES[hot[0]]} is hiring hard (demand about ${Math.round(hot[1] * 100)}% of normal). ${PATH_NAMES[cold[0]]} is the slow one at ${Math.round(cold[1] * 100)}%. Busy seasons mean less competition for every opening.` },
        { author: 'ledgerlass', ago: 1, text: `Seasons change every ${TIME.season} days. Plan applications and certificates around it.` },
      ],
    },
    {
      id: 'lunch', cat: 'offtopic', replies: 64, views: 5200, title: 'Best cheap lunch near the harbour?',
      posts: [
        { author: 'nightshift_nurse', ago: 15, text: 'The noodle cart by the ferry terminal. Open after night shifts too.' },
        { author: 'rentday_rory', ago: 14, text: 'Cooking at home and taking leftovers. Basketful delivery is cheaper than eating out every day.' },
      ],
    },
  ];
}

/** Backroom-only threads, the old mods' notes. */
export const BACKROOM_THREADS: { title: string; posts: SeedPost[] }[] = [
  {
    title: 'Notes for whoever finds this',
    posts: [
      { author: 'old_keeper', ago: 900, text: 'We kept this room for the things that should not be on the front page. Not secrets exactly. Habits.' },
      { author: 'old_keeper', ago: 899, text: 'One: the small print pays. Two: the trash is not always trash. Three: a word written in a code is still a word.' },
    ],
  },
  {
    title: 'What we learned running the board',
    posts: [
      { author: 'quietcompounder', ago: 850, text: 'Every fortune I saw here was built the boring way: a job, a skill, a savings habit, repeated for years. The flashy ones did not last.' },
      { author: 'mod_bea', ago: 849, text: 'And the people who recovered from the worst spots were the ones who asked for help early. Relief plans, a cheaper flat, a second shift. Nothing is unrecoverable.' },
    ],
  },
];
