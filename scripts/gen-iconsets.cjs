// Generates src/sites/iconsets/*.ts: one module per icon family that exports the same names the sites
// import from lucide-react, drawn from another family. A site switches icon personality by changing one
// import path. Names with no match in a family fall back to the line icon.
// Run: node scripts/gen-iconsets.cjs
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

// every lucide name the sites use
const used = new Set();
function walk(d) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) { if (f.name !== 'iconsets') walk(p); continue; }
    if (!/\.tsx?$/.test(f.name)) continue;
    const src = fs.readFileSync(p, 'utf8');
    for (const m of src.matchAll(/import \{([^}]*)\} from '(?:lucide-react|\.\.\/iconsets\/\w+|\.\/iconsets\/\w+)'/g)) {
      for (const part of m[1].split(',')) { const n = part.trim().split(/\s+as\s+/)[0]; if (n) used.add(n); }
    }
  }
}
walk(path.join(root, 'src/sites'));

// words that are named differently outside lucide
const SYN = {
  Search: ['MagnifyingGlass', 'Search'], X: ['X', 'Xmark', 'Close', 'XLg'], Check: ['Check', 'CheckLg'], CheckCircle2: ['CheckCircle', 'CircleCheck', 'CheckCircleFill'],
  XCircle: ['XCircle', 'CircleX', 'CircleXmark'], AlertTriangle: ['Warning', 'AlertTriangle', 'TriangleExclamation', 'ExclamationTriangle'], AlertCircle: ['WarningCircle', 'AlertCircle', 'CircleExclamation', 'ExclamationCircle'],
  Info: ['Info', 'InfoCircle', 'CircleInfo'], HelpCircle: ['Question', 'HelpCircle', 'CircleQuestion', 'QuestionCircle'], CircleHelp: ['Question', 'HelpCircle', 'CircleQuestion', 'QuestionCircle'],
  ChevronRight: ['CaretRight', 'ChevronRight', 'AngleRight'], ArrowRight: ['ArrowRight'], ArrowLeftRight: ['ArrowsLeftRight', 'ArrowsLeftRight', 'ArrowRightArrowLeft', 'ArrowLeftRight'],
  Home: ['House', 'Home', 'HouseChimney'], Users: ['Users', 'UsersThree', 'People', 'UserGroup'], UserCircle: ['UserCircle', 'CircleUser', 'PersonCircle'], Mail: ['Envelope', 'Mail', 'EnvelopeSimple'],
  MessageSquare: ['ChatText', 'Message', 'MessageSquare', 'Comment', 'ChatSquare'], MessageCircle: ['ChatCircle', 'MessageCircle', 'Comment', 'ChatDots'], Send: ['PaperPlaneTilt', 'Send', 'PaperPlane'],
  Lock: ['Lock', 'LockSimple'], KeyRound: ['Key', 'KeyRound'], Shield: ['Shield'], ShieldCheck: ['ShieldCheck', 'ShieldCheckered'], ShieldAlert: ['ShieldWarning', 'ShieldExclamation', 'ShieldAlert'],
  Star: ['Star', 'StarFill'], Sparkles: ['Sparkle', 'Sparkles', 'Stars', 'WandMagicSparkles'], Zap: ['Lightning', 'Bolt', 'BoltLightning', 'Zap'], Clock: ['Clock'], Timer: ['Timer', 'Stopwatch', 'Hourglass'],
  BookOpen: ['BookOpen', 'Book', 'BookOpenText'], Landmark: ['Bank', 'BuildingColumns', 'Landmark', 'Bank2'], Building2: ['Buildings', 'Building', 'BuildingSkyscraper'], Briefcase: ['Briefcase'],
  MapPin: ['MapPin', 'LocationDot', 'MapMarker', 'GeoAlt', 'Location'], Laptop: ['Laptop', 'Device'], GraduationCap: ['GraduationCap', 'School', 'Mortarboard'], Calculator: ['Calculator'],
  Bike: ['Bicycle', 'Bike', 'PersonBiking'], Wallet: ['Wallet'], Truck: ['Truck'], Trophy: ['Trophy'], Tag: ['Tag'], Package: ['Package', 'Box', 'Cube'], LifeBuoy: ['Lifebuoy', 'LifeRing', 'Lifesaver'],
  Leaf: ['Leaf'], Lamp: ['Lamp', 'Lightbulb'], Gavel: ['Gavel', 'Hammer'], Gauge: ['Gauge', 'Speedometer', 'GaugeHigh'], Footprints: ['Footprints', 'ShoePrints', 'Walk'], CreditCard: ['CreditCard'],
  Coffee: ['Coffee', 'MugHot', 'Cup'], Car: ['Car', 'CarSimple', 'CarSide'], Bus: ['Bus'], BadgeCheck: ['SealCheck', 'BadgeCheck', 'CertificateCheck', 'Patch'], Award: ['Medal', 'Award', 'Certificate'],
  Armchair: ['Armchair', 'Couch'], Anchor: ['Anchor'], Wrench: ['Wrench', 'Tool'], Wind: ['Wind'], Watch: ['Watch'], Video: ['VideoCamera', 'Video', 'CameraVideo'], Triangle: ['Triangle'],
  TrendingUp: ['TrendUp', 'TrendingUp', 'ArrowTrendUp', 'GraphUpArrow'], TrendingDown: ['TrendDown', 'TrendingDown', 'ArrowTrendDown', 'GraphDownArrow'], Ticket: ['Ticket'], ThumbsUp: ['ThumbsUp', 'ThumbUp', 'HandThumbsUp'],
  Target: ['Target', 'Crosshair', 'Bullseye'], Stethoscope: ['Stethoscope'], Sprout: ['Plant', 'Seedling', 'Sprout'], Speaker: ['SpeakerHigh', 'Speaker', 'VolumeHigh'], Spade: ['Spade', 'SuitSpade', 'Shovel'],
  Soup: ['Bowl', 'BowlFood', 'Soup', 'BowlHot'], Sigma: ['Sigma', 'Function'], ShoppingBasket: ['Basket', 'BasketShopping', 'ShoppingBasket'], ShoppingBag: ['ShoppingBag', 'BagShopping', 'Bag'],
  Shirt: ['TShirt', 'Shirt'], ScrollText: ['Scroll', 'ScrollText', 'FileLines'], Salad: ['Salad', 'BowlFood', 'Carrot'], Repeat: ['Repeat', 'ArrowsClockwise', 'Recycle'], Receipt: ['Receipt'],
  PlayCircle: ['PlayCircle', 'CirclePlay', 'Play'], Pin: ['PushPin', 'Pin', 'Thumbtack'], PiggyBank: ['PiggyBank'], Phone: ['Phone'], Percent: ['Percent'], PenTool: ['PenNib', 'PenTool', 'Pen'],
  Newspaper: ['Newspaper', 'News'], Music: ['MusicNotes', 'Music', 'MusicNote'], MonitorSpeaker: ['Monitor', 'Desktop', 'DeviceDesktop'], Monitor: ['Monitor', 'Desktop', 'DeviceDesktop', 'Display'],
  MemoryStick: ['Memory', 'Cpu', 'MemoryStick'], Megaphone: ['Megaphone', 'Bullhorn', 'Speakerphone'], LogOut: ['SignOut', 'Logout', 'RightFromBracket', 'BoxArrowRight'], ListOrdered: ['ListNumbers', 'ListOl', 'ListOrdered', 'ListNumbers'],
  LineChart: ['ChartLine', 'LineChart', 'GraphUp'], Lightbulb: ['Lightbulb', 'Bulb'], Layers: ['Stack', 'Layers', 'LayerGroup', 'Stack2'], Image: ['Image', 'Photo'], IdCard: ['IdentificationCard', 'IdCard', 'Id', 'PersonVcard'],
  HeartPulse: ['Heartbeat', 'HeartPulse', 'HeartRateMonitor'], Headphones: ['Headphones', 'Headset'], HardDrive: ['HardDrives', 'HardDrive', 'Database', 'Hdd'], HandCoins: ['HandCoins', 'HandHoldingDollar', 'Coins'],
  Hammer: ['Hammer'], Globe: ['Globe', 'GlobeSimple', 'World'], Gamepad2: ['GameController', 'Gamepad', 'DeviceGamepad', 'Controller'], Fuel: ['GasPump', 'Fuel', 'GasStation'], FileUser: ['UserRectangle', 'FileUser', 'IdBadge', 'FilePerson'],
  FileText: ['FileText', 'FileLines', 'File'], Eye: ['Eye'], DollarSign: ['CurrencyDollar', 'DollarSign', 'Dollar', 'CurrencyDollarSimple'], Dog: ['Dog'], Disc3: ['Disc', 'VinylRecord', 'CompactDisc'],
  Dices: ['DiceFive', 'Dice', 'Dice5', 'DiceFour'], Crown: ['Crown'], Cpu: ['Cpu', 'Microchip', 'Chip'], Coins: ['Coins'], ClipboardList: ['ClipboardText', 'ClipboardList', 'Clipboard'], ClipboardCheck: ['ClipboardCheck', 'Clipboard'],
  Citrus: ['Orange', 'Lemon', 'Citrus', 'OrangeSlice'], CircleDot: ['RecordFill', 'CircleDot', 'Record', 'DotCircle'], Cherry: ['Cherries', 'Cherry', 'Cherries'], Camera: ['Camera'], CalendarHeart: ['CalendarHeart', 'CalendarStar', 'CalendarCheck'],
  CalendarDays: ['CalendarDots', 'CalendarDays', 'CalendarBlank', 'Calendar'], Calendar: ['Calendar', 'CalendarBlank'], Bird: ['Bird', 'Dove', 'Feather'], Bell: ['Bell'], BedDouble: ['Bed', 'BedDouble'], Apple: ['AppleLogo', 'Apple', 'AppleWhole'],
  Clock3: ['Clock'], Car2: ['Car'], Plus: ['Plus'], Minus: ['Minus'], Trash2: ['Trash', 'TrashCan'], ExternalLink: ['ArrowSquareOut', 'ExternalLink', 'ArrowUpRightFromSquare', 'BoxArrowUpRight'],
};

const FAMILIES = {
  // Phosphor, bold weight: friendly and chunky
  pi: { mod: 'react-icons/pi', prefix: 'Pi', suffixes: ['Bold', 'Fill', ''] },
  // Phosphor, filled: playful, used by games and casinos
  pifill: { mod: 'react-icons/pi', prefix: 'Pi', suffixes: ['Fill', 'Bold', ''] },
  // Tabler, thin outline: modern fintech and tech
  tb: { mod: 'react-icons/tb', prefix: 'Tb', suffixes: ['', 'Filled'] },
  // Font Awesome 6 solid: the classic, slightly dated web
  fa: { mod: 'react-icons/fa6', prefix: 'Fa', suffixes: ['', 'Solid'] },
  // Bootstrap: plain enterprise and government
  bs: { mod: 'react-icons/bs', prefix: 'Bs', suffixes: ['', 'Fill'] },
};

const outDir = path.join(root, 'src/sites/iconsets');
fs.mkdirSync(outDir, { recursive: true });
const names = [...used].sort();
for (const [fam, cfg] of Object.entries(FAMILIES)) {
  const avail = new Set(Object.keys(require(cfg.mod)));
  const picks = {};
  const missing = [];
  for (const n of names) {
    const words = [...(SYN[n] ?? []), n, n.replace(/\d+$/, '')];
    let hit;
    for (const w of words) {
      for (const sfx of cfg.suffixes) {
        for (const cand of [cfg.prefix + w + sfx, cfg.prefix + 'Fill' + w + sfx, cfg.prefix + w + 'Fill']) if (!hit && avail.has(cand)) hit = cand;
      }
    }
    if (hit) picks[n] = hit; else missing.push(n);
  }
  const lines = [
    `// Generated by scripts/gen-iconsets.cjs. ${Object.keys(picks).length} icons from ${cfg.mod}; ${missing.length} fall back to line icons.`,
    `export { ${Object.entries(picks).map(([n, h]) => `${h} as ${n}`).join(', ')} } from '${cfg.mod}';`,
  ];
  if (missing.length) lines.push(`export { ${missing.join(', ')} } from 'lucide-react';`);
  fs.writeFileSync(path.join(outDir, fam + '.ts'), lines.join('\n') + '\n');
  console.log(fam, 'mapped', Object.keys(picks).length, 'missing', missing.length, missing.join(' '));
}
