import type { SkillId } from '../engine/types';

/** Sitesmith Studio: the player's own website and shop. All numbers for its weekly results live here. */
export const WEB = {
  tld: 'ladder',
  hostingWeekly: 6,
  shopWeekly: 4,
  /** Sitesmith keeps this share of each sale. */
  fee: 0.1,
  baseVisitors: 15,
  perSection: 12,
  perRecentPost: 30,
  perOldPost: 2,
  oldPostCap: 60,
  perProject: 6,
  perProduct: 8,
  /** Visitors move this far toward their new target each week. */
  smoothing: 0.5,
  baseConversion: 0.012,
  priceElasticity: 1.2,
  maxProducts: 12,
  postEnergy: 10,
  postMinutes: 60,
  productEnergy: 25,
  productMinutes: 180,
  /** Reputation a busy website can add over time, and the most it can add in total. */
  repPerWeek: 0.002,
  repCap: 0.08,
};

export const SITE_THEMES: Record<string, { name: string; bg: string; ink: string; accent: string; card: string; font: string }> = {
  paper: { name: 'Paper', bg: '#faf8f3', ink: '#1f2328', accent: '#c2410c', card: '#ffffff', font: "'Libre Baskerville', Georgia, serif" },
  midnight: { name: 'Midnight', bg: '#0f1424', ink: '#e6e9f2', accent: '#7aa2ff', card: '#171e33', font: "'Space Grotesk', sans-serif" },
  sunrise: { name: 'Sunrise', bg: '#fff4ec', ink: '#2b1d16', accent: '#f25f3a', card: '#ffffff', font: "'DM Sans', sans-serif" },
  forest: { name: 'Forest', bg: '#eef3ee', ink: '#1b2b1f', accent: '#2f7d4f', card: '#ffffff', font: "'Lato', sans-serif" },
  mono: { name: 'Mono', bg: '#ffffff', ink: '#111111', accent: '#111111', card: '#f4f4f4', font: "'IBM Plex Mono', monospace" },
};

export const SITE_SECTIONS: Record<string, { name: string; desc: string }> = {
  about: { name: 'About', desc: 'Who you are, in your own words.' },
  resume: { name: 'Resume', desc: 'Your current role, top skills and certificates.' },
  portfolio: { name: 'Portfolio', desc: 'Your finished portfolio projects.' },
  blog: { name: 'Blog', desc: 'Posts you write. Fresh posts bring visitors.' },
  services: { name: 'Services', desc: 'What you can be hired for.' },
  contact: { name: 'Contact', desc: 'How to reach you.' },
};

export type ProductKind = 'print' | 'guide' | 'template' | 'snippets' | 'course';
export const PRODUCT_KINDS: Record<ProductKind, { name: string; skill: SkillId | 'best'; min: number; ref: number; desc: string }> = {
  print: { name: 'Digital art print', skill: 'design', min: 6, ref: 8, desc: 'A downloadable poster or wallpaper.' },
  guide: { name: 'Guide or e-book', skill: 'writing', min: 10, ref: 12, desc: 'A short how-to written by you.' },
  template: { name: 'Design template pack', skill: 'design', min: 14, ref: 18, desc: 'Layouts other people can reuse.' },
  snippets: { name: 'Code snippet pack', skill: 'programming', min: 16, ref: 25, desc: 'Reusable code for other developers.' },
  course: { name: 'Mini course', skill: 'best', min: 30, ref: 45, desc: 'Teach your strongest skill.' },
};
