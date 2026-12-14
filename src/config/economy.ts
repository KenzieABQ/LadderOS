import type { BankId, Difficulty, Education, ScenarioId, SkillId, Strength } from '../engine/types';

// ---------------------------------------------------------------- time & energy
export const TIME = {
  dayStart: 6 * 60, // 06:00
  /** 02:00: anyone still awake passes out wherever they are (see SLEEP). */
  dayEnd: 26 * 60,
  /** Shifts and gigs must finish by midnight. */
  workEnd: 24 * 60,
  minutesPerRealSecond: 1, // at 1x
  realMinutesPerDay: 8, // used by the balance bot to convert days to hours
  week: 7,
  season: 90,
  year: 360,
  /** game minutes each action takes */
  durations: { shift: 8 * 60, course: 120, gig: 180, interview: 60, apply: 20, contract: 150, project: 180 },
};

/** Health: every shift wears you down a little; a day without a shift lets you recover. Below 30 health,
 *  skills learn 25% slower and shifts cost more energy. */
export const HEALTH = { shift: 0.6, restDay: 1.5, low: 30 };

export const ENERGY = { max: 100, shift: 40, course: 20, interview: 15, gig: 20, apply: 5, contract: 20, project: 25, partTimeShift: 30 };

/**
 * Sleep. Hours in bed run from bedtime to the alarm. 7 to 9 hours is ideal; less builds sleep debt and
 * leaves you tired, more leaves you groggy. Morning energy = 100 × quality − 3 per hour of sleep debt.
 */
export const SLEEP = {
  alarm: 7 * 60,
  alarms: [5 * 60 + 30, 6 * 60, 6 * 60 + 30, 7 * 60, 7 * 60 + 30, 8 * 60, 9 * 60],
  /** Hours a night that keep sleep debt from growing. */
  need: 7.5,
  idealMin: 7,
  idealMax: 9,
  /** Quality lost per hour below the ideal range, and per hour above it. */
  shortLoss: 0.15,
  longLoss: 0.06,
  minQuality: 0.35,
  /** At most this much debt is paid back in one night. */
  maxRecover: 2.5,
  debtCap: 24,
  debtEnergy: 3,
  maxDebtEnergy: 35,
  minEnergy: 25,
  /** Waking alone after passing out at your desk. */
  passOutLoss: 0.1,
  passOutLate: 45,
  latestWake: 11 * 60,
};

/** QuickShift: a fresh board each morning and a cap on how many gigs one person may take a day. */
export const GIG_LIMITS = { perDay: 2, boardSize: 3, boardSizeLater: 4 };

export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// ---------------------------------------------------------------- tax
/** Progressive yearly brackets (applied to annualised income for withholding). */
export const TAX_BRACKETS: [upTo: number, rate: number][] = [
  [12000, 0],
  [40000, 0.12],
  [90000, 0.22],
  [200000, 0.32],
  [Infinity, 0.4],
];
export const SOCIAL_RATE = 0.06;
export const LATE_FILING_FINE = 250;
export const CAPITAL_GAINS_RATE = 0.15;

// ---------------------------------------------------------------- living costs (weekly)
export interface HousingOption {
  id: string;
  name: string;
  rent: number;
  quality: number; // 0..4, affects happiness/health and dress-up impressions
  deposit: number;
  utilities: number;
  minStage: number;
  price?: number; // buy price
  desc: string;
}

export const HOUSING: HousingOption[] = [
  { id: 'room', name: 'Shared room, Eastgate', rent: 90, quality: 0, deposit: 0, utilities: 0, minStage: 1, desc: 'Box room in a four-person flat share. Utilities included. Thin walls.' },
  { id: 'studio', name: 'Studio flat, Millbrook', rent: 175, quality: 1, deposit: 350, utilities: 18, minStage: 2, desc: 'Your own door. Kitchenette, single window, quiet street.' },
  { id: 'onebed', name: 'One-bed apartment, Riverside', rent: 290, quality: 2, deposit: 600, utilities: 25, minStage: 3, desc: 'Separate bedroom, decent light, ten minutes from the centre.' },
  { id: 'twobed', name: 'Two-bed apartment, Old Harbour', rent: 470, quality: 3, deposit: 950, utilities: 32, minStage: 4, desc: 'Room for a proper home office. Balcony over the water.' },
  { id: 'loft', name: 'Penthouse loft, Crown Quarter', rent: 1150, quality: 4, deposit: 2400, utilities: 55, minStage: 5, desc: 'Floor-to-ceiling glass, concierge, a view people remember.' },
];

export const HOMES_FOR_SALE: HousingOption[] = [
  { id: 'buy_condo', name: 'Condo, Millbrook (buy)', rent: 0, quality: 2, deposit: 0, utilities: 30, minStage: 3, price: 210000, desc: 'Two rooms, shared gym. Mortgage available with 10% down.' },
  { id: 'buy_house', name: 'Townhouse, Linden Park (buy)', rent: 0, quality: 3, deposit: 0, utilities: 45, minStage: 4, price: 420000, desc: 'Three floors, small garden. Mortgage with 15% down.' },
  { id: 'buy_villa', name: 'Villa, Cliffside (buy)', rent: 0, quality: 4, deposit: 0, utilities: 90, minStage: 5, price: 1350000, desc: 'Pool, sea view, guest house. 20% down.' },
];

export const FOOD_PLANS = {
  basic: { name: 'Basic groceries', weekly: 42, health: -1.2, happiness: -0.6 },
  normal: { name: 'Balanced groceries', weekly: 68, health: 0.2, happiness: 0.3 },
  healthy: { name: 'Fresh & healthy', weekly: 105, health: 1.2, happiness: 0.6 },
};

export const TRANSPORT = {
  walk: { name: 'Walk & bike', weekly: 0, energyPerShift: 6 },
  bus: { name: 'Transit pass', weekly: 22, energyPerShift: 0 },
  car: { name: 'Own vehicle', weekly: 0, energyPerShift: 0 },
};

export const PHONE_WEEKLY = 15;

export const INSURANCE = {
  health: { name: 'Health cover', weekly: 18 },
  home: { name: 'Contents cover', weekly: 6 },
  vehicle: { name: 'Vehicle cover', weekly: 14 },
};

// ---------------------------------------------------------------- banks
export interface BankConfig {
  id: BankId;
  name: string;
  domain: string;
  color: string;
  monthlyFee: number; // charged weekly as fee/4.3 unless balance >= waiver
  feeWaiver: number;
  savingsApy: number;
  transferFee: number; // to other banks
  overdraftFee: number;
  loanAprBase: number; // + risk premium by credit score
  cardApr: number;
  minCredit: number; // for loans/cards
  minSavingsOpen: number;
  perks: string;
  hidden: string; // something you learn only by reading the terms
}

export const BANKS: Record<BankId, BankConfig> = {
  harborline: {
    id: 'harborline',
    name: 'Harborline Bank',
    domain: 'harborline.bank',
    color: '#1d4e89',
    monthlyFee: 6,
    feeWaiver: 500,
    savingsApy: 0.015,
    transferFee: 1.5,
    overdraftFee: 32,
    loanAprBase: 0.11,
    cardApr: 0.24,
    minCredit: 580,
    minSavingsOpen: 25,
    perks: 'Branches everywhere, personal loans from 11% APR, student overdraft.',
    hidden: 'Section 9.4: customers who keep a savings goal active for 4 weeks get a $15 loyalty credit.',
  },
  fernleaf: {
    id: 'fernleaf',
    name: 'Fernleaf',
    domain: 'fernleaf.money',
    color: '#1f9d6b',
    monthlyFee: 0,
    feeWaiver: 0,
    savingsApy: 0.036,
    transferFee: 0,
    overdraftFee: 0,
    loanAprBase: 0.16,
    cardApr: 0.27,
    minCredit: 640,
    minSavingsOpen: 0,
    perks: 'No fees, 3.6% savings, instant budgets. Loans only for good credit.',
    hidden: 'Clause 14: savings interest drops to 0.5% on any week the balance falls below $100.',
  },
  granite: {
    id: 'granite',
    name: 'Granite Peak Credit Union',
    domain: 'granitepeak.coop',
    color: '#7a4a2a',
    monthlyFee: 2,
    feeWaiver: 100,
    savingsApy: 0.024,
    transferFee: 0.5,
    overdraftFee: 15,
    loanAprBase: 0.075,
    cardApr: 0.17,
    minCredit: 600,
    minSavingsOpen: 5,
    perks: 'Member-owned. Lowest loan rates, but you need a job to join.',
    hidden: 'Bylaw 3.2: members get a yearly dividend of 1% of their average balance.',
  },
};

export const CREDIT = { start: 640, min: 300, max: 850 };

// ---------------------------------------------------------------- starting conditions
export const START = { money: 150, rent: 90, rentDueDay: 7 };

export const EDUCATION: Record<Education, { name: string; skills: Partial<Record<SkillId, number>>; debt: number; desc: string }> = {
  highschool: { name: 'High school diploma', skills: { customerService: 3, communication: 3, writing: 2 }, debt: 0, desc: 'No debt. Fewer starting skills.' },
  trade: { name: 'Trade certificate', skills: { mechanics: 5, engineering: 3, customerService: 2, communication: 2 }, debt: 1500, desc: 'Hands-on skills, small loan.' },
  college: { name: 'Two-year college', skills: { accounting: 3, systems: 3, writing: 3, communication: 3, patientCare: 3 }, debt: 4000, desc: 'Broad basics, moderate loan.' },
  bachelor: { name: "Bachelor's degree", skills: { analysis: 4, programming: 4, writing: 4, design: 3, communication: 4, accounting: 3, medicine: 3 }, debt: 9000, desc: 'Most skills, biggest student loan.' },
};

export const STRENGTHS: Record<Strength, { name: string; skills: Partial<Record<SkillId, number>>; desc: string; perk: string }> = {
  people: { name: 'People person', skills: { communication: 4, customerService: 3 }, desc: 'Interviews and service come easy.', perk: '+0.05 interview score' },
  numbers: { name: 'Number cruncher', skills: { accounting: 4, analysis: 3 }, desc: 'Spreadsheets feel like home.', perk: 'Finance tasks +5% score' },
  tinkerer: { name: 'Tinkerer', skills: { programming: 3, mechanics: 3, systems: 2 }, desc: 'Takes things apart, puts them back better.', perk: 'Computer repairs are free' },
  caregiver: { name: 'Caregiver', skills: { patientCare: 4, medicine: 2, communication: 1 }, desc: 'Calm under pressure, good with people in need.', perk: 'Health drains slower' },
  creative: { name: 'Creative', skills: { design: 4, writing: 3 }, desc: 'Ideas on demand.', perk: 'Portfolio projects take less energy' },
  hustler: { name: 'Hustler', skills: { sales: 4, negotiation: 3 }, desc: 'Always finding an angle.', perk: 'Gigs and flips pay 10% more' },
};

export const DIFFICULTY: Record<Difficulty, { name: string; costMult: number; payMult: number; eventMult: number; desc: string; singleSave: boolean }> = {
  relaxed: { name: 'Relaxed', costMult: 0.85, payMult: 1.08, eventMult: 0.6, desc: 'Cheaper bills, fewer emergencies.', singleSave: false },
  realistic: { name: 'Realistic', costMult: 1, payMult: 1, eventMult: 1, desc: 'The intended experience.', singleSave: false },
  hardcore: { name: 'Hardcore', costMult: 1.18, payMult: 0.95, eventMult: 1.4, desc: 'One save. Harsher bills and more emergencies.', singleSave: true },
};

export const SCENARIOS: Record<ScenarioId, { name: string; desc: string }> = {
  standard: { name: 'Fresh start', desc: '$150, a shared room and a friend who believes in you.' },
  debt: { name: 'Deep in debt', desc: 'Start with a $14,000 personal loan at 19% APR.' },
  nodegree: { name: 'No degree', desc: 'High school only, no strength bonus, but no student debt.' },
  recession: { name: 'Recession', desc: 'Every field shrinks for the first year. Competition is fierce.' },
  jobloss: { name: 'Sudden job loss', desc: 'You were a Shift Supervisor until this morning. $600 savings, no job.' },
};

// ---------------------------------------------------------------- milestones
export const MONEY_MILESTONES = [1000, 5000, 10000, 25000, 50000, 100000, 1000000, 10000000];
export const MILESTONE_UNLOCKS: Record<number, string> = {
  1000: 'Wallpaper "First Light" and the Savings Starter badge',
  5000: 'Fernleaf invites you to their high-yield savings; window theme "Moss"',
  10000: 'Tickerly Premium (free share trading) and the "Ten Grand" desk plant',
  25000: 'Credit limit raise and the "Harbour Night" wallpaper',
  50000: 'Private banking at Harborline and the "Brass" theme',
  100000: 'The six-figure club: penthouse viewings and the "Aurora" wallpaper',
  1000000: 'Millionaire: acquisitions desk and the "Gold Leaf" theme',
  10000000: 'Ten million: legacy foundation and the "Constellation" wallpaper',
};

export const FOUNDING_CAPITAL = 150000;
export const MAX_GENERATIONS = 5;
export const LEGACY_BONUS_PER_GEN = 0.05; // +5% XP and pay per generation
/** Retirement and inheritance. */
export const LEGACY = {
  /** Retire once you have this much net worth that you earned yourself (no gambling profit, no inheritance)... */
  minEarnedNetWorth: 400000,
  /** ...and have lived at least this many days, */
  minDays: 720,
  /** or at any time from this age, whatever you have. */
  anyAge: 62,
  /** Inheritance tax bands: [upper limit of the band, rate]. */
  taxBands: [[250000, 0], [2000000, 0.2], [Infinity, 0.35]] as [number, number][],
  /** Share of the after-tax estate the heir receives now; the rest pays for your retirement. */
  heirShare: 0.25,
  heirCap: 120000,
  /** Estates at least this large pay the heir's tuition, so they start with no student debt. */
  tuitionFrom: 60000,
};

// ---------------------------------------------------------------- gigs
export const GIGS = [
  { id: 'gig_delivery', name: 'Food delivery run', pay: 34, skill: 'customerService' as SkillId, xp: 140, minStage: 1 },
  { id: 'gig_moving', name: 'Help someone move house', pay: 46, skill: 'mechanics' as SkillId, xp: 140, minStage: 1 },
  { id: 'gig_dogwalk', name: 'Dog walking round', pay: 26, skill: 'customerService' as SkillId, xp: 100, minStage: 1 },
  { id: 'gig_survey', name: 'Street survey shift', pay: 30, skill: 'communication' as SkillId, xp: 140, minStage: 1 },
  { id: 'gig_flyers', name: 'Flyer distribution', pay: 24, skill: 'sales' as SkillId, xp: 110, minStage: 1 },
  { id: 'gig_tutor', name: 'Tutor a student (1h)', pay: 40, skill: 'writing' as SkillId, xp: 160, minStage: 2 },
  { id: 'gig_pcfix', name: 'Fix a neighbour’s laptop', pay: 48, skill: 'systems' as SkillId, xp: 180, minStage: 2 },
  { id: 'gig_books', name: 'Bookkeeping for a corner shop', pay: 55, skill: 'accounting' as SkillId, xp: 200, minStage: 2 },
];
/** Gig pay multiplier after n gigs in the last 7 days. */
export const gigDiminish = (recent: number) => Math.max(0.3, 1 - recent * 0.12);
/** Flip profit multiplier after n flips in the last 7 days. */
export const flipDiminish = (recent: number) => Math.max(0.25, 1 - recent * 0.15);

// ---------------------------------------------------------------- emergencies (per week chance, scaled by difficulty)
export const EMERGENCIES = [
  { id: 'phone', text: 'Your phone screen cracked.', cost: [60, 140], chance: 0.035 },
  { id: 'dentist', text: 'Toothache: emergency dentist visit.', cost: [90, 260], chance: 0.025, insured: 'health' },
  { id: 'laptop', text: 'Your laptop charger died.', cost: [35, 70], chance: 0.03 },
  { id: 'fine', text: 'Parking/transit fine in the mail.', cost: [40, 90], chance: 0.02 },
  { id: 'flu', text: 'You caught the flu. Two days of low energy and meds.', cost: [30, 60], chance: 0.03, insured: 'health' },
  { id: 'burst', text: 'A pipe burst and ruined some of your things.', cost: [120, 400], chance: 0.012, insured: 'home', minQuality: 1 },
  { id: 'car', text: 'Your car needs urgent repairs.', cost: [200, 900], chance: 0.05, insured: 'vehicle', needsCar: true },
  { id: 'family', text: 'A family member needs help with a bill.', cost: [100, 300], chance: 0.012 },
];

// ---------------------------------------------------------------- civic safety nets
export const CIVIC = {
  allowanceWeekly: 60, // job-seeker allowance per week
  allowanceMaxWeeks: 8, // per in-game year
  allowanceMinApps: 2, // applications in the last 7 days
  reliefMinDebt: 400, // overdraft + cards + personal/auto loans
  reliefMaxCash: 300,
  reliefWeeks: 104, // repay over two years
  reliefMinWeekly: 10,
  reliefCreditHit: 35,
  permitStage: 5,
  permitFee: 300,
};

export const LAYOFF_WEEKLY_BASE = 0.0045; // per week, × shrinking market multiplier
