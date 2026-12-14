// Every in-game website. Sites never contact the real internet.
import type { GameState } from '../engine/types';
import { lazy } from 'react';
import type { SiteDef } from './types';
import { fmtDate } from '../engine/calendar';
import { PhishSite, PHISH_DOMAINS } from './misc/Phish';
import { CATALOG } from '../config/catalog';
import { COURSES } from '../config/catalog';
import { SKILLS } from '../config/skills';
import { useGame } from '../store/game';
import { titleOf, company } from '../engine/jobs';
import { PATH_NAMES } from '../config/skills';

/** Each site's code loads the first time a page on it opens. */
const load = <K extends string>(loader: () => Promise<Record<K, SiteDef['component']>>, name: K): SiteDef['component'] =>
  lazy(() => loader().then((m) => ({ default: m[name] as SiteDef['component'] })));
const QuarrySite = load(() => import('./quarry/Quarry'), 'QuarrySite');
const HarborlineSite = load(() => import('./banks/Harborline'), 'HarborlineSite');
const FernleafSite = load(() => import('./banks/Fernleaf'), 'FernleafSite');
const GraniteSite = load(() => import('./banks/Granite'), 'GraniteSite');
const DailyLedgerSite = load(() => import('./news/DailyLedger'), 'DailyLedgerSite');
const RungsSite = load(() => import('./jobs/Rungs'), 'RungsSite');
const QuickShiftSite = load(() => import('./jobs/QuickShift'), 'QuickShiftSite');
const LinkwellSite = load(() => import('./jobs/Linkwell'), 'LinkwellSite');
const TaskforgeSite = load(() => import('./jobs/Taskforge'), 'TaskforgeSite');
const CompanySite = load(() => import('./jobs/CompanySite'), 'CompanySite');
const CratefulSite = load(() => import('./shop/Crateful'), 'CratefulSite');
const SwapyardSite = load(() => import('./shop/Swapyard'), 'SwapyardSite');
const NestfindSite = load(() => import('./living/Nestfind'), 'NestfindSite');
const WheelhouseSite = load(() => import('./living/Living'), 'WheelhouseSite');
const ShieldwiseSite = load(() => import('./living/Living'), 'ShieldwiseSite');
const BasketfulSite = load(() => import('./living/Living'), 'BasketfulSite');
const LearnloftSite = load(() => import('./learn/Learnloft'), 'LearnloftSite');
const ApexSite = load(() => import('./learn/Apex'), 'ApexSite');
const CampusSite = load(() => import('./learn/Apex'), 'CampusSite');
const TickerlySite = load(() => import('./invest/Tickerly'), 'TickerlySite');
const CoinCoveSite = load(() => import('./invest/Tickerly'), 'CoinCoveSite');
const CivicSite = load(() => import('./gov/Civic'), 'CivicSite');
const GildedGullSite = load(() => import('./casino/GildedGull'), 'GildedGullSite');
const TallwindSite = load(() => import('./casino/Tallwind'), 'TallwindSite');
const LadderLeagueSite = load(() => import('./league/LadderLeague'), 'LadderLeagueSite');
const LadderboardsSite = load(() => import('./forum/Ladderboards'), 'LadderboardsSite');
const BackroomSite = load(() => import('./forum/Ladderboards'), 'BackroomSite');
const PlayerSite = load(() => import('./player/PlayerSite'), 'PlayerSite');

export const SITES: SiteDef[] = [
  {
    domain: 'quarry.com',
    name: 'Quarry',
    icon: { bg: '#1a8cff', fg: '#fff', mark: 'q' },
    desc: 'Search every site in Port Halden.',
    keywords: 'search engine find web',
    searchable: true,
    title: (p) => (p.startsWith('/search') || p.startsWith('/news') ? 'Quarry search' : 'Quarry'),
    pages: [{ path: '/about', title: 'About Quarry', desc: 'How Quarry ranks results.' }],
    component: QuarrySite,
  },
  {
    domain: 'harborline.bank',
    name: 'Harborline Bank',
    icon: { bg: '#1d4e89', fg: '#fff', mark: 'H' },
    desc: 'Everyday checking, savings goals, personal loans and cards. Branches in every district since 1891.',
    keywords: 'bank banking checking savings loan loans credit card money account statements transfer',
    searchable: true,
    title: (p) => (p.startsWith('/account') ? 'Harborline Online Banking' : p === '/terms' ? 'Terms and conditions | Harborline' : 'Harborline Bank'),
    pages: [
      { path: '/account', title: 'Online banking', desc: 'Sign in to see balances and statements.' },
      { path: '/loans', title: 'Personal loans', desc: 'Rates from 11% APR.', keywords: 'loan borrow' },
      { path: '/rates', title: 'Rates & fees', desc: 'Monthly fee, overdraft and transfer fees.', keywords: 'fee fees overdraft' },
      { path: '/terms', title: 'Terms and conditions', desc: 'The full account terms.', keywords: 'terms conditions legal' },
      { path: '/help', title: 'Help & fraud', desc: 'Disputes and fraud reports.', keywords: 'fraud dispute scam help' },
    ],
    component: HarborlineSite,
  },
  {
    domain: 'fernleaf.money',
    name: 'Fernleaf',
    icon: { bg: '#1f9d6b', fg: '#fff', mark: 'f' },
    desc: 'The no-fee bank in your pocket. 3.6% savings, pots and instant insights.',
    keywords: 'bank savings interest no fee app online account pots budget money',
    searchable: true,
    title: (p) => (p.startsWith('/app') ? 'Fernleaf app' : 'Fernleaf — money that grows'),
    pages: [
      { path: '/signup', title: 'Open an account', desc: 'Two minutes, no branch visit.' },
      { path: '/pricing', title: 'Pricing', desc: 'No monthly fee, free transfers.' },
      { path: '/legal', title: 'Legal', desc: 'Terms, including interest conditions.', keywords: 'terms legal clause' },
    ],
    component: FernleafSite,
  },
  {
    domain: 'granitepeak.coop',
    name: 'Granite Peak Credit Union',
    icon: { bg: '#7a4a2a', fg: '#fff', mark: 'G' },
    desc: 'Member-owned credit union with the lowest loan rates in Port Halden. Membership requires employment.',
    keywords: 'credit union bank loan loans low rate member savings dividend co-op',
    searchable: true,
    title: () => 'Granite Peak Credit Union',
    pages: [
      { path: '/join', title: 'Become a member', desc: 'Join if you work in Port Halden.' },
      { path: '/rates', title: 'Member rates', desc: 'Loans from 7.5% APR.', keywords: 'loan rate' },
      { path: '/bylaws', title: 'Bylaws', desc: 'How the credit union is run.', keywords: 'bylaws dividend rules' },
    ],
    component: GraniteSite,
  },
  {
    domain: 'dailyledger.news',
    name: 'The Daily Ledger',
    icon: { bg: '#111', fg: '#fff', mark: 'L' },
    desc: 'Port Halden’s newspaper: business, markets, jobs and local news.',
    keywords: 'news newspaper markets stocks business jobs local headlines economy',
    searchable: true,
    title: (p) => (p.startsWith('/article') ? 'The Daily Ledger — article' : p === '/markets' ? 'Market data | The Daily Ledger' : 'The Daily Ledger'),
    pages: [
      { path: '/section/jobs', title: 'Jobs news', desc: 'Hiring booms and layoffs.', keywords: 'jobs hiring layoffs' },
      { path: '/section/markets', title: 'Markets', desc: 'Stocks, funds and coins.', keywords: 'stocks market shares' },
      { path: '/markets', title: 'Market data', desc: 'Prices for every listed asset.', keywords: 'prices data stocks' },
    ],
    component: DailyLedgerSite,
  },
  {
    domain: 'rungs.jobs',
    name: 'Rungs',
    icon: { bg: '#0d6b4f', fg: '#f5c033', mark: 'r' },
    desc: 'Port Halden’s largest job board. Entry jobs to executive roles, salary guide and career advice.',
    keywords: 'jobs job board hiring work career apply vacancies employment resume salary',
    searchable: true,
    title: (p) => (p.startsWith('/job/') ? 'Job details | Rungs' : p.startsWith('/apply') ? 'Apply | Rungs' : p === '/applications' ? 'My applications | Rungs' : 'Rungs: find the next rung'),
    pages: [
      { path: '/jobs', title: 'Browse all jobs', desc: 'Filter by field, level and job type.', keywords: 'search find' },
      { path: '/applications', title: 'My applications', desc: 'Track replies, interviews and offers.' },
      { path: '/salaries', title: 'Salary guide', desc: 'Typical pay for every job title.', keywords: 'pay salary wage' },
      { path: '/advice', title: 'Career advice', desc: 'Resumes, interviews and promotions.', keywords: 'tips interview resume' },
    ],
    component: RungsSite,
  },
  {
    domain: 'quickshift.work',
    name: 'QuickShift',
    icon: { bg: '#6d28d9', fg: '#ffd43b', mark: 'Q' },
    desc: 'Same-day gigs paid instantly, plus part-time shifts. Delivery, moving, dog walking and more.',
    keywords: 'gig gigs cash today quick money part-time shifts delivery side hustle',
    searchable: true,
    title: () => 'QuickShift — gigs paid today',
    pages: [
      { path: '/shifts', title: 'Part-time shifts', desc: 'Entry and part-time jobs with one-tap apply.', keywords: 'part-time' },
      { path: '/earnings', title: 'Your earnings', desc: 'Every gig you have done.' },
    ],
    component: QuickShiftSite,
  },
  {
    domain: 'linkwell.net',
    name: 'Linkwell',
    icon: { bg: '#2643c4', fg: '#fff', mark: 'lw' },
    desc: 'The professional network for Port Halden. Referrals, headhunted roles and your career profile.',
    keywords: 'network professional profile referral recruiter headhunter connections leaderboard',
    searchable: true,
    title: () => 'Linkwell',
    pages: [
      { path: '/jobs', title: 'Network jobs', desc: 'Referral and headhunted roles.' },
      { path: '/leaderboard', title: 'Leaderboard', desc: 'Net worth rankings.', keywords: 'rank rival' },
    ],
    component: LinkwellSite,
  },
  {
    domain: 'taskforge.io',
    name: 'Taskforge',
    icon: { bg: '#0f172a', fg: '#a3e635', mark: 't' },
    desc: 'Freelance contracts for programmers, designers, writers, bookkeepers and engineers. Paid on delivery.',
    keywords: 'freelance contract contracts side work remote projects clients',
    searchable: true,
    title: () => 'Taskforge — freelance work',
    pages: [{ path: '/my', title: 'My contracts', desc: 'Active and finished contracts.' }],
    component: TaskforgeSite,
  },
  {
    domain: 'crateful.shop',
    name: 'Crateful',
    icon: { bg: '#e8590c', fg: '#fff', mark: 'c' },
    desc: 'New clothes, computers, PC parts, work gear and home goods. Free delivery in 1 to 3 days.',
    keywords: 'shop store buy new clothes suit outfit computer laptop pc parts ram ssd gpu headset webcam desk chair furniture decor plant lamp delivery order',
    searchable: true,
    title: (p) => (p.startsWith('/product') ? 'Crateful: product' : p === '/orders' ? 'Your orders | Crateful' : 'Crateful — everything, delivered'),
    pages: [
      { path: '/dept/clothing', title: 'Workwear', desc: 'Outfits for interviews and offices.', keywords: 'suit clothes dress outfit' },
      { path: '/dept/computers', title: 'Computers', desc: 'Laptops and desktops.', keywords: 'laptop computer pc' },
      { path: '/orders', title: 'Your orders', desc: 'Track deliveries.', keywords: 'order tracking delivery' },
      { path: '/support', title: 'Customer support', desc: 'Wrong item? Refunds here.', keywords: 'refund wrong item help support' },
    ],
    component: CratefulSite,
  },
  {
    domain: 'swapyard.com',
    name: 'Swapyard',
    icon: { bg: '#0f766e', fg: '#facc15', mark: 'S' },
    desc: 'Buy and sell second-hand: collectibles, gear and bargains. Auctions, offers and buyer protection.',
    keywords: 'marketplace second hand used buy sell flip auction bid collectible vintage camera console vinyl watch bike synthesizer bargain',
    searchable: true,
    title: (p) => (p.startsWith('/item') ? 'Swapyard listing' : p === '/sell' ? 'Sell | Swapyard' : 'Swapyard — people selling to people'),
    pages: [
      { path: '/sell', title: 'Sell your stuff', desc: 'List what you own.', keywords: 'sell' },
      { path: '/orders', title: 'My orders & disputes', desc: 'Track purchases and open disputes.', keywords: 'dispute scam order' },
      { path: '/safety', title: 'Stay safe', desc: 'How to spot scams.', keywords: 'scam fraud safety' },
      { path: '/terms', title: 'Terms of use', desc: 'Fees, protection and disputes.', keywords: 'terms rules' },
    ],
    component: SwapyardSite,
  },
  {
    domain: 'nestfind.homes',
    name: 'Nestfind',
    icon: { bg: '#c2410c', fg: '#fff', mark: 'n' },
    desc: 'Homes to rent and buy across Port Halden: shared rooms to penthouse lofts, mortgages explained.',
    keywords: 'home homes housing rent apartment flat studio room move moving buy house mortgage property real estate landlord',
    searchable: true,
    title: (p) => (p === '/my-home' ? 'My home | Nestfind' : p.startsWith('/listing') ? 'Nestfind listing' : 'Nestfind'),
    pages: [
      { path: '/rent', title: 'Homes to rent', desc: 'From $90 a week.', keywords: 'rent apartment' },
      { path: '/buy', title: 'Homes for sale', desc: 'Condos, townhouses and villas.', keywords: 'buy mortgage house' },
      { path: '/my-home', title: 'My home', desc: 'Your weekly living costs.', keywords: 'costs bills' },
    ],
    component: NestfindSite,
  },
  {
    domain: 'wheelhouse.cars',
    name: 'Wheelhouse Motors',
    icon: { bg: '#111827', fg: '#dc2626', mark: 'W' },
    desc: 'Scooters, used hatchbacks and new electric cars. Cash or finance. Honest running-cost numbers.',
    keywords: 'car cars vehicle scooter buy finance dealer motors drive commute auto',
    searchable: true,
    title: () => 'Wheelhouse Motors',
    pages: [{ path: '/compare', title: 'Car or transit?', desc: 'Compare commuting costs.', keywords: 'transit bus commute' }, { path: '/garage', title: 'My garage', desc: 'Sell your vehicle.', keywords: 'sell' }],
    component: WheelhouseSite,
  },
  {
    domain: 'shieldwise.co',
    name: 'Shieldwise Insurance',
    icon: { bg: '#4338ca', fg: '#fff', mark: 'S' },
    desc: 'Health, contents and vehicle cover. Weekly premiums, cancel any time.',
    keywords: 'insurance cover health home contents vehicle car claim emergency dentist',
    searchable: true,
    title: () => 'Shieldwise Insurance',
    pages: [{ path: '/claims', title: 'Claims', desc: 'Your claims history.', keywords: 'claim' }],
    component: ShieldwiseSite,
  },
  {
    domain: 'basketful.market',
    name: 'Basketful',
    icon: { bg: '#15803d', fg: '#fff', mark: 'b' },
    desc: 'Weekly grocery plans: basic, balanced or fresh and healthy. Recipes included.',
    keywords: 'food groceries grocery meal plan healthy eat recipes cooking supermarket',
    searchable: true,
    title: () => 'Basketful groceries',
    pages: [{ path: '/recipes', title: 'Recipes', desc: 'Cook with this week’s box.', keywords: 'recipe cook' }],
    component: BasketfulSite,
  },
  {
    domain: 'learnloft.edu',
    name: 'Learnloft',
    icon: { bg: '#7c3aed', fg: '#fff', mark: 'L' },
    desc: 'Self-paced skill courses: programming, accounting, design, patient care, management and more.',
    keywords: 'course courses learn learning study skills class online education training programming accounting design writing management',
    searchable: true,
    title: (p) => (p.startsWith('/course/') ? 'Learnloft course' : p === '/my' ? 'My learning | Learnloft' : 'Learnloft'),
    pages: [{ path: '/courses', title: 'All courses', desc: 'Browse the catalog.', keywords: 'catalog' }, { path: '/my', title: 'My learning', desc: 'Continue your courses.', keywords: 'study' }],
    component: LearnloftSite,
  },
  {
    domain: 'apexcert.org',
    name: 'Apex Certification Institute',
    icon: { bg: '#0c4a6e', fg: '#ca8a04', mark: 'A' },
    desc: 'Professional licences and certificates by exam: nursing, electrical, accounting, cloud, management.',
    keywords: 'certificate certification licence license exam nursing electrical accountant cloud it support credential',
    searchable: true,
    title: () => 'Apex Certification Institute',
    pages: [{ path: '/my', title: 'My candidacy', desc: 'Exams and credentials.', keywords: 'exam' }, { path: '/verify', title: 'Verify a credential', desc: 'Check certificates.', keywords: 'verify' }],
    component: ApexSite,
  },
  {
    domain: 'campusonline.edu',
    name: 'Campus Online School of Business',
    icon: { bg: '#7f1d1d', fg: '#fff', mark: 'C' },
    desc: 'The Executive MBA for senior leaders. 24 sessions and a capstone.',
    keywords: 'mba executive business school degree leadership university',
    searchable: true,
    title: () => 'Campus Online — Executive MBA',
    pages: [{ path: '/admissions', title: 'Admissions', desc: 'Apply to the Executive MBA.', keywords: 'apply' }],
    component: CampusSite,
  },
  {
    domain: 'tickerly.com',
    name: 'Tickerly',
    icon: { bg: '#0b3b2e', fg: '#22c55e', mark: 't' },
    desc: 'Invest in Port Halden shares, index funds and bonds from $1.',
    keywords: 'invest investing stocks shares index fund funds bonds broker brokerage portfolio market dividends',
    searchable: true,
    title: (p) => (p.startsWith('/stock/') ? `${p.split('/')[2]} | Tickerly` : 'Tickerly'),
    pages: [
      { path: '/markets', title: 'Markets', desc: 'Every share, fund and bond.', keywords: 'stocks prices' },
      { path: '/portfolio', title: 'Portfolio', desc: 'Your holdings.', keywords: 'holdings' },
      { path: '/learn', title: 'Investing basics', desc: 'Index funds, fees, crashes and taxes.', keywords: 'learn guide' },
    ],
    component: TickerlySite,
  },
  {
    domain: 'coincove.io',
    name: 'CoinCove',
    icon: { bg: '#0d0a1a', fg: '#a855f7', mark: 'C' },
    desc: 'Trade Glimmer, Driftcoin, Moonshard and more. Extremely volatile.',
    keywords: 'coin coins crypto cryptocurrency wallet trade glimmer driftcoin pebblecash moonshard tidal',
    searchable: true,
    title: (p) => (p.startsWith('/coin/') ? `${p.split('/')[2]} | CoinCove` : 'CoinCove'),
    pages: [{ path: '/learn', title: 'The risks', desc: 'Read before you buy.', keywords: 'risk' }],
    component: CoinCoveSite,
  },
  {
    domain: 'gildedgull.bet',
    name: 'Gilded Gull Casino',
    icon: { bg: '#0a1f1b', fg: '#d4af37', mark: 'G' },
    desc: 'Slots, blackjack, roulette, baccarat, keno, a money wheel and scratch cards on Pier 4. Play money only; every game shows its exact odds.',
    keywords: 'casino gamble gambling slots slot machine blackjack 21 roulette baccarat keno wheel scratch cards lottery bet play money',
    searchable: true,
    gambling: true,
    title: (p) => ({ '/slots': 'Harbour Reels', '/blackjack': 'Gull 21', '/roulette': 'Double-Zero Wheel', '/baccarat': 'Gull Baccarat', '/keno': 'Harbour Keno', '/wheel': "Captain's Wheel", '/scratch': 'Scratch Gulls', '/cashier': 'Wallet', '/promotions': 'Promotions', '/signin': 'Sign in', '/rules': 'Odds & rules', '/limits': 'Play safe', '/terms': 'Terms' }[p] ?? 'Casino lobby') + ' | Gilded Gull',
    pages: [
      { path: '/rules', title: 'Odds & rules', desc: 'Exact return to player for every game.', keywords: 'odds rtp house edge' },
      { path: '/limits', title: 'Play safe', desc: 'Limits, breaks and your lifetime result.', keywords: 'limits break responsible' },
      { path: '/terms', title: 'Terms of play', desc: 'Bonus wagering rules and more.', keywords: 'bonus wagering terms' },
      { path: '/promotions', title: 'Promotions', desc: 'The welcome offer and what it really costs.', keywords: 'bonus promotion welcome offer' },
      { path: '/keno', title: 'Harbour Keno', desc: 'Pick up to ten of forty numbers.', keywords: 'keno lottery numbers' },
      { path: '/baccarat', title: 'Gull Baccarat', desc: 'Player, Banker or Tie.', keywords: 'baccarat punto banco cards' },
    ],
    component: GildedGullSite,
  },
  {
    domain: 'tallwind.bet',
    name: 'Tallwind',
    icon: { bg: '#0a1028', fg: '#38bdf8', mark: 'T' },
    desc: 'Instant games: Kite, Mines, Dice, Pegfall, Limbo and Hi-Lo. Play money only, formulas published.',
    keywords: 'casino gamble gambling crash kite mines dice pegfall plinko limbo hilo hi-lo instant games bet play money',
    searchable: true,
    gambling: true,
    title: (p) => ({ '/kite': 'Kite', '/dice': 'Dice', '/pegfall': 'Pegfall', '/mines': 'Mines', '/limbo': 'Limbo', '/hilo': 'Hi-Lo', '/wallet': 'Wallet', '/signin': 'Sign in', '/fair': 'How the odds work', '/limits': 'Limits', '/terms': 'Terms' }[p] ?? 'Originals lobby') + ' | Tallwind',
    pages: [
      { path: '/fair', title: 'How the odds work', desc: 'The maths behind every game.', keywords: 'odds rtp fair' },
      { path: '/mines', title: 'Mines', desc: 'Find gems, dodge mines, cash out any time.', keywords: 'mines gems' },
    ],
    component: TallwindSite,
  },
  {
    domain: 'ladderboards.net',
    name: 'Ladderboards',
    icon: { bg: '#f08c2e', fg: '#ffffff', mark: 'Lb' },
    desc: 'Port Halden’s community forum: career tips, money questions, scam warnings and a net worth leaderboard.',
    keywords: 'forum community tips advice help questions leaderboard ranking net worth rival discussion board promotion negotiate scam',
    searchable: true,
    title: (p) => (p === '/leaderboard' ? 'Leaderboard | Ladderboards' : p.startsWith('/t/') ? 'Thread | Ladderboards' : 'Ladderboards'),
    pages: [
      { path: '/leaderboard', title: 'Net worth leaderboard', desc: 'See where you rank.', keywords: 'ranking rival' },
      { path: '/c/careers', title: 'Careers and skills', desc: 'Promotions, certificates, interviews.', keywords: 'promotion certificate interview' },
      { path: '/c/market', title: 'Marketplace', desc: 'Deals, scams and disputes.', keywords: 'scam swapyard haggle' },
    ],
    component: LadderboardsSite,
  },
  {
    domain: 'ladderleague.live',
    name: 'Ladder League',
    icon: { bg: '#ffd23f', fg: '#0f1b2d', mark: 'LL' },
    desc: 'Online matches: live standings, the race chart, match chat, team transfers and job referrals between players.',
    keywords: 'online match multiplayer competitive race versus friends players leaderboard standings team teams chat referral gift send money league score',
    searchable: true,
    title: (p) => (p === '/match' ? 'My match | Ladder League' : p.startsWith('/m/') ? `Match ${p.slice(3).toUpperCase()} | Ladder League` : p === '/rules' ? 'Scoring | Ladder League' : 'Ladder League'),
    pages: [
      { path: '/match', title: 'My match', desc: 'Standings, chat and helping teammates.', keywords: 'standings chat team' },
      { path: '/rules', title: 'Scoring and rules', desc: 'How the match score is counted.', keywords: 'score rules fair' },
    ],
    component: LadderLeagueSite,
  },
  {
    domain: 'backroom.ladderboards.net',
    name: 'Back room',
    icon: { bg: '#0d0f0c', fg: '#7cf05a', mark: '>_' },
    desc: 'A closed board.',
    keywords: 'backroom back room hidden',
    searchable: false,
    discoverable: (g) => !!g.flags.foundBackroom,
    title: () => 'back room',
    component: BackroomSite,
  },
  {
    domain: 'civic.gov.ph',
    name: 'Civic Portal',
    icon: { bg: '#1e3a8a', fg: '#fbbf24', mark: 'C' },
    desc: 'City of Port Halden services: income tax, job-seeker allowance, debt relief, transit, permits and records.',
    keywords: 'government city tax taxes return refund allowance benefits unemployment debt relief help transit bus pass permit business registry fines records',
    searchable: true,
    title: (p) => (p === '/tax' ? 'Income tax | Civic Portal' : 'Civic Portal'),
    pages: [
      { path: '/tax', title: 'Income tax', desc: 'File your yearly return.', keywords: 'tax return refund' },
      { path: '/allowance', title: 'Job-seeker allowance', desc: 'Weekly help between jobs.', keywords: 'unemployment benefit' },
      { path: '/relief', title: 'Debt relief plan', desc: '0% plan for problem debt.', keywords: 'debt help overdraft' },
      { path: '/transit', title: 'Transit & commuting', desc: 'Transit pass.', keywords: 'bus pass commute' },
    ],
    component: CivicSite,
  },
  ...PHISH_DOMAINS.map((d): SiteDef => ({
    domain: d,
    name: 'Account verification',
    icon: { bg: '#999', fg: '#fff', mark: '!' },
    desc: '',
    keywords: '',
    searchable: false,
    component: PhishSite,
  })),
];

const BY_DOMAIN = new Map(SITES.map((s) => [s.domain, s]));
const companySites = new Map<string, SiteDef>();
export function siteFor(domain: string): SiteDef | undefined {
  const fixed = BY_DOMAIN.get(domain);
  if (fixed) return fixed;
  // every generated employer has a website
  const g = useGame.getState().game;
  if (g?.website && g.website.domain === domain) return playerSiteDef(g.website);
  const c = g?.companies.find((x) => x.domain === domain);
  if (!c) return undefined;
  let def = companySites.get(domain);
  if (!def || def.name !== c.name) {
    def = { domain, name: c.name, icon: { bg: c.color, fg: '#fff', mark: c.name[0] }, desc: `${c.tagline} ${c.sector}, ${c.city}.`, keywords: `${c.sector} ${PATH_NAMES[c.path]} careers jobs company`, searchable: true, title: (p) => (p.startsWith('/careers') ? `Careers | ${c.name}` : c.name), component: CompanySite };
    companySites.set(domain, def);
  }
  return def;
}

/** Company websites, for search. */
function companySiteList(g: GameState): SiteDef[] {
  return g.companies.map((c) => siteFor(c.domain)).filter((x): x is SiteDef => !!x);
}

/** Later phases add more sites here (jobs boards, shops…). */
export function registerSites(list: SiteDef[]) {
  for (const s of list) {
    if (BY_DOMAIN.has(s.domain)) continue;
    SITES.push(s);
    BY_DOMAIN.set(s.domain, s);
  }
}

export interface SearchResult {
  kind: 'site' | 'page' | 'news' | 'ad' | 'extra';
  url: string;
  title: string;
  desc: string;
  meta?: string;
  links?: { url: string; title: string }[];
  score: number;
}

/** Other result providers (e.g. job listings) can plug in here. */
export const searchProviders: ((g: GameState, tokens: string[]) => SearchResult[])[] = [];

const tokenize = (q: string) => q.toLowerCase().split(/[^a-z0-9$.]+/).filter((t) => t.length > 1);

function scoreText(tokens: string[], fields: [string, number][]) {
  let score = 0;
  let hits = 0;
  for (const t of tokens) {
    let best = 0;
    for (const [text, w] of fields) {
      const lower = text.toLowerCase();
      if (lower.includes(t)) best = Math.max(best, w * (new RegExp(`\\b${t.replace(/[.$]/g, '\\$&')}`).test(lower) ? 1 : 0.5));
    }
    if (best > 0) hits++;
    score += best;
  }
  // reward matching every word
  return hits === 0 ? 0 : score * (hits / tokens.length);
}

// products, courses and investments show up in search too
searchProviders.push((_g, tokens) => {
  const out: SearchResult[] = [];
  for (const c of CATALOG) {
    const sc = scoreText(tokens, [[c.name, 4], [c.desc, 1.5], [c.category, 2], [c.effect ?? '', 1]]);
    if (sc >= 3) out.push({ kind: 'extra', url: 'crateful.shop/product/' + c.id, title: `${c.name} — $${c.price.toLocaleString()} | Crateful`, desc: c.desc, meta: 'Crateful · free delivery', score: sc * 0.7 });
  }
  for (const c of COURSES) {
    const site = c.platform === 'apex' ? 'apexcert.org/cert/' : c.platform === 'campus' ? 'campusonline.edu' : 'learnloft.edu/course/';
    const sc = scoreText(tokens, [[c.title, 4], [SKILLS[c.skill].name, 2.5], [c.platform === 'apex' ? 'certificate certification licence exam' : 'course learn', 1]]);
    if (sc >= 3) out.push({ kind: 'extra', url: site + (c.platform === 'campus' ? '' : c.id), title: `${c.title} | ${c.platform === 'apex' ? 'Apex Certification' : c.platform === 'campus' ? 'Campus Online' : 'Learnloft'}`, desc: `${c.sessions} sessions · $${c.cost.toLocaleString()} · ${SKILLS[c.skill].name}`, score: sc * 0.7 });
  }
  return out;
});

searchProviders.push((g, tokens) => {
  const out: SearchResult[] = [];
  for (const a of g.assets) {
    const sc = scoreText(tokens, [[a.symbol, 6], [a.name, 3]]);
    if (sc >= 3) out.push({ kind: 'extra', url: (a.kind === 'coin' ? 'coincove.io/coin/' : 'tickerly.com/stock/') + a.symbol, title: `${a.symbol}: ${a.name} — $${a.price < 1 ? a.price.toFixed(4) : a.price.toFixed(2)}`, desc: a.kind === 'coin' ? 'Coin price on CoinCove. Highly volatile.' : `Price, chart and dividends on Tickerly.`, meta: a.kind === 'coin' ? 'CoinCove' : 'Tickerly', score: sc * 0.8 });
  }
  return out;
});

let playerDef: SiteDef | null = null;
/** The player's own website (Sitesmith Studio). Found in search once it is published. */
function playerSiteDef(w: NonNullable<GameState['website']>): SiteDef {
  if (!playerDef || playerDef.domain !== w.domain || playerDef.name !== w.name || playerDef.desc !== w.headline) {
    playerDef = { domain: w.domain, name: w.name, icon: { bg: '#ff7a59', fg: '#fff', mark: w.name[0]?.toUpperCase() ?? 'S' }, desc: w.headline, keywords: `${w.name} portfolio personal website blog shop`, searchable: true, title: (p) => (p.startsWith('/blog') ? `Blog | ${w.name}` : p === '/shop' ? `Shop | ${w.name}` : w.name), component: PlayerSite };
  }
  return playerDef;
}

export function visibleSites(g: GameState) {
  const list = SITES.filter((s) => s.searchable && (!s.discoverable || s.discoverable(g)) && !(g.settings.hideGambling && s.gambling));
  if (g.website?.published) list.push(playerSiteDef(g.website));
  return list;
}

const JOB_WORDS = ['job', 'jobs', 'hiring', 'work', 'career', 'careers', 'vacancy', 'vacancies'];

// job listings show up in search results
searchProviders.push((g, tokens) => {
  const out: SearchResult[] = [];
  const wantsJobs = tokens.some((t) => JOB_WORDS.includes(t));
  const content = tokens.filter((t) => !JOB_WORDS.includes(t));
  if (!content.length) return out;
  for (const l of g.listings) {
    if (l.expiresDay < g.time.day) continue;
    const t = titleOf(l.titleId);
    const c = company(g, l.companyId);
    const hay = `${t.title} ${c.name} ${PATH_NAMES[t.path]} ${l.keywords.join(' ')}`.toLowerCase();
    const hits = content.filter((x) => hay.includes(x)).length;
    if (hits < content.length) continue;
    const url = l.board === 'linkwell' ? 'linkwell.net/job/' + l.id : l.board === 'company' ? c.domain + '/careers/' + l.id : 'rungs.jobs/job/' + l.id;
    out.push({ kind: 'extra', url, title: `${t.title} — ${c.name}`, desc: `$${l.pay}/day · ${t.partTime ? 'Part-time' : 'Full-time'} · ${l.keywords.join(', ')}`, meta: l.board === 'linkwell' ? 'Linkwell' : l.board === 'company' ? c.domain : 'Rungs', score: 2.5 + (wantsJobs ? 1.5 : 0) + hits * 0.5 - (g.time.day - l.postedDay) * 0.02 });
    if (out.length > 30) break;
  }
  return out;
});

// company websites are searchable too
searchProviders.push((g, tokens) => {
  const out: SearchResult[] = [];
  for (const s of companySiteList(g)) {
    const hay = `${s.name} ${s.domain} ${s.keywords} ${s.desc}`.toLowerCase();
    // whole-word starts only, so "rent" does not match "Brightcurrent"
    const word = (t: string) => new RegExp(`\\b${t.replace(/[.$]/g, '\\$&')}`);
    const hits = tokens.filter((t) => word(t).test(hay)).length;
    if (!hits || hits < Math.ceil(tokens.length / 2)) continue;
    const nameHit = tokens.some((t) => word(t).test(s.name.toLowerCase()));
    out.push({ kind: 'site', url: s.domain, title: s.name, desc: s.desc, links: [{ url: s.domain + '/careers', title: 'Careers' }, { url: s.domain + '/about', title: 'About' }], score: (nameHit ? 6 : 1.5) * (hits / tokens.length) });
  }
  return out;
});

export function searchSites(g: GameState, q: string): SearchResult[] {
  const tokens = tokenize(q);
  if (!tokens.length) return [];
  const out: SearchResult[] = [];
  for (const s of visibleSites(g)) {
    const score = scoreText(tokens, [[s.name, 6], [s.domain, 5], [s.keywords, 3], [s.desc, 1.5]]);
    const pageHits = (s.pages ?? []).map((p) => ({ p, sc: scoreText(tokens, [[p.title, 4], [p.keywords ?? '', 3], [p.desc, 1]]) }));
    if (score > 0) {
      const links = pageHits.sort((a, b) => b.sc - a.sc).slice(0, 4).map(({ p }) => ({ url: s.domain + p.path, title: p.title }));
      out.push({ kind: 'site', url: s.domain, title: s.name, desc: s.desc, links, score });
    } else {
      for (const { p, sc } of pageHits) if (sc > 2) out.push({ kind: 'page', url: s.domain + p.path, title: `${p.title} | ${s.name}`, desc: p.desc, score: sc * 0.8 });
    }
  }
  return out;
}

export function searchAll(g: GameState, q: string): SearchResult[] {
  const tokens = tokenize(q);
  if (!tokens.length) return [];
  const results = searchSites(g, q);
  for (const prov of searchProviders) results.push(...prov(g, tokens));
  for (const n of g.news.slice(-200)) {
    const sc = scoreText(tokens, [[n.headline, 3], [n.body, 1], [n.category, 1]]);
    if (sc >= 1.5) results.push({ kind: 'news', url: 'dailyledger.news/article/' + n.id, title: n.headline, desc: n.body.slice(0, 160), meta: `The Daily Ledger · ${fmtDate(n.day)}`, score: sc * 0.6 + n.day / 10000 });
  }
  return results.sort((a, b) => b.score - a.score);
}
