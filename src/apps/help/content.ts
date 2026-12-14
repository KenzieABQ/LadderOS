import type { IconName } from '../../ui/icons';
import { ENERGY, START, LATE_FILING_FINE, FOUNDING_CAPITAL, CREDIT } from '../../config/economy';
import { STAGES } from '../../config/careers';

/** One block of a help article. Actions open an app (and optional argument); links open a page in the Browser. */
export type HelpBlock =
  | { h: string }
  | { p: string }
  | { steps: string[] }
  | { list: string[] }
  | { tip: string }
  | { keys: [string, string][] }
  | { actions: { label: string; app: string; arg?: string }[] }
  | { links: { label: string; url: string }[] }
  | { credits: true };

export interface HelpArticle {
  id: string;
  group: 'Start here' | 'Windoes 12' | 'Money' | 'Career' | 'Life' | 'Safety' | 'About';
  title: string;
  glyph: IconName;
  summary: string;
  body: HelpBlock[];
}

const stageList = STAGES.map((s) => `Stage ${s.stage}: ${s.name}`);

export const HELP: HelpArticle[] = [
  {
    id: 'first-week',
    group: 'Start here',
    title: 'Your first week',
    glyph: 'goals',
    summary: 'Rent is due in seven days. Here is how to make it.',
    body: [
      { p: `You start with $${START.money} and a shared room. Rent of $${START.rent} is due on day ${START.rentDueDay}. The fastest safe path is a resume, a few job applications and a couple of gigs while you wait to hear back.` },
      { steps: [
        'Read your mail. Sam sent you a plan and the bank sent your account details.',
        'Open Resume Builder and make a resume. Add keywords that match the jobs you want.',
        'Open the Browser and go to rungs.jobs. Apply to three or four entry jobs.',
        'Take a gig on quickshift.work if you need cash before your first payday.',
        'When an interview invite arrives, note the time. Join the call from the mail, the notification or Calendar when it starts.',
      ] },
      { actions: [{ label: 'Open Mail', app: 'mail' }, { label: 'Open Resume Builder', app: 'resume' }] },
      { links: [{ label: 'rungs.jobs', url: 'rungs.jobs' }, { label: 'quickshift.work', url: 'quickshift.work' }] },
      { tip: 'Not every company answers. Rejections are normal: keep applying and tailor your resume keywords to each job.' },
    ],
  },
  {
    id: 'energy-time',
    group: 'Start here',
    title: 'Time, energy and sleep',
    glyph: 'clock',
    summary: 'A game day is about eight minutes of play. Energy limits what you can do.',
    body: [
      { p: 'Time only moves while the game is open. Use the speed buttons on the taskbar to pause or run time at 1×, 2× or 4×. At midnight you go to sleep automatically.' },
      { h: 'What things cost' },
      { list: [
        `A work shift: ${ENERGY.shift} energy`,
        `A part-time shift: ${ENERGY.partTimeShift} energy`,
        `A course lesson: ${ENERGY.course} energy`,
        `An interview: ${ENERGY.interview} energy`,
        `A gig: ${ENERGY.gig} energy`,
        `A job application: ${ENERGY.apply} energy`,
      ] },
      { p: 'Click Sleep on the taskbar to go to bed. The panel shows how many hours you will get before your alarm, your energy in the morning and any warnings. 7 to 9 hours gives full energy. Going to bed early wastes the evening and leaves you groggy; staying up late builds sleep debt, which lowers your morning energy until you catch up. Under 5 hours you sleep through the alarm, and at 02:00 you pass out wherever you are.' },
      { p: 'Change your alarm in the same panel or with the Alarm tile in Quick settings. An earlier alarm gives you a longer day but a shorter night.' },
      { tip: 'Health drops a little with every shift and recovers on days off. Below 30 health you learn slower and shifts cost more energy.' },
    ],
  },
  {
    id: 'desktop',
    group: 'Windoes 12',
    title: 'The desktop and taskbar',
    glyph: 'start',
    summary: 'Start, Task View, the tray and the clock.',
    body: [
      { h: 'Start' },
      { p: 'The Start button at the bottom left lists your pinned apps, every app you have installed and your recent files. Type to search apps and documents.' },
      { h: 'Taskbar' },
      { p: 'Pinned apps sit next to Task View. A line under an icon means the app is open. Right-click an icon to pin or unpin it, open another window or close it.' },
      { h: 'Tray and clock' },
      { p: 'The battery shows your energy. Click it, or your balance, to open quick settings with your health, happiness and sound. Click the clock for your calendar and notifications.' },
      { h: 'Desktop icons' },
      { p: 'Double-click an icon to open it. Right-click the desktop to make a note, open a terminal or change the wallpaper.' },
      { actions: [{ label: 'Change the wallpaper', app: 'settings', arg: 'appearance' }] },
    ],
  },
  {
    id: 'windows',
    group: 'Windoes 12',
    title: 'Windows, snapping and desktops',
    glyph: 'performance',
    summary: 'Move, snap and organise windows across four desktops.',
    body: [
      { list: [
        'Drag a window by its title bar. Double-click the title bar to maximise or restore it.',
        'Drag a window to the left or right edge of the screen to fill half of it, or to the top edge to maximise it.',
        'Drag any edge or corner to resize.',
        'Task View shows every open window and your four desktops. Click a desktop at the bottom to switch to it.',
      ] },
      { h: 'Keyboard shortcuts' },
      { keys: [
        ['Windoes key', 'Open Start'],
        ['Alt+Space', 'Task View'],
        ['Ctrl+Alt+← / →', 'Previous or next desktop'],
        ['Ctrl+Alt+T', 'New Terminal'],
        ['Alt+W', 'Close the active window'],
        ['Esc', 'Close Task View or a menu'],
      ] },
    ],
  },
  {
    id: 'files',
    group: 'Windoes 12',
    title: 'Files and documents',
    glyph: 'folder',
    summary: 'Resumes, payslips, certificates and downloads.',
    body: [
      { p: 'File Manager keeps everything you earn and download: resumes in Resumes, payslips after each payday, certificates from courses and anything saved from the Browser in Downloads.' },
      { p: 'Deleted files go to Trash, where you can restore them or empty it for good.' },
      { tip: 'Only open downloaded programs from sites you trust. A file called invoice.pdf.exe is not an invoice.' },
      { actions: [{ label: 'Open File Manager', app: 'files' }] },
    ],
  },
  {
    id: 'software',
    group: 'Windoes 12',
    title: 'Installing software',
    glyph: 'software',
    summary: 'New apps unlock as your career grows.',
    body: [
      { p: 'Software Center lists apps such as Gridcalc, Canvas Studio, Forge IDE and LedgerPro. Some are free, some cost money and some need a career stage or skill first. Installed apps appear in Start.' },
      { p: 'A slow computer makes work tasks harder. System Monitor shows what is using it, and Control Panel › Performance can clean junk files.' },
      { actions: [{ label: 'Open Software Center', app: 'software' }, { label: 'Open System Monitor', app: 'monitor' }] },
    ],
  },
  {
    id: 'saves',
    group: 'Windoes 12',
    title: 'Saving and backups',
    glyph: 'storage',
    summary: 'Autosave, export and moving a life to another computer.',
    body: [
      { p: 'Progress saves automatically a moment after everything you do. You can also save from the power menu in Start.' },
      { p: 'To back up a life, open Control Panel › Saves and export it as a file, or copy the save text. Import it on the sign-in screen or in the same page.' },
      { actions: [{ label: 'Open Saves', app: 'settings', arg: 'saves' }] },
    ],
  },
  {
    id: 'career',
    group: 'Career',
    title: 'Career stages and promotions',
    glyph: 'work',
    summary: 'Seven stages from survival to empire.',
    body: [
      { list: stageList },
      { p: 'You move up by working shifts, learning skills and earning promotions. Each stage needs a main skill and a second skill at a certain level, plus time in your role. Your manager reviews your performance before a promotion.' },
      { p: 'You can also change jobs: apply to higher roles on rungs.jobs once your skills meet their requirements.' },
      { tip: 'Money from gambling never unlocks a career stage, promotion or company founding.' },
      { actions: [{ label: 'Open Work', app: 'work' }, { label: 'Open Goals & Profile', app: 'goals' }] },
    ],
  },
  {
    id: 'interviews',
    group: 'Career',
    title: 'Applying and interviewing',
    glyph: 'interview',
    summary: 'Resumes, keywords and calm answers.',
    body: [
      { steps: [
        'Make one resume per career path in Resume Builder. Match its keywords to the job listing.',
        'Apply on rungs.jobs. Some companies answer in a day, some in a week, some never.',
        'When invited, the company mails you a time. The interview also appears in Calendar. Missing it ends the application.',
        'In the call, answer with specific examples. Dressing for the role helps at higher stages.',
      ] },
      { p: 'Linkwell is a professional network. Many jobs from stage 3 up are posted only there, and a bigger network sometimes turns into a referral.' },
      { links: [{ label: 'rungs.jobs', url: 'rungs.jobs' }, { label: 'linkwell.net', url: 'linkwell.net' }] },
    ],
  },
  {
    id: 'learning',
    group: 'Career',
    title: 'Courses and certificates',
    glyph: 'fileCert',
    summary: 'Skills open doors. Certificates prove them.',
    body: [
      { p: 'Learnloft has short, cheap courses that raise one skill. Apex certifications cost more and are respected by employers. Campus Online offers full degrees for the long game.' },
      { links: [{ label: 'learnloft.edu', url: 'learnloft.edu' }, { label: 'apexcert.org', url: 'apexcert.org' }, { label: 'campusonline.edu', url: 'campusonline.edu' }] },
    ],
  },
  {
    id: 'company',
    group: 'Career',
    title: 'Starting a company',
    glyph: 'company',
    summary: `Reach stage 5, earn $${FOUNDING_CAPITAL.toLocaleString()} and get a business permit.`,
    body: [
      { list: [
        'Career stage 5, with enough days of experience at that level.',
        `$${FOUNDING_CAPITAL.toLocaleString()} net worth that did not come from gambling or an inheritance.`,
        'A business permit from the Civic Portal. File any outstanding tax return first.',
      ] },
      { p: 'Once founded, Company Console lets you hire staff, choose products and grow toward stage 7.' },
      { links: [{ label: 'civic.gov.ph', url: 'civic.gov.ph' }] },
    ],
  },
  {
    id: 'banking',
    group: 'Money',
    title: 'Banks, credit and loans',
    glyph: 'ledgerpro',
    summary: 'Three banks, three sets of fees. Read the terms.',
    body: [
      { p: 'Your pay arrives at Harborline Bank. Fernleaf is an online bank with better savings rates. Granite Peak is a credit union with cheaper loans if your credit is good.' },
      { p: `Your credit score starts at ${CREDIT.start} and ranges from ${CREDIT.min} to ${CREDIT.max}. Paying bills on time raises it. Missed rent, overdrafts and maxed-out cards lower it.` },
      { links: [{ label: 'harborline.bank', url: 'harborline.bank' }, { label: 'fernleaf.money', url: 'fernleaf.money' }, { label: 'granitepeak.coop', url: 'granitepeak.coop' }] },
    ],
  },
  {
    id: 'bills',
    group: 'Money',
    title: 'Rent, bills and taxes',
    glyph: 'filePayslip',
    summary: 'Weekly settlement, rent and the yearly tax return.',
    body: [
      { p: 'Every seven days your pay arrives and rent, groceries, transport, phone and insurance are taken from your account. If the account cannot cover them you pay fees and your credit score falls.' },
      { p: `Employers withhold tax from each payday. Once a year the Civic Portal mails you that your return is ready. File it within 30 days, or pay a $${LATE_FILING_FINE} fine.` },
      { links: [{ label: 'civic.gov.ph/tax', url: 'civic.gov.ph/tax' }, { label: 'nestfind.homes', url: 'nestfind.homes' }] },
    ],
  },
  {
    id: 'investing',
    group: 'Money',
    title: 'Investing',
    glyph: 'spreadsheet',
    summary: 'Index funds, single stocks and crypto, from safest to riskiest.',
    body: [
      { p: 'Tickerly sells stocks and funds. Prices move every day and react to the news on Daily Ledger. Coin Cove trades crypto, which swings much more.' },
      { p: 'Gains are taxed when you sell. Never invest your rent money.' },
      { links: [{ label: 'tickerly.com', url: 'tickerly.com' }, { label: 'coincove.io', url: 'coincove.io' }, { label: 'dailyledger.news', url: 'dailyledger.news' }] },
    ],
  },
  {
    id: 'living',
    group: 'Life',
    title: 'Housing, food and health',
    glyph: 'home',
    summary: 'Better homes and food make you happier and healthier.',
    body: [
      { p: 'Nestfind lists flats to rent and homes to buy. Better housing unlocks as your career grows. Basketful lets you change your weekly groceries: fresh food costs more but keeps you healthy.' },
      { p: 'Happiness and health affect how well you work. Days off, good food and a decent home all help.' },
      { links: [{ label: 'nestfind.homes', url: 'nestfind.homes' }, { label: 'basketful.market', url: 'basketful.market' }, { label: 'wheelhouse.cars', url: 'wheelhouse.cars' }] },
    ],
  },
  {
    id: 'scams',
    group: 'Safety',
    title: 'Scams and phishing',
    glyph: 'privacy',
    summary: 'Check the address before you type a password.',
    body: [
      { list: [
        'Look at the sender address and the address bar. harb0rline-secure.com is not harborline.bank.',
        'Your bank never asks for your password by mail.',
        'Prizes you never entered and jobs that ask for a fee are scams.',
        'Move suspicious mail to Spam with the shield button in Mail. Each report makes your spam filter stricter.',
      ] },
      { p: 'If you fall for one, change the password on the real site and call your bank from its contact page.' },
    ],
  },
  {
    id: 'gambling',
    group: 'Safety',
    title: 'Play-money casinos',
    glyph: 'gamepad',
    summary: 'Every game returns less than you put in over time.',
    body: [
      { p: 'The casino sites in this game use play money from your in-game bank only. There are no real purchases, prizes or cash-outs.' },
      { p: 'Every game has a house edge shown on its rules page. Over time you lose more than you win. Winnings never count toward career stages, promotions, goals or founding a company.' },
      { p: 'Each casino has a safer-play page with daily limits and breaks. You can hide every casino, ad and promo mail with one switch.' },
      { actions: [{ label: 'Hide gambling content', app: 'settings', arg: 'privacy' }] },
    ],
  },
  {
    id: 'credits',
    group: 'About',
    title: 'Photo and font credits',
    glyph: 'photos',
    summary: 'Who took the photos on the in-game websites, and the typefaces they use.',
    body: [
      { p: 'Every company, bank, shop and person in this game is fictional. The product, home, car, food and news photos on the in-game websites are real photographs shared by their authors under the Creative Commons Attribution 2.0 licence (CC BY 2.0), taken from the Open Images dataset. They have been resized and cropped. No photo shows a person.' },
      { p: 'The websites are set in open-licence typefaces from Google Fonts (SIL Open Font License), bundled with the game. Windoes 12 itself uses Verdana where your computer has it.' },
      { h: 'Photos' },
      { credits: true },
    ],
  },
];

export const HELP_GROUPS: HelpArticle['group'][] = ['Start here', 'Windoes 12', 'Career', 'Money', 'Life', 'Safety', 'About'];
