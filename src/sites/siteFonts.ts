import './fonts.css';

/** Each in-game website has its own typefaces, like a real company would. */
export interface SiteFont {
  body: string;
  /** Headlines and the logo. */
  display?: string;
  mono?: string;
}

const sans = (f: string) => `'${f}', 'Helvetica Neue', Arial, sans-serif`;
const serif = (f: string) => `'${f}', Georgia, 'Times New Roman', serif`;
const mono = (f: string) => `'${f}', 'Courier New', monospace`;

export const SITE_FONTS: Record<string, SiteFont> = {
  'quarry.com': { body: sans('Roboto'), display: sans('Fredoka') },
  'harborline.bank': { body: sans('Source Sans 3'), display: serif('Libre Baskerville') },
  'fernleaf.money': { body: sans('Sora'), display: sans('Sora') },
  'granitepeak.coop': { body: sans('Lato'), display: serif('Bitter') },
  'dailyledger.news': { body: serif('Source Serif 4'), display: serif('Playfair Display') },
  'rungs.jobs': { body: sans('Figtree'), display: sans('Figtree') },
  'quickshift.work': { body: sans('Archivo'), display: sans('Archivo Black') },
  'linkwell.net': { body: sans('IBM Plex Sans'), display: sans('IBM Plex Sans') },
  'taskforge.io': { body: sans('Space Grotesk'), display: sans('Space Grotesk'), mono: mono('IBM Plex Mono') },
  'crateful.shop': { body: sans('Rubik'), display: sans('Rubik') },
  'swapyard.com': { body: sans('Karla'), display: sans('Karla') },
  'nestfind.homes': { body: sans('DM Sans'), display: serif('DM Serif Display') },
  'wheelhouse.cars': { body: sans('Barlow'), display: sans('Oswald') },
  'shieldwise.co': { body: sans('Lexend'), display: sans('Lexend') },
  'basketful.market': { body: sans('Nunito Sans'), display: sans('Baloo 2') },
  'learnloft.edu': { body: sans('Outfit'), display: sans('Outfit') },
  'apexcert.org': { body: sans('Libre Franklin'), display: serif('Cinzel') },
  'campusonline.edu': { body: serif('Crimson Pro'), display: serif('EB Garamond') },
  'tickerly.com': { body: sans('Plus Jakarta Sans'), display: sans('Plus Jakarta Sans') },
  'coincove.io': { body: sans('Chakra Petch'), display: sans('Orbitron'), mono: mono('IBM Plex Mono') },
  'gildedgull.bet': { body: sans('Josefin Sans'), display: serif('Cormorant Garamond') },
  'tallwind.bet': { body: sans('Exo 2'), display: sans('Rajdhani') },
  'ladderboards.net': { body: sans('Work Sans'), display: sans('Work Sans') },
  'backroom.ladderboards.net': { body: mono('IBM Plex Mono'), display: mono('IBM Plex Mono'), mono: mono('IBM Plex Mono') },
  'civic.gov.ph': { body: sans('Public Sans'), display: sans('Public Sans') },
  'ladderleague.live': { body: sans('Barlow'), display: sans('Bebas Neue') },
};

/** Employer career sites each get one of a few pairings, picked from the domain so it never changes. */
const COMPANY_PAIRS: SiteFont[] = [
  { body: sans('Mulish'), display: sans('Bebas Neue') },
  { body: sans('DM Sans'), display: serif('DM Serif Display') },
  { body: sans('Barlow'), display: sans('Oswald') },
  { body: sans('Work Sans'), display: serif('Playfair Display') },
  { body: sans('Lato'), display: serif('Bitter') },
  { body: sans('Rubik'), display: sans('Archivo Black') },
];

export function siteFont(domain: string): SiteFont {
  const f = SITE_FONTS[domain];
  if (f) return f;
  let h = 0;
  for (const ch of domain) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COMPANY_PAIRS[h % COMPANY_PAIRS.length];
}

/** CSS variables a site's root element carries; `.site-root` and helpers in index.css read them. */
export function siteFontVars(domain: string): Record<string, string> {
  const f = siteFont(domain);
  return {
    '--site-body': f.body,
    '--site-display': f.display ?? f.body,
    '--site-mono': f.mono ?? mono('IBM Plex Mono'),
  };
}

/**
 * How a site draws its boxes. Real sites are not all soft cards with drop shadows: newspapers,
 * government portals and old banks are square and flat, marketplaces are tight and busy, and a few
 * brands go loud with hard offset shadows.
 */
export type SiteShape = 'square' | 'tight' | 'soft' | 'hard';
const SHAPES: Record<string, SiteShape> = {
  'dailyledger.news': 'square', 'civic.gov.ph': 'square', 'harborline.bank': 'square', 'ladderboards.net': 'square', 'backroom.ladderboards.net': 'square',
  'apexcert.org': 'square', 'campusonline.edu': 'square', 'granitepeak.coop': 'square', 'wheelhouse.cars': 'square',
  'crateful.shop': 'tight', 'swapyard.com': 'tight', 'quarry.com': 'tight', 'tickerly.com': 'tight', 'linkwell.net': 'tight',
  'quickshift.work': 'hard', 'taskforge.io': 'hard', 'ladderleague.live': 'square',
};
export function siteShape(domain: string): SiteShape {
  if (SHAPES[domain]) return SHAPES[domain];
  if (SITE_FONTS[domain]) return 'soft';
  let h = 7;
  for (const ch of domain) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
  return (['square', 'tight', 'soft', 'hard'] as SiteShape[])[h % 4];
}
