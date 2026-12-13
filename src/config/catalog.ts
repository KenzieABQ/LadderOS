import type { Course, ItemCategory, SkillId, CareerPath } from '../engine/types';

export interface CatalogItem {
  id: string;
  name: string;
  category: ItemCategory;
  tier: number;
  price: number;
  desc: string;
  effect?: string;
  part?: 'cpu' | 'ram' | 'storage' | 'gpu';
  room?: string; // room slot for decor
}

export const CATALOG: CatalogItem[] = [
  // clothing: dress tiers
  { id: 'cl_smart', name: 'Smart casual outfit', category: 'clothing', tier: 1, price: 85, desc: 'Chinos, a crisp shirt, clean shoes.', effect: 'Dress level 1' },
  { id: 'cl_suit', name: 'Business suit', category: 'clothing', tier: 2, price: 340, desc: 'Tailored two-piece in charcoal.', effect: 'Dress level 2' },
  { id: 'cl_exec', name: 'Executive wardrobe', category: 'clothing', tier: 3, price: 1650, desc: 'Three suits, coat, leather shoes, a watch that says "on time".', effect: 'Dress level 3' },
  // computers (whole machines)
  { id: 'pc_refurb', name: 'Refurbished laptop', category: 'computer', tier: 1, price: 280, desc: 'Four years old, new battery.', effect: 'Computer tier 1' },
  { id: 'pc_mid', name: 'Workstation laptop', category: 'computer', tier: 2, price: 1100, desc: 'Fast enough for IDEs and design suites.', effect: 'Computer tier 2' },
  { id: 'pc_pro', name: 'Creator desktop', category: 'computer', tier: 3, price: 2600, desc: 'Video editing, rendering, many monitors.', effect: 'Computer tier 3' },
  { id: 'pc_elite', name: 'Elite workstation', category: 'computer', tier: 4, price: 5200, desc: 'Absurdly fast. Fans you can barely hear.', effect: 'Computer tier 4' },
  // parts
  { id: 'pt_ram', name: '16 GB memory kit', category: 'part', tier: 1, price: 70, desc: 'More tabs, fewer stutters.', part: 'ram', effect: '+1 RAM tier' },
  { id: 'pt_ram2', name: '32 GB memory kit', category: 'part', tier: 2, price: 140, desc: 'Heavy multitasking.', part: 'ram', effect: '+2 RAM tier' },
  { id: 'pt_ssd', name: '1 TB SSD', category: 'part', tier: 1, price: 85, desc: 'Boots in seconds. Room for junk.', part: 'storage', effect: '+1 storage tier' },
  { id: 'pt_ssd2', name: '4 TB NVMe drive', category: 'part', tier: 2, price: 260, desc: 'Never think about space again.', part: 'storage', effect: '+2 storage tier' },
  { id: 'pt_gpu', name: 'Graphics card (mid)', category: 'part', tier: 1, price: 380, desc: 'Unlocks 3D and video tools.', part: 'gpu', effect: '+1 GPU tier' },
  { id: 'pt_gpu2', name: 'Graphics card (high)', category: 'part', tier: 2, price: 900, desc: 'Renders while you blink.', part: 'gpu', effect: '+2 GPU tier' },
  { id: 'pt_cpu', name: 'Processor upgrade', category: 'part', tier: 1, price: 260, desc: 'More cores for builds and spreadsheets.', part: 'cpu', effect: '+1 CPU tier' },
  // equipment
  { id: 'eq_headset', name: 'Noise-cancelling headset', category: 'equipment', tier: 1, price: 120, desc: 'Interviews sound professional.', effect: '+0.03 interview score' },
  { id: 'eq_webcam', name: 'HD webcam & ring light', category: 'equipment', tier: 1, price: 95, desc: 'Look awake on video calls.', effect: '+0.03 interview score' },
  { id: 'eq_toolkit', name: 'Pro toolkit', category: 'equipment', tier: 1, price: 180, desc: 'For trades work and side jobs.', effect: 'Trades gigs +15%' },
  { id: 'eq_tablet', name: 'Drawing tablet', category: 'equipment', tier: 1, price: 220, desc: 'Pressure-sensitive pen.', effect: 'Creative tasks +5%' },
  { id: 'eq_stethoscope', name: 'Clinical stethoscope', category: 'equipment', tier: 1, price: 140, desc: 'A good one.', effect: 'Healthcare tasks +5%' },
  { id: 'eq_calc', name: 'Financial calculator', category: 'equipment', tier: 1, price: 60, desc: 'Time value of money at your fingertips.', effect: 'Finance tasks +5%' },
  { id: 'eq_bike', name: 'Commuter bike', category: 'equipment', tier: 1, price: 240, desc: 'Walking commutes cost less energy.', effect: 'Walk commute energy halved' },
  // decor for the room
  { id: 'dc_plant', name: 'Monstera plant', category: 'decor', tier: 0, price: 35, desc: 'Big leaves, small effort.', room: 'plant', effect: '+happiness' },
  { id: 'dc_lamp', name: 'Arc floor lamp', category: 'decor', tier: 0, price: 90, desc: 'Warm light for late nights.', room: 'lamp', effect: '+happiness' },
  { id: 'dc_desk', name: 'Standing desk', category: 'furniture', tier: 1, price: 420, desc: 'Better posture, better focus.', room: 'desk', effect: '+5% task score, +health' },
  { id: 'dc_chair', name: 'Ergonomic chair', category: 'furniture', tier: 1, price: 310, desc: 'Your back will thank you.', room: 'chair', effect: '+health' },
  { id: 'dc_poster', name: 'Framed city print', category: 'decor', tier: 0, price: 45, desc: 'Night skyline, limited print.', room: 'wall', effect: '+happiness' },
  { id: 'dc_shelf', name: 'Bookshelf & books', category: 'furniture', tier: 0, price: 150, desc: 'Fifty used books, half of which you will read.', room: 'shelf', effect: '+2% course XP' },
  { id: 'dc_speaker', name: 'Bookshelf speakers', category: 'electronics', tier: 0, price: 180, desc: 'The Music app sounds better.', room: 'speaker', effect: '+happiness' },
  { id: 'dc_monitor', name: 'Second monitor', category: 'electronics', tier: 1, price: 210, desc: 'Twice the pixels.', room: 'monitor', effect: '+3% task score' },
  { id: 'dc_coffee', name: 'Espresso machine', category: 'electronics', tier: 0, price: 260, desc: 'Morning ritual.', room: 'coffee', effect: '+5 energy each morning' },
];

export const CATALOG_BY_ID: Record<string, CatalogItem> = Object.fromEntries(CATALOG.map((c) => [c.id, c]));

/** Collectible families used by the marketplace generator for flipping. */
export const COLLECTIBLES = [
  { family: 'Vintage camera', base: 140, spread: 0.6 },
  { family: 'Retro console', base: 110, spread: 0.7 },
  { family: 'Vinyl record', base: 28, spread: 0.9 },
  { family: 'Designer lamp', base: 190, spread: 0.5 },
  { family: 'Trading card lot', base: 60, spread: 1.2 },
  { family: 'Mechanical watch', base: 380, spread: 0.6 },
  { family: 'Road bike', base: 420, spread: 0.5 },
  { family: 'Synthesizer', base: 520, spread: 0.5 },
  { family: 'First-edition novel', base: 75, spread: 1.0 },
  { family: 'Mid-century chair', base: 260, spread: 0.6 },
];

export const VEHICLES = [
  { id: 'v_scooter', name: 'Used scooter', price: 900, weekly: 12, desc: 'Gets you there. Mostly.' },
  { id: 'v_hatch', name: 'Used hatchback (9 yrs)', price: 4200, weekly: 38, desc: 'Reliable-ish. Cheap insurance.' },
  { id: 'v_sedan', name: 'Certified sedan (3 yrs)', price: 16500, weekly: 62, desc: 'Comfortable and quiet.' },
  { id: 'v_ev', name: 'New electric crossover', price: 39000, weekly: 48, desc: 'Fast, silent, cheap to run.' },
  { id: 'v_lux', name: 'Luxury grand tourer', price: 128000, weekly: 190, desc: 'Turns heads at the valet stand.' },
];

// ---------------------------------------------------------------- courses
type CourseRow = [id: string, platform: Course['platform'], title: string, skill: SkillId, stage: number, sessions: number, minDays: number, cost: number, xp: number, cert?: string, exam?: boolean, path?: CareerPath];

const COURSE_ROWS: CourseRow[] = [
  // Learnloft: cheap self-paced skill courses
  ['ll_cs101', 'learnloft', 'Customer Service Essentials', 'customerService', 1, 3, 2, 25, 650],
  ['ll_comm', 'learnloft', 'Speak Up: Workplace Communication', 'communication', 1, 4, 3, 35, 650],
  ['ll_py', 'learnloft', 'Programming from Zero', 'programming', 2, 8, 6, 60, 1100],
  ['ll_it', 'learnloft', 'Help Desk Foundations', 'systems', 2, 6, 5, 50, 1050],
  ['ll_acct', 'learnloft', 'Bookkeeping Basics', 'accounting', 2, 6, 5, 50, 1050],
  ['ll_fin', 'learnloft', 'Spreadsheet Modelling', 'analysis', 2, 8, 6, 70, 1100],
  ['ll_care', 'learnloft', 'Caregiving Fundamentals', 'patientCare', 2, 6, 5, 45, 1050],
  ['ll_med', 'learnloft', 'Anatomy & Physiology', 'medicine', 2, 8, 6, 70, 1100],
  ['ll_design', 'learnloft', 'Visual Design Basics', 'design', 2, 6, 5, 55, 1050],
  ['ll_write', 'learnloft', 'Copywriting That Sells', 'writing', 2, 6, 5, 50, 1050],
  ['ll_eng', 'learnloft', 'Engineering Math', 'engineering', 2, 8, 6, 65, 1100],
  ['ll_trades', 'learnloft', 'Electrical Basics', 'mechanics', 2, 6, 5, 55, 1050],
  ['ll_sales', 'learnloft', 'Consultative Selling', 'sales', 2, 5, 4, 45, 1050],
  ['ll_neg', 'learnloft', 'Negotiation Masterclass', 'negotiation', 2, 6, 5, 80, 1050],
  ['ll_mgmt', 'learnloft', 'First-Time Manager', 'management', 3, 8, 7, 120, 2000],
  ['ll_web', 'learnloft', 'Full-Stack Web Development', 'programming', 3, 14, 12, 220, 2100],
  ['ll_ux', 'learnloft', 'UX Research & Prototyping', 'design', 3, 12, 10, 190, 2100],
  ['ll_val', 'learnloft', 'Valuation & Corporate Finance', 'analysis', 3, 12, 10, 210, 2100],
  ['ll_clin', 'learnloft', 'Clinical Skills Lab', 'medicine', 3, 12, 10, 200, 2100],
  ['ll_cad', 'learnloft', 'CAD & Technical Drawing', 'engineering', 3, 12, 10, 200, 2100],
  ['ll_advsys', 'learnloft', 'Advanced Distributed Systems', 'programming', 4, 16, 16, 650, 3500],
  ['ll_advfin', 'learnloft', 'Advanced Financial Modelling', 'analysis', 4, 16, 16, 650, 3500],
  ['ll_leader', 'learnloft', 'Leading High-Performing Teams', 'management', 4, 14, 14, 600, 3400],
  ['ll_advcare', 'learnloft', 'Advanced Patient Assessment', 'patientCare', 4, 16, 16, 620, 3500],
  ['ll_brand', 'learnloft', 'Brand Strategy', 'design', 4, 14, 14, 600, 3400],
  ['ll_power', 'learnloft', 'Power Systems Engineering', 'engineering', 4, 16, 16, 650, 3500],
  ['ll_story', 'learnloft', 'Long-form Storytelling', 'writing', 4, 14, 14, 560, 3400],
  ['ll_ops', 'learnloft', 'Operations Excellence', 'customerService', 4, 14, 14, 560, 3400],
  ['ll_ml', 'learnloft', 'Machine Learning in Practice', 'programming', 5, 20, 24, 1600, 5600],
  ['ll_quant', 'learnloft', 'Quantitative Portfolio Strategy', 'analysis', 5, 20, 24, 1600, 5600],
  ['ll_exec', 'learnloft', 'Executive Presence', 'communication', 5, 16, 20, 1400, 5400],
  // Apex: certificates (exams)
  ['ax_food', 'apex', 'Food Handler Card', 'customerService', 1, 2, 2, 40, 500, 'cert_food', true, 'service'],
  ['ax_safety', 'apex', 'Site Safety Card', 'mechanics', 1, 3, 3, 90, 600, 'cert_safety', true, 'engineering'],
  ['ax_cna', 'apex', 'Nursing Assistant Certificate', 'patientCare', 2, 8, 10, 380, 1150, 'cert_cna', true, 'health'],
  ['ax_book', 'apex', 'Certified Bookkeeper', 'accounting', 2, 8, 10, 340, 1150, 'cert_bookkeeping', true, 'finance'],
  ['ax_it', 'apex', 'IT Support Professional', 'systems', 2, 8, 10, 360, 1150, 'cert_it', true, 'tech'],
  ['ax_mgmt', 'apex', 'Certified Team Manager', 'management', 3, 10, 14, 650, 2100, 'cert_mgmt', true, 'service'],
  ['ax_elec', 'apex', 'Electrical License', 'mechanics', 3, 12, 18, 900, 2200, 'cert_electrical', true, 'engineering'],
  ['ax_ux', 'apex', 'UX Practitioner Certificate', 'design', 3, 12, 18, 950, 2200, 'cert_ux', true, 'creative'],
  ['ax_cloud', 'apex', 'Stratus Cloud Associate', 'systems', 3, 12, 18, 1100, 2200, 'cert_cloud', true, 'tech'],
  ['ax_rn', 'apex', 'Registered Nurse License', 'medicine', 3, 16, 30, 2400, 2300, 'cert_rn', true, 'health'],
  ['ax_cla', 'apex', 'Chartered Ledger Accountant', 'accounting', 3, 16, 30, 2600, 2300, 'cert_cla', true, 'finance'],
  ['ax_pe', 'apex', 'Professional Engineer', 'engineering', 4, 18, 34, 3400, 3800, 'cert_pe', true, 'engineering'],
  ['ax_pa', 'apex', 'Physician Assistant License', 'medicine', 4, 20, 38, 5200, 3800, 'cert_pa', true, 'health'],
  ['ax_cma', 'apex', 'Certified Market Analyst', 'analysis', 4, 18, 34, 3600, 3800, 'cert_cma', true, 'finance'],
  ['ax_arch', 'apex', 'Systems Architect Credential', 'programming', 4, 18, 34, 3800, 3800, 'cert_architect', true, 'tech'],
  // Campus Online: executive education
  ['cp_mba', 'campus', 'Executive MBA', 'management', 5, 24, 40, 18000, 5800, 'cert_exec', true],
];

export const COURSES: Course[] = COURSE_ROWS.map(([id, platform, title, skill, stage, sessions, minDays, cost, xp, cert, exam, path]) => ({
  id,
  platform,
  title,
  skill,
  stage,
  sessions,
  minDays,
  cost,
  xpPerSession: xp,
  cert,
  exam,
  path,
}));
export const COURSE_BY_ID: Record<string, Course> = Object.fromEntries(COURSES.map((c) => [c.id, c]));

/** Work-task score bonus from installed software, by career path. */
export const SOFTWARE_TASK_BONUS: { id: string; path: string; bonus: number }[] = [
  { id: 'spreadsheet', path: 'finance', bonus: 0.03 },
  { id: 'ledgerpro', path: 'finance', bonus: 0.08 },
  { id: 'devkit', path: 'tech', bonus: 0.05 },
  { id: 'canvas', path: 'creative', bonus: 0.08 },
];
/** Extra XP for a portfolio session done in a proper tool (Forge IDE, Canvas Studio). */
export const TOOL_PROJECT_XP = 0.25;

export const SOFTWARE = [
  { id: 'spreadsheet', name: 'Gridcalc Spreadsheet', minStage: 2, price: 0, req: 'Stage 2 (Entry)', desc: 'Formulas and budgets. +3% finance task score.' },
  { id: 'music', name: 'Tuneline Music', minStage: 1, price: 0, req: 'Preinstalled', desc: 'Original lo-fi tracks to work to.' },
  { id: 'photos', name: 'Lumen Photos', minStage: 1, price: 0, req: 'Preinstalled', desc: 'Your photos, certificates and screenshots.' },
  { id: 'sitesmith', name: 'Sitesmith Studio', minStage: 3, price: 49, req: 'Stage 3', desc: 'Build your personal website and shop.' },
  { id: 'devkit', name: 'Forge IDE', minStage: 3, price: 0, req: 'Stage 3 Tech or computer tier 2', desc: 'Build portfolio projects with better tools (+25% XP). +5% tech task score.' },
  { id: 'cleaner', name: 'Sweep Cleaner Pro', minStage: 1, price: 19, req: 'Any stage', desc: 'One-click junk and malware cleaning.' },
  { id: 'ledgerpro', name: 'LedgerPro', minStage: 3, price: 89, req: 'Stage 3', desc: 'Tax estimates and one-click filing. +8% finance task score.' },
  { id: 'canvas', name: 'Canvas Studio', minStage: 2, price: 59, req: 'Stage 2 · GPU tier 1 recommended', desc: 'Draw and save artwork; portfolio projects get +25% XP. +8% creative task score.' },
  { id: 'company', name: 'Company Console', minStage: 6, price: 0, req: 'Own a registered company', desc: 'Run your business: staff, pricing, marketing.' },
];
