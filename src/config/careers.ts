import type { CareerPath, JobTitle, SkillId } from '../engine/types';
import { PATH_SKILLS } from './skills';

export interface StageConfig {
  stage: number;
  name: string;
  pay: number; // example pay per day (tuned)
  mainReq: number;
  secReq: number;
  baseRate: number; // b in the hiring formula
  xpPerShift: number; // main-skill XP per shift at this stage
  expDays: number; // days of experience at stage-1 or higher needed to be hired
  promoDays: number; // days in role before an internal promotion
  promoPerf: number; // average review needed
  dress: number;
  interviewRate: number; // base chance an application gets an interview
}

export const STAGES: StageConfig[] = [
  { stage: 1, name: 'Survival', pay: 64, mainReq: 0, secReq: 0, baseRate: 0.42, xpPerShift: 520, expDays: 0, promoDays: 14, promoPerf: 0.55, dress: 0, interviewRate: 0.55 },
  { stage: 2, name: 'Entry', pay: 128, mainReq: 8, secReq: 4, baseRate: 0.34, xpPerShift: 1050, expDays: 10, promoDays: 40, promoPerf: 0.6, dress: 1, interviewRate: 0.42 },
  { stage: 3, name: 'Junior to mid', pay: 300, mainReq: 19, secReq: 11, baseRate: 0.27, xpPerShift: 2100, expDays: 40, promoDays: 80, promoPerf: 0.65, dress: 1, interviewRate: 0.34 },
  { stage: 4, name: 'Senior', pay: 750, mainReq: 32, secReq: 22, baseRate: 0.21, xpPerShift: 4000, expDays: 90, promoDays: 110, promoPerf: 0.7, dress: 2, interviewRate: 0.27 },
  { stage: 5, name: 'Lead or specialist', pay: 1250, mainReq: 46, secReq: 33, baseRate: 0.15, xpPerShift: 6400, expDays: 130, promoDays: 150, promoPerf: 0.74, dress: 2, interviewRate: 0.2 },
  { stage: 6, name: 'Executive or founder', pay: 2500, mainReq: 60, secReq: 45, baseRate: 0.1, xpPerShift: 8800, expDays: 180, promoDays: 9999, promoPerf: 0.8, dress: 3, interviewRate: 0.14 },
  { stage: 7, name: 'Empire', pay: 0, mainReq: 70, secReq: 50, baseRate: 0.08, xpPerShift: 10000, expDays: 200, promoDays: 9999, promoPerf: 0.85, dress: 3, interviewRate: 0.1 },
];

export const STAGE_HOURS = ['0–2', '2–8', '8–20', '20–45', '45–80', '80–130', '130+'];

export const PATH_KEYWORDS: Record<CareerPath, string[]> = {
  tech: ['debugging', 'javascript', 'cloud', 'help desk', 'testing', 'networks', 'security', 'apis', 'databases', 'agile', 'linux', 'automation'],
  finance: ['excel', 'reconciliation', 'reporting', 'audit', 'forecasting', 'payroll', 'compliance', 'valuation', 'budgets', 'tax', 'risk', 'modelling'],
  health: ['patient care', 'vitals', 'triage', 'records', 'pharmacy', 'hygiene', 'empathy', 'scheduling', 'lab work', 'medication', 'first aid', 'compliance'],
  creative: ['branding', 'typography', 'copywriting', 'editing', 'layout', 'video', 'social media', 'illustration', 'storytelling', 'ux', 'photography', 'campaigns'],
  engineering: ['cad', 'maintenance', 'wiring', 'safety', 'solar', 'hydraulics', 'project planning', 'grid', 'inspection', 'welding', 'quality', 'commissioning'],
  service: ['customer service', 'cash handling', 'teamwork', 'sales', 'inventory', 'scheduling', 'upselling', 'logistics', 'leadership', 'crm', 'hospitality', 'operations'],
};

type Row = [id: string, title: string, stage: number, payMult: number, opts?: Partial<JobTitle> & { swap?: boolean }];

const ROWS: Record<CareerPath, Row[]> = {
  tech: [
    ['t_clerk', 'Electronics Store Clerk', 1, 0.95, { partTime: true }],
    ['t_helpdesk_tr', 'Help Desk Trainee', 1, 1.05, { swap: true }],
    ['t_itsupport', 'IT Support Technician', 2, 1, { swap: true, computer: 1 }],
    ['t_qa', 'Junior QA Tester', 2, 1.02, { computer: 1 }],
    ['t_jrdev', 'Junior Developer', 3, 1, { computer: 2 }],
    ['t_sysadmin', 'Systems Administrator', 3, 1.02, { swap: true, cert: 'cert_it' }],
    ['t_dev', 'Software Developer', 3, 1.12, { computer: 2, project: true }],
    ['t_srdev', 'Senior Developer', 4, 1, { computer: 2, project: true }],
    ['t_devops', 'DevOps Engineer', 4, 1.06, { swap: true, cert: 'cert_cloud' }],
    ['t_security', 'Security Analyst', 4, 1.04, { swap: true, cert: 'cert_cloud' }],
    ['t_lead', 'Tech Lead', 5, 1, { cert: 'cert_cloud', project: true }],
    ['t_principal', 'Principal Engineer', 5, 1.08, { cert: 'cert_architect' }],
    ['t_director', 'Engineering Director', 6, 1, { cert: 'cert_exec' }],
    ['t_cto', 'Chief Technology Officer', 6, 1.15, { cert: 'cert_exec', project: true }],
  ],
  finance: [
    ['f_teller_tr', 'Bank Teller Trainee', 1, 1],
    ['f_bookasst', 'Bookkeeping Assistant', 1, 1.02, { partTime: true }],
    ['f_teller', 'Bank Teller', 2, 0.98],
    ['f_clerk', 'Accounts Clerk', 2, 1.02, { cert: 'cert_bookkeeping' }],
    ['f_payroll', 'Payroll Specialist', 2, 1.04, { swap: true }],
    ['f_staffacct', 'Staff Accountant', 3, 1, { cert: 'cert_bookkeeping' }],
    ['f_analyst', 'Financial Analyst', 3, 1.08, { swap: true }],
    ['f_sracct', 'Senior Accountant', 4, 1, { cert: 'cert_cla' }],
    ['f_sranalyst', 'Senior Financial Analyst', 4, 1.06, { swap: true, project: true }],
    ['f_auditor', 'Senior Auditor', 4, 1.02, { cert: 'cert_cla' }],
    ['f_manager', 'Finance Manager', 5, 1, { cert: 'cert_cla' }],
    ['f_pm', 'Portfolio Manager', 5, 1.12, { swap: true, cert: 'cert_cma' }],
    ['f_director', 'Finance Director', 6, 1, { cert: 'cert_exec' }],
    ['f_cfo', 'Chief Financial Officer', 6, 1.15, { cert: 'cert_cma' }],
  ],
  health: [
    ['h_aide', 'Care Aide', 1, 1],
    ['h_pharmasst', 'Pharmacy Assistant', 1, 1.03, { swap: true, partTime: true }],
    ['h_reception', 'Medical Receptionist', 2, 0.97],
    ['h_cna', 'Nursing Assistant', 2, 1.04, { cert: 'cert_cna' }],
    ['h_rn', 'Registered Nurse', 3, 1.05, { cert: 'cert_rn' }],
    ['h_lab', 'Lab Technician', 3, 1, { swap: true }],
    ['h_paramedic', 'Paramedic', 3, 1.02, { cert: 'cert_cna' }],
    ['h_srnurse', 'Senior Nurse', 4, 1, { cert: 'cert_rn' }],
    ['h_pa', 'Physician Assistant', 4, 1.1, { swap: true, cert: 'cert_pa' }],
    ['h_nursemgr', 'Nurse Manager', 5, 1, { cert: 'cert_rn', project: true }],
    ['h_specialist', 'Clinical Specialist', 5, 1.1, { swap: true, cert: 'cert_pa' }],
    ['h_headnursing', 'Head of Nursing', 6, 1, { cert: 'cert_exec' }],
    ['h_director', 'Hospital Director', 6, 1.15, { cert: 'cert_exec' }],
  ],
  creative: [
    ['c_print', 'Print Shop Assistant', 1, 0.97],
    ['c_moderator', 'Content Moderator', 1, 1.02, { swap: true, partTime: true }],
    ['c_jrcopy', 'Junior Copywriter', 2, 1, { swap: true }],
    ['c_prodasst', 'Production Assistant', 2, 0.98],
    ['c_social', 'Social Media Coordinator', 2, 1.02, { swap: true }],
    ['c_designer', 'Graphic Designer', 3, 1, { computer: 2, project: true }],
    ['c_copywriter', 'Copywriter', 3, 0.98, { swap: true, project: true }],
    ['c_editor', 'Video Editor', 3, 1.04, { computer: 3 }],
    ['c_srdesigner', 'Senior Designer', 4, 1, { computer: 2, project: true }],
    ['c_ux', 'UX Designer', 4, 1.08, { cert: 'cert_ux' }],
    ['c_artdir', 'Art Director', 5, 1, { project: true, cert: 'cert_ux' }],
    ['c_creativelead', 'Creative Lead', 5, 1.04, { swap: true, project: true }],
    ['c_cd', 'Creative Director', 6, 1, { cert: 'cert_exec' }],
    ['c_cbo', 'Chief Brand Officer', 6, 1.12, { swap: true, cert: 'cert_exec' }],
  ],
  engineering: [
    ['e_helper', 'Maintenance Helper', 1, 1, { swap: true }],
    ['e_solarhelp', 'Solar Installer Helper', 1, 1.05, { swap: true }],
    ['e_tech', 'Maintenance Technician', 2, 1, { swap: true, cert: 'cert_safety' }],
    ['e_drafting', 'Drafting Technician', 2, 1.02, { computer: 1 }],
    ['e_line', 'Line Technician', 2, 1.06, { swap: true, cert: 'cert_safety' }],
    ['e_field', 'Field Engineer', 3, 1, { cert: 'cert_safety', vehicle: true }],
    ['e_electrician', 'Electrician', 3, 1.04, { swap: true, cert: 'cert_electrical' }],
    ['e_jreng', 'Junior Engineer', 3, 1.06, { computer: 2 }],
    ['e_project', 'Project Engineer', 4, 1, { project: true }],
    ['e_senior', 'Senior Engineer', 4, 1.06, { cert: 'cert_pe' }],
    ['e_mgr', 'Engineering Manager', 5, 1, { cert: 'cert_pe' }],
    ['e_grid', 'Grid Specialist', 5, 1.1, { cert: 'cert_pe', project: true }],
    ['e_vpops', 'VP of Operations', 6, 1, { cert: 'cert_exec' }],
    ['e_chief', 'Chief Engineer', 6, 1.12, { cert: 'cert_pe' }],
  ],
  service: [
    ['s_barista', 'Barista', 1, 1],
    ['s_retail', 'Retail Associate', 1, 0.97],
    ['s_warehouse', 'Warehouse Associate', 1, 1.04],
    ['s_rider', 'Delivery Rider', 1, 0.98, { partTime: true }],
    ['s_cook', 'Line Cook', 1, 1.02, { cert: 'cert_food' }],
    ['s_super', 'Shift Supervisor', 2, 1, { cert: 'cert_food' }],
    ['s_sales', 'Sales Associate', 2, 1.02, { swap: true }],
    ['s_admin', 'Office Administrator', 2, 1],
    ['s_storemgr', 'Store Manager', 3, 1, { cert: 'cert_mgmt' }],
    ['s_ae', 'Account Executive', 3, 1.08, { swap: true }],
    ['s_opscoord', 'Operations Coordinator', 3, 1],
    ['s_regional', 'Regional Manager', 4, 1, { cert: 'cert_mgmt' }],
    ['s_sram', 'Senior Account Manager', 4, 1.06, { swap: true, project: true }],
    ['s_opsdir', 'Operations Director', 5, 1, { cert: 'cert_mgmt' }],
    ['s_salesdir', 'Sales Director', 5, 1.08, { swap: true, project: true }],
    ['s_gm', 'General Manager', 6, 1, { cert: 'cert_exec' }],
    ['s_ceo', 'Chief Executive Officer', 6, 1.15, { cert: 'cert_exec' }],
  ],
};

/** Titles only available to later generations (legacy). */
const LEGACY_ROWS: [string, string, CareerPath, number, number, number][] = [
  ['l_heir', 'Family Office Associate', 'finance', 3, 1.2, 2],
  ['l_angel', 'Venture Scout', 'finance', 4, 1.15, 3],
  ['l_founder2', 'Studio Founder-in-Residence', 'creative', 4, 1.2, 3],
  ['l_research', 'Research Fellow', 'engineering', 4, 1.2, 4],
  ['l_board', 'Board Advisor', 'service', 5, 1.2, 5],
];

function build(): JobTitle[] {
  const out: JobTitle[] = [];
  for (const path of Object.keys(ROWS) as CareerPath[]) {
    const [a, b] = PATH_SKILLS[path];
    for (const [id, title, stage, payMult, opts = {}] of ROWS[path]) {
      const st = STAGES[stage - 1];
      const main: SkillId = opts.swap ? b : a;
      const secondary: SkillId = path === 'service' && stage >= 3 ? 'management' : opts.swap ? a : b;
      const kws = PATH_KEYWORDS[path];
      const k0 = (id.length * 7 + stage * 3) % kws.length;
      const keywords = [0, 1, 2, 3, 4].map((i) => kws[(k0 + i * 2) % kws.length]);
      if (stage >= 3) keywords.push('leadership');
      out.push({
        id,
        title,
        path,
        stage,
        pay: Math.round(st.pay * payMult),
        main,
        secondary,
        mainReq: st.mainReq,
        secondaryReq: st.secReq,
        cert: opts.cert,
        project: opts.project,
        partTime: opts.partTime,
        shiftsPerWeek: opts.partTime ? 3 : 5,
        keywords: Array.from(new Set(keywords)),
        dress: st.dress,
        computer: opts.computer,
        vehicle: opts.vehicle,
      });
    }
  }
  for (const [id, title, path, stage, payMult, gen] of LEGACY_ROWS) {
    const st = STAGES[stage - 1];
    const [a, b] = PATH_SKILLS[path];
    out.push({
      id,
      title,
      path,
      stage,
      pay: Math.round(st.pay * payMult),
      main: a,
      secondary: b,
      mainReq: Math.max(0, st.mainReq - 6),
      secondaryReq: Math.max(0, st.secReq - 6),
      shiftsPerWeek: 5,
      keywords: PATH_KEYWORDS[path].slice(0, 5),
      dress: st.dress,
      legacy: gen,
    });
  }
  return out;
}

export const JOB_TITLES: JobTitle[] = build();
export const JOB_BY_ID: Record<string, JobTitle> = Object.fromEntries(JOB_TITLES.map((j) => [j.id, j]));

export interface CertConfig {
  id: string;
  name: string;
  issuer: string;
  path?: CareerPath;
}

export const CERTS: Record<string, CertConfig> = {
  cert_food: { id: 'cert_food', name: 'Food Handler Card', issuer: 'Civic Health Office', path: 'service' },
  cert_mgmt: { id: 'cert_mgmt', name: 'Certified Team Manager', issuer: 'Apex Certification Institute', path: 'service' },
  cert_it: { id: 'cert_it', name: 'IT Support Professional', issuer: 'Apex Certification Institute', path: 'tech' },
  cert_cloud: { id: 'cert_cloud', name: 'Stratus Cloud Associate', issuer: 'Apex Certification Institute', path: 'tech' },
  cert_architect: { id: 'cert_architect', name: 'Systems Architect Credential', issuer: 'Apex Certification Institute', path: 'tech' },
  cert_bookkeeping: { id: 'cert_bookkeeping', name: 'Certified Bookkeeper', issuer: 'Apex Certification Institute', path: 'finance' },
  cert_cla: { id: 'cert_cla', name: 'Chartered Ledger Accountant', issuer: 'Ledger Board', path: 'finance' },
  cert_cma: { id: 'cert_cma', name: 'Certified Market Analyst', issuer: 'Ledger Board', path: 'finance' },
  cert_cna: { id: 'cert_cna', name: 'Nursing Assistant Certificate', issuer: 'Civic Health Office', path: 'health' },
  cert_rn: { id: 'cert_rn', name: 'Registered Nurse License', issuer: 'Board of Nursing', path: 'health' },
  cert_pa: { id: 'cert_pa', name: 'Physician Assistant License', issuer: 'Board of Medicine', path: 'health' },
  cert_ux: { id: 'cert_ux', name: 'UX Practitioner Certificate', issuer: 'Apex Certification Institute', path: 'creative' },
  cert_safety: { id: 'cert_safety', name: 'Site Safety Card', issuer: 'Civic Works Office', path: 'engineering' },
  cert_electrical: { id: 'cert_electrical', name: 'Electrical License', issuer: 'Civic Works Office', path: 'engineering' },
  cert_pe: { id: 'cert_pe', name: 'Professional Engineer', issuer: 'Engineering Council', path: 'engineering' },
  cert_exec: { id: 'cert_exec', name: 'Executive MBA', issuer: 'Campus Online', path: undefined },
};

/** Clothing tiers: what each dress level means and what the cheapest outfit costs. */
export const DRESS_NAMES = ['Casual', 'Smart casual', 'Business', 'Executive'];

export const INTERVIEW_ENERGY = 15;
export const NEGOTIATION = { maxRaise: 0.15, baseLossRisk: 0.12, riskPerPct: 1.4 };
