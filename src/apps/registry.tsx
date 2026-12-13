import { lazy, type ComponentType } from 'react';
import type { IconName } from '../ui/icons';
import type { GameState } from '../engine/types';
import { appMeta, type Win } from '../store/os';

/** Each app's code loads the first time its window opens. */
const load = <K extends string>(loader: () => Promise<Record<K, ComponentType<{ win: Win }>>>, name: K) =>
  lazy(() => loader().then((m) => ({ default: m[name] })));
const FilesApp = load(() => import('./files/Files'), 'FilesApp');
const TerminalApp = load(() => import('./terminal/Terminal'), 'TerminalApp');
const SettingsApp = load(() => import('./settings/Settings'), 'SettingsApp');
const NotesApp = load(() => import('./notes/Notes'), 'NotesApp');
const CalculatorApp = load(() => import('./calculator/Calculator'), 'CalculatorApp');
const TextViewer = load(() => import('./files/TextViewer'), 'TextViewer');
const PhotosApp = load(() => import('./photos/Photos'), 'PhotosApp');
const MusicApp = load(() => import('./music/Music'), 'MusicApp');
const SoftwareApp = load(() => import('./software/Software'), 'SoftwareApp');
const CalendarApp = load(() => import('./calendar/Calendar'), 'CalendarApp');
const MailApp = load(() => import('./mail/Mail'), 'MailApp');
const BrowserApp = load(() => import('./browser/Browser'), 'BrowserApp');
const MessagesApp = load(() => import('./messages/Messages'), 'MessagesApp');
const WorkApp = load(() => import('./work/Work'), 'WorkApp');
const GoalsApp = load(() => import('./goals/Goals'), 'GoalsApp');
const ResumeApp = load(() => import('./resume/Resume'), 'ResumeApp');
const InterviewApp = load(() => import('./interview/Interview'), 'InterviewApp');
const SpreadsheetApp = load(() => import('./spreadsheet/Spreadsheet'), 'SpreadsheetApp');
const CompanyApp = load(() => import('./company/Company'), 'CompanyApp');
const SitesmithApp = load(() => import('./sitesmith/Sitesmith'), 'SitesmithApp');
const CleanerApp = load(() => import('./cleaner/Cleaner'), 'CleanerApp');
const ForgeApp = load(() => import('./forge/Forge'), 'ForgeApp');
const CanvasApp = load(() => import('./canvas/Canvas'), 'CanvasApp');
const LedgerProApp = load(() => import('./ledgerpro/LedgerPro'), 'LedgerProApp');
const MonitorApp = load(() => import('./monitor/Monitor'), 'MonitorApp');
const HelpApp = load(() => import('./help/Help'), 'HelpApp');

export interface AppDef {
  id: string;
  name: string;
  /** Its icon in the Windoes 12 icon set. */
  glyph: IconName;
  component: ComponentType<{ win: Win }>;
  w: number;
  h: number;
  single: boolean;
  hidden?: boolean; // not shown in app grid / search
  keywords?: string;
  available?: (g: GameState) => boolean;
  desc: string;
}

const installed = (id: string) => (g: GameState) => g.computer.installed.includes(id);

const APPS: AppDef[] = [
  { id: 'files', name: 'File Manager', glyph: 'folder', component: FilesApp, w: 980, h: 600, single: false, keywords: 'folder documents resume payslip trash', desc: 'Browse your documents, payslips and certificates.' },
  { id: 'browser', name: 'Browser', glyph: 'browser', component: BrowserApp, w: 1120, h: 720, single: true, keywords: 'web internet bank jobs shop', desc: 'The in-game internet: banks, jobs, shops and more.' },
  { id: 'mail', name: 'Mail', glyph: 'mail', component: MailApp, w: 1000, h: 640, single: true, keywords: 'inbox email offers', desc: 'Offers, invites, receipts and the occasional scam.' },
  { id: 'messages', name: 'Messages', glyph: 'messages', component: MessagesApp, w: 760, h: 560, single: true, keywords: 'chat sam friend', desc: 'Chats with friends, your boss and your mentor.' },
  { id: 'terminal', name: 'Terminal', glyph: 'terminal', component: TerminalApp, w: 760, h: 480, single: false, keywords: 'shell console command', desc: 'A working shell. Try help.' },
  { id: 'work', name: 'Work', glyph: 'work', component: WorkApp, w: 980, h: 680, single: true, keywords: 'job shift task gig project', desc: 'Your job, shifts, gigs and portfolio projects.' },
  { id: 'goals', name: 'Goals & Profile', glyph: 'goals', component: GoalsApp, w: 980, h: 680, single: true, keywords: 'achievements profile stats career net worth', desc: 'Goals, achievements, career timeline and net worth.' },
  { id: 'resume', name: 'Resume Builder', glyph: 'resume', component: ResumeApp, w: 900, h: 640, single: true, keywords: 'cv resume', desc: 'Build and tailor resumes for applications.' },
  { id: 'calendar', name: 'Calendar', glyph: 'calendar', component: CalendarApp, w: 860, h: 600, single: true, keywords: 'schedule interview payday', desc: 'Interviews, paydays, rent and deadlines.' },
  { id: 'notes', name: 'Notes', glyph: 'notes', component: NotesApp, w: 700, h: 500, single: true, keywords: 'text write', desc: 'Quick notes, saved to Documents.' },
  { id: 'calculator', name: 'Calculator', glyph: 'calculator', component: CalculatorApp, w: 320, h: 470, single: true, keywords: 'math', desc: 'Basic and percentage calculations.' },
  { id: 'photos', name: 'Photos', glyph: 'photos', component: PhotosApp, w: 860, h: 580, single: true, available: installed('photos'), keywords: 'pictures images', desc: 'Your photos and screenshots.' },
  { id: 'music', name: 'Music', glyph: 'music', component: MusicApp, w: 720, h: 480, single: true, available: installed('music'), keywords: 'songs audio player', desc: 'Original tracks to work to.' },
  { id: 'software', name: 'Software Center', glyph: 'software', component: SoftwareApp, w: 900, h: 600, single: true, keywords: 'install apps store', desc: 'Install apps unlocked by your career.' },
  { id: 'settings', name: 'Control Panel', glyph: 'settings', component: SettingsApp, w: 900, h: 620, single: true, keywords: 'theme wallpaper save export gambling performance', desc: 'Appearance, saves, privacy and performance.' },
  { id: 'monitor', name: 'System Monitor', glyph: 'monitor', component: MonitorApp, w: 640, h: 480, single: true, keywords: 'performance cpu memory malware', desc: 'See what slows your computer down.' },
  { id: 'spreadsheet', name: 'Gridcalc', glyph: 'spreadsheet', component: SpreadsheetApp, w: 920, h: 600, single: true, available: installed('spreadsheet'), keywords: 'excel table formulas budget', desc: 'Spreadsheet with formulas.' },
  { id: 'company', name: 'Company Console', glyph: 'company', component: CompanyApp, w: 1000, h: 680, single: true, available: (g) => g.businesses.length > 0, keywords: 'business founder staff', desc: 'Run your company.' },
  { id: 'sitesmith', name: 'Sitesmith Studio', glyph: 'sitesmith', component: SitesmithApp, w: 980, h: 640, single: true, available: installed('sitesmith'), keywords: 'website builder shop', desc: 'Build your website and shop.' },
  { id: 'cleaner', name: 'Sweep Cleaner', glyph: 'cleaner', component: CleanerApp, w: 560, h: 440, single: true, available: installed('cleaner'), keywords: 'clean junk malware', desc: 'One-click cleaning.' },
  { id: 'forge', name: 'Forge IDE', glyph: 'forge', component: ForgeApp, w: 960, h: 620, single: true, available: installed('devkit'), keywords: 'code ide project', desc: 'Code your portfolio projects.' },
  { id: 'canvas', name: 'Canvas Studio', glyph: 'canvas', component: CanvasApp, w: 900, h: 620, single: true, available: installed('canvas'), keywords: 'draw design paint', desc: 'Draw and save artwork.' },
  { id: 'ledgerpro', name: 'LedgerPro', glyph: 'ledgerpro', component: LedgerProApp, w: 860, h: 580, single: true, available: installed('ledgerpro'), keywords: 'tax accounting', desc: 'Tax estimates and money reports.' },
  { id: 'help', name: 'Help & Tips', glyph: 'help', component: HelpApp, w: 920, h: 620, single: true, keywords: 'help guide tips how manual faq', desc: 'How Windoes 12 and the game work.' },
  { id: 'textview', name: 'Document Viewer', glyph: 'textview', component: TextViewer, w: 640, h: 560, single: false, hidden: true, desc: 'Opens documents.' },
  { id: 'interview', name: 'Interview Call', glyph: 'interview', component: InterviewApp, w: 900, h: 620, single: true, hidden: true, desc: 'Video interviews.' },
];

export const appRegistry: Record<string, AppDef> = Object.fromEntries(APPS.map((a) => [a.id, a]));
export const appList = APPS;

for (const a of APPS) appMeta[a.id] = { name: a.name, w: a.w, h: a.h, single: a.single };

export function appAvailable(a: AppDef, g: GameState | null) {
  if (!g) return true;
  return !a.available || a.available(g);
}
