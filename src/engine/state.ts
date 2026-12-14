import { START, EDUCATION, STRENGTHS, CREDIT, HOUSING } from '../config/economy';
import { SKILL_IDS } from '../config/skills';
import { JOB_BY_ID } from '../config/careers';
import type { Difficulty, Education, FamilyMember, GameState, OnlineLink, ScenarioId, SkillId, Strength } from './types';
import { generateCompanies } from './generators/companies';
import { generateAssets } from './market';
import { defaultFiles } from './files';
import { Rng, hashSeed } from './rng';
import { sendMail } from './mail';
import { makeListing, refreshListings, reachStage } from './jobs';
import { seasonShift, dailyNews } from './generators/news';
import { newWeeklyGoals, newSeasonGoals, snapshotNetWorth } from './progression';
import { personName } from './generators/names';
import { generateContracts } from './work';
import { advanceStories } from './story';
import { welcomeToMatch } from './online';

export const SAVE_VERSION = 3;

export interface NewGameOptions {
  name: string;
  age: number;
  education: Education;
  strength: Strength;
  difficulty?: Difficulty;
  scenario?: ScenarioId;
  seed?: number;
  generation?: number;
  legacyBonus?: number;
  inheritance?: number;
  /** The family paid for school: no student loan. */
  tuitionPaid?: boolean;
  family?: FamilyMember[];
  skipTutorial?: boolean;
  avatar?: number;
  /** Join an online match: everyone in it plays the same seed and difficulty. */
  online?: Pick<OnlineLink, 'code' | 'playerId' | 'name' | 'roomName' | 'mode' | 'team' | 'endDay'>;
}

export function newGame(o: NewGameOptions): GameState {
  const seed = o.seed ?? (Math.floor(Math.random() * 2 ** 31) ^ Date.now()) >>> 0;
  const scenario = o.scenario ?? 'standard';
  const education: Education = scenario === 'nodegree' ? 'highschool' : o.education;
  const r = new Rng(hashSeed(seed, 'start'));
  const companies = generateCompanies(seed);
  const skills = Object.fromEntries(SKILL_IDS.map((k) => [k, { level: 1, xp: 0 }])) as GameState['skills'];
  const bump = (m: Partial<Record<SkillId, number>>) => {
    for (const [k, v] of Object.entries(m)) skills[k as SkillId].level += v ?? 0;
  };
  bump(EDUCATION[education].skills);
  if (scenario !== 'nodegree') bump(STRENGTHS[o.strength].skills);

  const s: GameState = {
    version: SAVE_VERSION,
    seed,
    rng: hashSeed(seed, 'play'),
    created: Date.now(),
    difficulty: o.difficulty ?? 'realistic',
    scenario,
    generation: o.generation ?? 1,
    legacyBonus: o.legacyBonus ?? 0,
    character: { name: o.name.trim() || 'Alex Rivers', age: Math.max(18, Math.round(o.age)), education, strength: o.strength, health: 72, happiness: 60, reputation: 0.1, contacts: 3, avatar: o.avatar ?? r.int(0, 7) },
    time: { day: 1, minute: 8 * 60 },
    energy: 100,
    skills,
    job: null,
    career: [],
    stageDays: {},
    stageReached: { 1: 1 },
    listings: [],
    applications: [],
    interviews: [],
    offers: [],
    resumes: [],
    certificates: [],
    projects: 0,
    contracts: [],
    mail: [],
    threads: [],
    npcs: [],
    files: defaultFiles(1),
    accounts: [{ id: 'acc_main', bank: 'harborline', type: 'checking', name: 'Harborline Everyday', balance: START.money, opened: 1, number: `${r.int(1000, 9999)} ${r.int(1000, 9999)}` }],
    transactions: [],
    loans: [],
    cards: [],
    savingsGoals: [],
    budgets: [],
    creditScore: CREDIT.start,
    primaryAccount: 'acc_main',
    holdings: [],
    assets: generateAssets(seed, companies),
    housing: { id: 'room', rent: HOUSING[0].rent, owned: false },
    foodPlan: 'basic',
    transport: 'walk',
    insurance: { health: false, home: false, vehicle: false },
    computer: { cpu: 0, ram: 0, storage: 0, gpu: 0, malware: 0, junk: 340, installed: ['music', 'photos'] },
    vehicle: null,
    items: [],
    deliveries: [],
    enrollments: [],
    companies,
    boom: { tech: 1, finance: 1, health: 1, creative: 1, engineering: 1, service: 1 },
    news: [],
    scheduled: [],
    goals: [],
    achievements: [],
    milestones: [],
    netWorthHistory: [],
    stats: { totalEarned: 0, totalTax: 0, shifts: 0, applications: 0, interviews: 0, offers: 0, rejections: 0, gigs: 0, gigLog: [], flipLog: [], coursesDone: 0, wagered: 0, gamblingNet: 0, gamblingNetToday: 0, stakedToday: 0, maxNetWorth: 0, scamsAvoided: 0, scamsLost: 0, emergencies: 0, promotions: 0, layoffs: 0, investedProfit: 0, businessIncome: 0, daysPlayed: 0, minutesPlayed: 0 },
    mastery: {},
    casino: {},
    businesses: [],
    siteAccounts: {},
    browser: { history: [], bookmarks: [{ url: 'quarry.com', title: 'Quarry Search' }, { url: 'rungs.jobs', title: 'Rungs Jobs' }, { url: 'harborline.bank', title: 'Harborline Bank' }, { url: 'dailyledger.news', title: 'The Daily Ledger' }], downloads: [], savedPasswords: {} },
    settings: { theme: 'daylight', accent: 'blue', wallpaper: 'glasswave', hideGambling: false, sound: true, volume: 0.5, clock24: true, autopilotWork: false, reduceMotion: false },
    tutorial: { active: !o.skipTutorial, step: 0 },
    flags: {},
    taxYear: { income: 0, withheld: 0, gains: 0, filedYear: 0, owed: 0, history: [] },
    log: [],
    notices: [],
    website: null,
    rivals: [],
    forum: { posts: [], threads: [], solved: {} },
    family: o.family ?? [],
    ...(o.online ? { online: { ...o.online, scores: [], sent: 1, applied: [] } } : {}),
  };

  // the bank account is a site account too (login for the bank website)
  s.siteAccounts['harborline.bank'] = { username: s.character.name.split(' ')[0].toLowerCase() + r.int(10, 99), password: 'harbour' + r.int(100, 999), created: 1 };
  s.browser.savedPasswords['harborline.bank'] = { username: s.siteAccounts['harborline.bank'].username, password: s.siteAccounts['harborline.bank'].password };

  // student debt
  const debt = EDUCATION[education].debt;
  if (debt > 0 && !o.tuitionPaid) s.loans.push({ id: 'ln_student', bank: 'gov', kind: 'student', principal: debt, balance: debt, apr: 0.045, weeklyPayment: Math.max(8, Math.round(debt * 0.0035)), startDay: 1, missed: 0 });
  if (scenario === 'debt') s.loans.push({ id: 'ln_debt', bank: 'harborline', kind: 'personal', principal: 14000, balance: 14000, apr: 0.19, weeklyPayment: 48, startDay: 1, missed: 0 });
  if (scenario === 'jobloss') {
    s.accounts[0].balance = 600;
    s.skills.customerService.level = Math.max(s.skills.customerService.level, 10);
    s.skills.sales.level = Math.max(s.skills.sales.level, 6);
    s.stageDays[2] = 60;
    s.stageDays[1] = 90;
    s.career.push({ titleId: 's_super', companyId: companies[0].id, startDay: -150, endDay: 1, reason: 'Laid off', pay: 118 });
    s.certificates.push('cert_food');
    s.housing = { id: 'studio', rent: HOUSING[1].rent, owned: false };
    reachStage(s, 2);
  }
  if (o.inheritance) {
    s.accounts[0].balance += Math.round(o.inheritance);
    s.stats.inherited = Math.round(o.inheritance);
  }

  // NPCs
  const samName = 'Sam ' + r.pick(['Okafor', 'Lindqvist', 'Reyes', 'Haddad']);
  s.npcs = [
    { id: 'npc_sam', name: samName, role: 'friend', relationship: 40, story: 0, nextBeatDay: 1, avatar: '#f59e0b' },
    { id: 'npc_boss', name: 'Your manager', role: 'boss', relationship: 0, story: 0, nextBeatDay: 999999, avatar: '#64748b' },
    { id: 'npc_mentor', name: 'Ines Albescu', role: 'mentor', relationship: 0, story: 0, nextBeatDay: 1, avatar: '#10b981' },
    { id: 'npc_rival', name: 'Jonah Thorne', role: 'rival', relationship: -5, story: 0, nextBeatDay: 4, avatar: '#ef4444', netWorth: 900 },
    { id: 'npc_landlord', name: 'Mr. Pemberton', role: 'landlord', relationship: 0, story: 0, nextBeatDay: 30, avatar: '#8b5cf6' },
  ];
  s.rivals = [{ id: 'rival', name: 'Jonah Thorne', netWorth: 900, growth: 34, title: 'Junior Analyst, Vantor Dynamics' }];
  const rivalTitles = ['Barista', 'Junior Developer', 'Staff Accountant', 'Registered Nurse', 'Graphic Designer', 'Field Engineer', 'Store Manager', 'Sales Associate', 'Lab Technician'];
  for (let i = 0; i < 9; i++) s.rivals.push({ id: 'lb' + i, name: personName(r), netWorth: r.int(-4000, 9000), growth: r.float(12, 70), title: rivalTitles[i] });

  // world state
  seasonShift(s, true);
  refreshListings(s, 60);
  // the paper already has a few stories on day one
  for (let i = 0; i < 4; i++) dailyNews(s);
  if (s.tutorial.active) {
    const byName = (n: string) => companies.find((c) => c.name === n)!;
    const add = (titleId: string, co: string, tut: 'reject' | 'ghost' | 'invite') => {
      const l = makeListing(s, JOB_BY_ID[titleId], byName(co), { tutorial: tut, board: 'rungs', expiresDay: 30, competition: 0.1, keywords: ['customer service', 'teamwork', 'cash handling'] });
      l.pay = JOB_BY_ID[titleId].pay;
      s.listings.unshift(l);
    };
    add('s_retail', 'Brightmart', 'ghost');
    add('s_warehouse', 'Northpoint Logistics', 'reject');
    add('s_barista', 'Copperleaf Coffee', 'invite');
  }
  generateContracts(s);

  // first mails
  const first = s.character.name.split(' ')[0];
  sendMail(s, {
    from: 'welcome@windoesmail.com',
    fromName: 'Windoes 12',
    subject: 'Welcome to your new computer',
    body: `Hi ${first},\n\nWindoes 12 is ready. A few things to know:\n\n• The taskbar at the bottom shows your apps, energy, money and the clock. Click the clock for your calendar and notifications.\n• The Start button (bottom left) lists every app. Task View, next to the search box, shows every window and your four desktops.\n• File Manager keeps your Documents, Resumes, Payslips and Certificates.\n• Control Panel changes the theme, wallpaper, sound and saves.\n• Progress saves automatically.\n\nEnjoy!\nThe Windoes team`,
    category: 'system',
    silent: true,
  });
  sendMail(s, {
    from: 'hello@harborline.bank',
    fromName: 'Harborline Bank',
    subject: 'Your Harborline Everyday account',
    body: `Welcome to Harborline, ${first}.\n\nYour Everyday checking account is active with a balance of $${s.accounts[0].balance}. Sign in at harborline.bank to see statements, transfers and savings goals.\n\nYour username is ${s.siteAccounts['harborline.bank'].username}. Your browser has saved your password for you.\n\nNote: accounts below $500 pay a small monthly maintenance fee. See our fee schedule.`,
    category: 'bank',
    silent: true,
  });
  sendMail(s, {
    from: `${samName.split(' ')[0].toLowerCase()}@chirpmail.com`,
    fromName: samName,
    subject: 'Welcome to the flat!! + how to get a job fast',
    body: `Hey ${first}!\n\nSo glad you took the room. Rent is $90 a week, due in 7 days, so here's the plan I wish someone gave me:\n\n1. Make a resume. Open Resume Builder from the taskbar. Pick keywords that match the jobs you want.\n2. Go to rungs.jobs in the Browser and apply to three entry jobs. Copperleaf Coffee is always hiring baristas.\n3. Not everyone answers. That's normal. Keep going.\n4. When you get an interview, be specific and calm.\n\nAfter that: work your shifts, take a gig on QuickShift if you're short, and try to save $1,000. That's when it starts to feel real.\n\nYou've got this!\n${samName.split(' ')[0]}`,
    category: 'social',
    actions: [
      { id: 'resume', label: 'Open Resume Builder', kind: 'open_app', payload: 'resume', tone: 'primary' },
      { id: 'jobs', label: 'Open rungs.jobs', kind: 'open_url', payload: 'rungs.jobs' },
    ],
  });

  if (s.online) welcomeToMatch(s);

  newWeeklyGoals(s);
  newSeasonGoals(s);
  snapshotNetWorth(s);
  advanceStories(s);
  s.notices = [];
  return s;
}
