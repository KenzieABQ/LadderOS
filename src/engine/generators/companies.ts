import type { CareerPath, Company } from '../types';
import { Rng, hashSeed } from '../rng';
import { DISTRICTS, personName, slugify } from './names';

const PARTS: Record<CareerPath, { pre: string[]; suf: string[]; sectors: string[]; tld: string[]; taglines: string[] }> = {
  tech: {
    pre: ['Byte', 'Nova', 'Quantix', 'Pixelry', 'Cobalt', 'Vectra', 'Lumen', 'Circuitry', 'Orbitale', 'Kernelcraft', 'Cipherly', 'Helixa', 'Stackwise', 'Signalis', 'Echofield', 'Zentrik'],
    suf: ['works', 'soft', ' Labs', ' Systems', 'logic', ' Cloud', 'ware', '.io', ' Data', ' Digital'],
    sectors: ['Software', 'Cloud infrastructure', 'Cybersecurity', 'Consumer apps', 'IT services', 'Developer tools'],
    tld: ['.io', '.dev', '.com', '.tech'],
    taglines: ['Software that gets out of your way.', 'Infrastructure for the next billion requests.', 'Security without the paranoia.', 'Apps people actually open twice.', 'Your IT, handled.', 'Tools for people who build tools.'],
  },
  finance: {
    pre: ['Ashford', 'Sterlingham', 'Beaconsfield', 'Meridian Row', 'Crestline', 'Halden', 'Oakmont', 'Northgate', 'Silverline', 'Kingsbridge', 'Whitlock', 'Larkspur', 'Bramwell', 'Fairhaven'],
    suf: [' Capital', ' Partners', ' Financial', ' Advisors', ' Trust', ' & Co.', ' Securities', ' Wealth'],
    sectors: ['Asset management', 'Accounting', 'Insurance', 'Payments', 'Advisory', 'Lending'],
    tld: ['.com', '.co', '.finance'],
    taglines: ['Patient capital since day one.', 'Numbers you can sign.', 'Risk, measured.', 'Payments that just clear.', 'Advice without the jargon.', 'Credit for the overlooked.'],
  },
  health: {
    pre: ['Willowmere', 'Mercyfield', 'Clearwater', 'Harbourside', 'Evergreen', 'Bluebell', 'Sunrise', 'Cedarbrook', 'Lakeshore', 'Hopewell', 'Brightwell', 'Stillwater', 'Rosehaven'],
    suf: [' Health', ' Clinic', ' Medical Group', ' Care', ' Hospital', ' Pharmacy', ' Diagnostics', ' Therapeutics'],
    sectors: ['Hospitals', 'Primary care', 'Pharmacy', 'Diagnostics', 'Elder care', 'Biotech'],
    tld: ['.health', '.care', '.com', '.org'],
    taglines: ['Care that knows your name.', 'Healthier neighbourhoods, one visit at a time.', 'Answers, faster.', 'Medicine with a human face.', 'Dignity in every stage of life.', 'From bench to bedside.'],
  },
  creative: {
    pre: ['Inkwell', 'Paper Fox', 'Marrow', 'Velvet Lane', 'Neon Owl', 'Tallgrass', 'Hue & Cry', 'Kiteline', 'Saltwater', 'Moonbeam', 'Folio', 'Ember & Ash', 'Glasshouse', 'Wildcard'],
    suf: [' Studio', ' Agency', ' Media', ' Creative', ' Collective', ' Pictures', ' Press', ' Works'],
    sectors: ['Advertising', 'Publishing', 'Film & video', 'Design', 'Games', 'Social media'],
    tld: ['.studio', '.co', '.com', '.media'],
    taglines: ['Ideas that travel.', 'Stories worth the paper.', 'We make the thing you saw everywhere.', 'Design for humans.', 'Play is serious work.', 'Attention, earned.'],
  },
  engineering: {
    pre: ['Ironbridge', 'Voltaic', 'Sunfield', 'Keystone', 'Tidewater', 'Ridgeline', 'Halcyon', 'Northwind', 'Forgeline', 'Atlas Rock', 'Stonebay', 'Brightcurrent', 'Coppergate', 'Gale'],
    suf: [' Energy', ' Engineering', ' Power', ' Industries', ' Grid', ' Construction', ' Solar', ' Dynamics'],
    sectors: ['Renewables', 'Utilities', 'Construction', 'Manufacturing', 'Infrastructure', 'Robotics'],
    tld: ['.com', '.energy', '.co'],
    taglines: ['Power from places you never noticed.', 'Keeping the lights on.', 'Built to outlast us.', 'Precision at scale.', 'Bridges, tunnels, and the paperwork.', 'Machines that help.'],
  },
  service: {
    pre: ['Copperleaf', 'Brightmart', 'Northpoint', 'Daily Crust', 'Harvest Table', 'Urban Pantry', 'Swiftlane', 'Cornerstone', 'Maplewood', 'Lantern', 'Pine Hollow', 'Greenway', 'Bluefinch', 'Sundial'],
    suf: [' Coffee', ' Logistics', ' Market', ' Foods', ' Hotels', ' Retail', ' Outfitters', ' Couriers'],
    sectors: ['Hospitality', 'Retail', 'Logistics', 'Food & beverage', 'Facilities', 'Consulting'],
    tld: ['.com', '.co', '.shop'],
    taglines: ['Good mornings, made daily.', 'Everything for less, nearly.', 'Delivered before you miss it.', 'Fresh from the neighbourhood.', 'Rooms people come back to.', 'Operations, simplified.'],
  },
};

const COLORS = ['#5b8cff', '#22b07d', '#ef5d7a', '#c074ff', '#f0a030', '#2fb9c9', '#e8643c', '#3d5afe', '#00a389', '#d64f9f', '#8a6cff', '#c49a2c', '#3f8f5a', '#2f6fb0', '#b04a3d'];

/** Companies that the tutorial relies on (fixed names). */
export const FIXED_COMPANIES: { name: string; path: CareerPath; sector: string; size: Company['size'] }[] = [
  { name: 'Copperleaf Coffee', path: 'service', sector: 'Food & beverage', size: 'mid' },
  { name: 'Northpoint Logistics', path: 'service', sector: 'Logistics', size: 'large' },
  { name: 'Brightmart', path: 'service', sector: 'Retail', size: 'large' },
  { name: 'Vantor Dynamics', path: 'engineering', sector: 'Robotics', size: 'large' }, // the rival company
];

/** Name endings that only make sense in one sector, so "Brightcurrent Solar" is never a robotics firm. */
const SUFFIX_SECTOR: Record<string, string[]> = {
  ' Cloud': ['Cloud infrastructure'], '.io': ['Consumer apps', 'Developer tools', 'Software'], ' Data': ['Software', 'Cloud infrastructure', 'Cybersecurity'],
  ' Trust': ['Asset management', 'Lending'], ' Securities': ['Asset management', 'Advisory'], ' Wealth': ['Asset management', 'Advisory'], ' Capital': ['Asset management', 'Lending'], ' Advisors': ['Advisory', 'Accounting'],
  ' Clinic': ['Primary care'], ' Hospital': ['Hospitals'], ' Pharmacy': ['Pharmacy'], ' Diagnostics': ['Diagnostics'], ' Therapeutics': ['Biotech'], ' Care': ['Elder care', 'Primary care'], ' Medical Group': ['Hospitals', 'Primary care'],
  ' Pictures': ['Film & video'], ' Press': ['Publishing'], ' Agency': ['Advertising', 'Design'], ' Studio': ['Design', 'Games', 'Film & video'], ' Media': ['Social media', 'Publishing', 'Film & video'],
  ' Solar': ['Renewables'], ' Energy': ['Renewables', 'Utilities'], ' Power': ['Utilities', 'Renewables'], ' Grid': ['Utilities', 'Infrastructure'], ' Construction': ['Construction', 'Infrastructure'], ' Dynamics': ['Robotics', 'Manufacturing'], ' Industries': ['Manufacturing'], ' Engineering': ['Infrastructure', 'Construction', 'Manufacturing'],
  ' Coffee': ['Food & beverage'], ' Logistics': ['Logistics'], ' Market': ['Retail'], ' Foods': ['Food & beverage'], ' Hotels': ['Hospitality'], ' Retail': ['Retail'], ' Outfitters': ['Retail'], ' Couriers': ['Logistics'],
};

function ticker(name: string, taken: Set<string>, r: Rng): string {
  const letters = name.replace(/[^A-Za-z]/g, '').toUpperCase();
  for (let len = 3; len <= 4; len++) {
    for (let tries = 0; tries < 12; tries++) {
      let t = letters[0];
      while (t.length < len) t += letters[r.int(1, letters.length - 1)] ?? 'X';
      if (!taken.has(t)) {
        taken.add(t);
        return t;
      }
    }
  }
  const t = letters.slice(0, 2) + String.fromCharCode(65 + r.int(0, 25)) + String.fromCharCode(65 + r.int(0, 25));
  taken.add(t);
  return t;
}

export function generateCompanies(seed: number, perPath = 13): Company[] {
  const r = new Rng(hashSeed(seed, 'companies'));
  const out: Company[] = [];
  const usedNames = new Set<string>();
  const usedSlugs = new Set<string>();
  const tickers = new Set<string>();

  const make = (name: string, path: CareerPath, sector: string, size: Company['size']): Company => {
    const p = PARTS[path];
    let slug = slugify(name);
    while (usedSlugs.has(slug)) slug += r.int(1, 9);
    usedSlugs.add(slug);
    usedNames.add(name);
    const tld = r.pick(p.tld);
    const isPublic = size === 'large' ? r.chance(0.85) : size === 'mid' ? r.chance(0.35) : false;
    const reputation = Math.round(r.float(size === 'large' ? 0.55 : 0.3, size === 'small' ? 0.75 : 0.95) * 100) / 100;
    const sectorIdx = Math.max(0, p.sectors.indexOf(sector));
    return {
      id: 'co_' + slug,
      name,
      slug,
      domain: slug + tld,
      path,
      sector,
      size,
      ticker: isPublic ? ticker(name, tickers, r) : undefined,
      city: r.pick(DISTRICTS),
      founded: r.int(1965, 2024),
      reputation,
      payMult: Math.round((0.88 + reputation * 0.22 + (size === 'large' ? 0.04 : size === 'small' ? -0.03 : 0)) * 100) / 100,
      tagline: p.taglines[sectorIdx] ?? r.pick(p.taglines),
      color: r.pick(COLORS),
      ceo: personName(r),
      employees: size === 'large' ? r.int(2000, 40000) : size === 'mid' ? r.int(120, 1800) : r.int(6, 110),
      formStyle: size === 'small' ? 'quick' : size === 'mid' ? (r.chance(0.5) ? 'standard' : 'quick') : r.chance(0.6) ? 'full' : 'standard',
    };
  };

  for (const f of FIXED_COMPANIES) {
    const c = make(f.name, f.path, f.sector, f.size);
    if (f.name === 'Vantor Dynamics') c.rivalOfPlayer = true;
    out.push(c);
  }

  for (const path of Object.keys(PARTS) as CareerPath[]) {
    const p = PARTS[path];
    const pres = r.shuffle(p.pre.slice());
    let made = out.filter((c) => c.path === path).length;
    let i = 0;
    while (made < perPath && i < pres.length * 3) {
      const pre = pres[i % pres.length];
      const suf = r.pick(p.suf);
      const name = (pre + suf).replace('..', '.');
      i++;
      if (usedNames.has(name) || [...usedNames].some((n) => n.startsWith(pre))) continue;
      const sector = r.pick(SUFFIX_SECTOR[suf] ?? p.sectors);
      const size: Company['size'] = made % 3 === 0 ? 'large' : made % 3 === 1 ? 'mid' : 'small';
      out.push(make(name, path, sector, size));
      made++;
    }
  }
  return out;
}
