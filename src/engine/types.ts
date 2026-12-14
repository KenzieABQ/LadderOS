import type { BJState, ScratchTicket, Card as PlayingCard } from './casino/games';
// Core data models for the Ladderbound simulation. Everything here is plain JSON so a save is
// just `JSON.stringify(state)`.

export type CareerPath = 'tech' | 'finance' | 'health' | 'creative' | 'engineering' | 'service';

export type SkillId =
  | 'programming'
  | 'systems'
  | 'accounting'
  | 'analysis'
  | 'patientCare'
  | 'medicine'
  | 'design'
  | 'writing'
  | 'engineering'
  | 'mechanics'
  | 'customerService'
  | 'sales'
  | 'management'
  | 'communication'
  | 'negotiation';

export type Difficulty = 'relaxed' | 'realistic' | 'hardcore';
export type Education = 'highschool' | 'trade' | 'college' | 'bachelor';
export type Strength = 'people' | 'numbers' | 'tinkerer' | 'caregiver' | 'creative' | 'hustler';
export type ScenarioId = 'standard' | 'debt' | 'nodegree' | 'recession' | 'jobloss';
export type BankId = 'harborline' | 'fernleaf' | 'granite';
export type Speed = 0 | 1 | 2 | 4;

export interface SkillState {
  level: number;
  xp: number; // xp collected toward the next level
}

export interface Character {
  name: string;
  age: number;
  education: Education;
  strength: Strength;
  health: number; // 0..100
  happiness: number; // 0..100
  reputation: number; // 0..1
  contacts: number; // professional network size
  avatar: number;
}

export interface Company {
  id: string;
  name: string;
  slug: string;
  domain: string;
  path: CareerPath;
  sector: string;
  size: 'small' | 'mid' | 'large';
  ticker?: string;
  city: string;
  founded: number;
  reputation: number; // 0..1, affects pay and competition
  payMult: number;
  tagline: string;
  color: string;
  ceo: string;
  employees: number;
  formStyle: 'quick' | 'standard' | 'full';
  rivalOfPlayer?: boolean;
}

export interface JobTitle {
  id: string;
  title: string;
  path: CareerPath;
  stage: number; // 1..6
  pay: number; // starting value per day (config, tuned)
  main: SkillId;
  secondary: SkillId;
  mainReq: number;
  secondaryReq: number;
  cert?: string; // certificate id required
  project?: boolean; // needs a completed portfolio project
  partTime?: boolean;
  shiftsPerWeek: number;
  keywords: string[];
  dress: number; // clothing tier needed 0..3
  computer?: number; // computer tier needed
  vehicle?: boolean;
  legacy?: number; // only for generation >= n
}

export type BoardId = 'rungs' | 'quickshift' | 'linkwell' | 'company' | 'taskforge';

export interface JobListing {
  id: string;
  titleId: string;
  companyId: string;
  pay: number;
  postedDay: number;
  expiresDay: number;
  board: BoardId;
  competition: number; // c in the hiring formula, 0..0.4
  keywords: string[];
  questions: string[]; // screening question ids
  test?: boolean; // includes a skills test step
  referral?: boolean; // came through a contact
  headhunter?: boolean;
  tutorial?: 'reject' | 'ghost' | 'invite';
}

export type ApplicationStatus =
  | 'pending'
  | 'rejected'
  | 'interview'
  | 'ghosted'
  | 'offer'
  | 'hired'
  | 'declined'
  | 'withdrawn';

export interface Application {
  id: string;
  listingId: string;
  day: number;
  resumeId: string;
  coverLetter: boolean;
  tailoring: number;
  testScore?: number;
  status: ApplicationStatus;
  replyDay: number;
  reason?: string;
}

export interface Interview {
  id: string;
  applicationId: string;
  listingId: string;
  day: number;
  minute: number;
  status: 'scheduled' | 'done' | 'missed' | 'left';
  score?: number;
}

export interface Offer {
  id: string;
  applicationId: string;
  listingId: string;
  pay: number;
  expiresDay: number;
  negotiated: boolean;
  status: 'open' | 'accepted' | 'declined' | 'expired' | 'withdrawn';
}

export interface Job {
  listingId: string;
  titleId: string;
  companyId: string;
  pay: number;
  startDay: number;
  performance: number; // rolling rating 0..1
  shiftsThisWeek: number;
  scoresThisWeek: number[];
  earnedThisWeek: number;
  reviews: number[]; // weekly ratings
  stageStartDay: number;
  warnings: number;
  boss: string;
  projectDone?: boolean;
}

export interface CareerRecord {
  titleId: string;
  companyId: string;
  startDay: number;
  endDay: number;
  reason: string;
  pay: number;
}

export interface Resume {
  id: string;
  name: string;
  summary: number; // index of chosen summary template
  keywords: string[];
  skills: SkillId[];
  createdDay: number;
  updatedDay: number;
}

export type MailFolder = 'inbox' | 'spam' | 'archive' | 'trash' | 'sent' | 'work' | 'bills';

export interface MailAction {
  id: string;
  label: string;
  kind:
    | 'accept_offer'
    | 'decline_offer'
    | 'negotiate'
    | 'join_interview'
    | 'open_url'
    | 'reply'
    | 'story'
    | 'open_app';
  payload?: string;
  tone?: 'primary' | 'danger' | 'normal';
}

export interface MailAttachment {
  name: string;
  kind: FileKind;
  content: string;
  saved?: boolean;
}

export interface Mail {
  id: string;
  from: string;
  fromName: string;
  subject: string;
  body: string;
  day: number;
  minute: number;
  folder: MailFolder;
  read: boolean;
  starred: boolean;
  attachments?: MailAttachment[];
  actions?: MailAction[];
  scam?: boolean;
  spamScore?: number;
  repliedWith?: string;
  meta?: Record<string, string | number>;
  category?: 'job' | 'bill' | 'bank' | 'social' | 'news' | 'promo' | 'system' | 'story' | 'casino';
}

export type FileKind =
  | 'folder'
  | 'text'
  | 'resume'
  | 'payslip'
  | 'cert'
  | 'pdf'
  | 'image'
  | 'exe'
  | 'zip'
  | 'receipt'
  | 'audio'
  | 'sheet';

export interface FileNode {
  id: string;
  name: string;
  parent: string; // folder id ('root' for top level)
  kind: FileKind;
  content?: string;
  created: number;
  size: number; // KB
  trashedFrom?: string;
  meta?: Record<string, string | number>;
  system?: boolean; // cannot be deleted
}

export interface BankAccount {
  id: string;
  bank: BankId;
  type: 'checking' | 'savings';
  name: string;
  balance: number;
  opened: number;
  number: string;
}

export interface Transaction {
  id: string;
  accountId: string;
  day: number;
  amount: number;
  desc: string;
  category: TxCategory;
  balance: number;
}

export type TxCategory =
  | 'income'
  | 'tax'
  | 'rent'
  | 'food'
  | 'transport'
  | 'utilities'
  | 'shopping'
  | 'education'
  | 'fees'
  | 'interest'
  | 'loan'
  | 'transfer'
  | 'investing'
  | 'gambling'
  | 'health'
  | 'insurance'
  | 'business'
  | 'other';

export interface Loan {
  id: string;
  bank: BankId | 'gov';
  kind: 'personal' | 'student' | 'mortgage' | 'auto' | 'business';
  principal: number;
  balance: number;
  apr: number;
  weeklyPayment: number;
  startDay: number;
  missed: number;
}

export interface CreditCard {
  id: string;
  bank: BankId;
  limit: number;
  balance: number;
  apr: number;
  name: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  target: number;
  accountId: string;
  created?: number;
  rewarded?: boolean;
}

export interface Budget {
  category: TxCategory;
  weeklyLimit: number;
}

export interface Asset {
  symbol: string;
  name: string;
  kind: 'stock' | 'fund' | 'bond' | 'coin';
  companyId?: string;
  price: number;
  history: number[]; // daily closes, newest last, capped
  vol: number; // daily volatility
  drift: number; // daily drift
  dividend: number; // yearly yield
  path?: CareerPath;
}

export interface Holding {
  symbol: string;
  qty: number;
  cost: number; // total cost basis
}

export interface Course {
  id: string;
  platform: 'learnloft' | 'apex' | 'campus';
  title: string;
  skill: SkillId;
  sessions: number;
  minDays: number;
  cost: number;
  xpPerSession: number;
  cert?: string;
  stage: number;
  exam?: boolean;
  path?: CareerPath;
}

export interface Enrollment {
  courseId: string;
  startedDay: number;
  sessionsDone: number;
  lastSessionDay: number;
  completed: boolean;
  examScore?: number;
}

export interface Item {
  id: string;
  catalogId: string;
  name: string;
  category: ItemCategory;
  tier: number;
  condition: number; // 0..1
  value: number;
  boughtFor: number;
  boughtDay: number;
  listed?: number; // asking price on marketplace
  broken?: boolean;
}

export type ItemCategory =
  | 'clothing'
  | 'computer'
  | 'equipment'
  | 'furniture'
  | 'collectible'
  | 'electronics'
  | 'decor'
  | 'part';

export interface Delivery {
  id: string;
  itemName: string;
  catalogId: string;
  seller: string;
  orderDay: number;
  etaDay: number;
  status: 'ordered' | 'shipped' | 'out' | 'delivered' | 'lost' | 'wrong' | 'refunded';
  price: number;
  scam?: boolean;
  wrongItem?: string;
  tier: number;
  category: ItemCategory;
  dispute?: 'open' | 'won' | 'lost';
  protected?: boolean;
}

export interface Housing {
  id: string;
  rent: number; // weekly
  owned: boolean;
  value?: number;
  mortgageId?: string;
}

export interface Computer {
  cpu: number; // tiers 0..4
  ram: number;
  storage: number;
  gpu: number;
  malware: number; // 0..100 slows down
  junk: number; // MB of clutter
  installed: string[]; // software center apps
}

export interface Vehicle {
  id: string;
  name: string;
  value: number;
  condition: number;
  weeklyCost: number;
}

export interface CasinoPending {
  bj?: { site: string; state: BJState; fromBonus: number };
  kite?: { site: string; stake: number; fromBonus: number; fall: number; auto: number | null };
  scratch?: { site: string; ticket: ScratchTicket; stake: number; fromBonus: number };
  /** Mines: the field is decided at the start; `opened` lists safe tiles found so far. */
  mines?: { site: string; stake: number; fromBonus: number; count: number; field: number[]; opened: number[] };
  /** Hi-Lo: the card on the table, the running multiplier and the cards seen this round. */
  hilo?: { site: string; stake: number; fromBonus: number; card: PlayingCard; mult: number; guesses: number; trail: { card: PlayingCard; guess: 'higher' | 'lower' | 'skip' }[] };
}

export interface CasinoAccount {
  username: string;
  wallet: number;
  bonus: number; // locked bonus balance
  wagerLeft: number; // wagering requirement remaining
  pending: { amount: number; day: number }[];
  history: { day: number; game: string; stake: number; payout: number }[];
  deposited: number;
  withdrawn: number;
}

export interface NewsItem {
  id: string;
  day: number;
  headline: string;
  body: string;
  category: 'markets' | 'business' | 'jobs' | 'tech' | 'local' | 'sports' | 'world';
  companyId?: string;
  path?: CareerPath;
  symbol?: string;
  effect?: number; // price shock applied
}

export interface ScheduledEvent {
  id: string;
  day: number;
  minute: number;
  type: string;
  payload: Record<string, string | number>;
}

export interface Goal {
  id: string;
  text: string;
  kind: string;
  target: number;
  progress: number;
  reward: number;
  done: boolean;
  claimed: boolean;
  scope: 'daily' | 'weekly' | 'season' | 'story';
  xpSkill?: SkillId;
}

export interface Npc {
  id: string;
  name: string;
  role: 'friend' | 'boss' | 'mentor' | 'rival' | 'landlord' | 'recruiter' | 'support';
  relationship: number; // -100..100
  story: number; // storyline step
  nextBeatDay: number;
  avatar: string;
  netWorth?: number;
  lastBeat?: number;
}

export interface ChatMessage {
  from: 'me' | string;
  text: string;
  day: number;
  minute: number;
  choices?: { id: string; label: string }[];
  chosen?: string;
}

export interface Thread {
  npcId: string;
  messages: ChatMessage[];
  unread: number;
}

export interface Business {
  id: string;
  name: string;
  path: CareerPath;
  founded: number;
  cash: number;
  quality: number; // 0..1 product quality
  price: number; // relative 0.6..1.6
  marketing: number; // weekly spend
  staff: { role: string; salary: number; skill: number }[];
  customers: number;
  reputation: number;
  revenueHistory: number[]; // weekly revenue
  profitHistory: number[];
  acquired?: boolean;
  valuation: number;
}

export interface Contract {
  id: string;
  title: string;
  client: string; // company id
  skill: SkillId;
  req: number;
  sessions: number;
  done: number;
  pay: number;
  deadlineDay: number;
  status: 'open' | 'active' | 'done' | 'failed';
}

export interface Settings {
  theme: string;
  accent: string;
  wallpaper: string;
  hideGambling: boolean;
  sound: boolean;
  volume: number;
  clock24: boolean;
  reduceMotion: boolean;
}

export interface Stats {
  /** Money received as an inheritance: it never counts toward milestones or stages. */
  inherited?: number;
  /** Money other players sent you minus money you sent them in an online match. */
  giftsNet?: number;
  totalEarned: number;
  totalTax: number;
  shifts: number;
  applications: number;
  interviews: number;
  offers: number;
  rejections: number;
  gigs: number;
  gigLog: number[]; // days of recent gigs (for diminishing returns)
  flipLog: number[];
  coursesDone: number;
  wagered: number;
  gamblingNet: number;
  gamblingNetToday: number;
  stakedToday: number;
  /** Casino rounds played, and rounds since the last reality check. */
  casinoRounds?: number;
  roundsSinceCheck?: number;
  maxNetWorth: number;
  scamsAvoided: number;
  scamsLost: number;
  emergencies: number;
  promotions: number;
  layoffs: number;
  investedProfit: number;
  businessIncome: number;
  daysPlayed: number;
  minutesPlayed: number;
  allowanceClaims?: number;
}

export interface SiteAccount {
  username: string;
  password: string;
  created: number;
  locked?: boolean;
  resetCode?: string;
}

export interface BrowserState {
  history: { url: string; title: string; day: number }[];
  bookmarks: { url: string; title: string }[];
  downloads: { name: string; url: string; day: number; fileId?: string; bad?: boolean }[];
  savedPasswords: Record<string, { username: string; password: string }>;
}

export interface GameState {
  version: number;
  seed: number;
  rng: number;
  created: number; // real timestamp (only used for save list)
  difficulty: Difficulty;
  scenario: ScenarioId;
  generation: number;
  legacyBonus: number;
  character: Character;
  time: { day: number; minute: number };
  energy: number;
  skills: Record<SkillId, SkillState>;
  // careers
  job: Job | null;
  career: CareerRecord[];
  stageDays: Record<number, number>; // days worked at each stage
  stageReached: Record<number, number>; // first day stage reached
  listings: JobListing[];
  applications: Application[];
  interviews: Interview[];
  offers: Offer[];
  resumes: Resume[];
  certificates: string[];
  projects: number; // completed portfolio projects
  contracts: Contract[];
  // communication
  mail: Mail[];
  threads: Thread[];
  npcs: Npc[];
  // files
  files: FileNode[];
  // money
  accounts: BankAccount[];
  transactions: Transaction[];
  loans: Loan[];
  cards: CreditCard[];
  savingsGoals: SavingsGoal[];
  budgets: Budget[];
  creditScore: number;
  primaryAccount: string;
  holdings: Holding[];
  assets: Asset[];
  // life
  housing: Housing;
  foodPlan: 'basic' | 'normal' | 'healthy';
  transport: 'walk' | 'bus' | 'car';
  insurance: { health: boolean; home: boolean; vehicle: boolean };
  computer: Computer;
  vehicle: Vehicle | null;
  items: Item[];
  deliveries: Delivery[];
  enrollments: Enrollment[];
  // world
  companies: Company[];
  boom: Record<CareerPath, number>; // demand multiplier for the season
  news: NewsItem[];
  scheduled: ScheduledEvent[];
  // progression
  goals: Goal[];
  achievements: { id: string; day: number }[];
  milestones: { amount: number; day: number }[];
  netWorthHistory: { day: number; value: number }[];
  stats: Stats;
  mastery: Record<string, { xp: number; rank: number; best: number }>;
  casino: Record<string, CasinoAccount>;
  /** Casino rounds that span several clicks; their stake has already left the wallet. */
  casinoPending?: CasinoPending;
  businesses: Business[];
  siteAccounts: Record<string, SiteAccount>;
  browser: BrowserState;
  settings: Settings;
  tutorial: { active: boolean; step: number };
  flags: Record<string, number | string | boolean>;
  taxYear: { income: number; withheld: number; gains: number; filedYear: number; owed: number; history: { year: number; income: number; tax: number; refund: number; filedDay: number }[] };
  log: { day: number; text: string; kind: string }[];
  notices: Notice[];
  website: Website | null;
  rivals: { id: string; name: string; netWorth: number; growth: number; title: string }[];
  forum: ForumState;
  /** Earlier generations of this family, oldest first. */
  family: FamilyMember[];
  retired?: boolean;
  /** Set when this save plays in an online match (see engine/online.ts and api/online.ts). */
  online?: OnlineLink;
  sleep?: SleepState;
  gig?: GigState;
  gameOver?: string;
}

export interface Notice {
  id: string;
  title: string;
  body: string;
  kind: 'info' | 'good' | 'bad' | 'mail' | 'money' | 'level';
  app?: string;
  arg?: string;
  day: number;
  minute: number;
}

export interface FamilyMember {
  gen: number;
  name: string;
  /** Day of retirement in their own life, and their age then. */
  days: number;
  age: number;
  title: string;
  stage: number;
  netWorth: number;
  estate: number;
  tax: number;
  passedOn: number;
  achievements: number;
  companies: string[];
}

export interface ForumPost {
  id: string;
  thread: string;
  author: string;
  text: string;
  day: number;
  minute: number;
  mine?: boolean;
}

export interface ForumState {
  posts: ForumPost[];
  threads: { id: string; title: string; cat: string; day: number; minute: number }[];
  /** Back-room puzzles solved, by id, with the day solved. */
  solved: Record<string, number>;
}

export interface Website {
  name: string;
  domain: string;
  theme: string;
  headline: string;
  about: string;
  sections: string[];
  shop: boolean;
  published: boolean;
  /** Visitors in the last week. */
  visitors: number;
  /** Items sold, all time. */
  sales: number;
  products: { id: string; name: string; price: number; kind: string; quality: number; sold: number; created: number }[];
  posts: { id: string; title: string; body: string; day: number; quality: number }[];
  revenue: number;
  history: { day: number; visitors: number; revenue: number }[];
  launched?: number;
}

export interface ActionResult {
  ok: boolean;
  message: string;
  data?: Record<string, unknown>;
}

export const ok = (message: string, data?: Record<string, unknown>): ActionResult => ({ ok: true, message, data });
export const fail = (message: string): ActionResult => ({ ok: false, message });

export interface OnlineLink {
  code: string;
  playerId: string;
  name: string;
  roomName: string;
  mode: 'ffa' | 'teams';
  team: string | null;
  /** The race is decided on the score at the end of this in-game day. */
  endDay: number;
  /** scores[d - 1] = match score at the end of day d (the current day holds the live score). */
  scores: number[];
  /** The server has every day before this one. */
  sent: number;
  /** Ids of gifts and referrals already applied, so a retry never pays twice. */
  applied: number[];
}

export interface SleepState {
  /** Alarm time, in minutes after midnight. */
  alarm: number;
  /** Hours of sleep owed. */
  debt: number;
  /** The last night, for the morning summary and Control Centre. */
  last?: { hours: number; quality: number; bed: number; wake: number; energy: number; kind: SleepKind; passedOut: boolean };
}
export type SleepKind = 'ideal' | 'short' | 'exhausted' | 'long' | 'overslept';

export interface GigState {
  /** The day `taken` and `done` belong to. */
  day: number;
  /** Offer ids taken from today's QuickShift board. */
  taken: string[];
  done: number;
  /** A gig whose time and energy are spent but whose task is not finished yet. */
  active?: { offerId: string; gigId: string; seed: string; day: number; client: string };
  /** Recent task scores, newest last: the QuickShift star rating. */
  scores: number[];
}
